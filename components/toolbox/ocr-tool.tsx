"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import { fmtSize, loadPdfJs } from "@/lib/toolbox/pdf-libs";
import { LANG_LABEL, type OcrLang, makeWorker, prepare } from "@/lib/toolbox/ocr-engine";
import { fileBase, safeFile } from "@/lib/toolbox/sheets";
import ToolShell from "./tool-shell";

type Result = { id: string; file: string; page: number; pages: number; thumb: string; text: string; conf: number };
const MAX_FILE = 30 * 1024 * 1024, MAX_PAGES = 30;
const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const isImg = (f: File) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif|tiff?)$/i.test(f.name);
let seq = 0;

function save(text: string, name: string) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/plain;charset=utf-8" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
async function copy(text: string) { try { await navigator.clipboard.writeText(text); return true; } catch { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); const ok = document.execCommand("copy"); t.remove(); return ok; } }
const loadImg = (f: File) => new Promise<HTMLImageElement>((res, rej) => { const u = URL.createObjectURL(f), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = () => { URL.revokeObjectURL(u); rej(new Error(`${f.name} could not be opened as an image.`)); }; i.src = u; });
const thumbOf = (c: HTMLCanvasElement | HTMLImageElement) => { const w = "naturalWidth" in c ? c.naturalWidth : c.width, h = "naturalHeight" in c ? c.naturalHeight : c.height, k = Math.min(1, 160 / Math.max(w, h)), t = document.createElement("canvas"); t.width = Math.round(w * k) || 1; t.height = Math.round(h * k) || 1; t.getContext("2d")!.drawImage(c, 0, 0, t.width, t.height); return t.toDataURL("image/jpeg", 0.7); };

export default function OcrTool({ isAdmin }: { userId: string; isAdmin: boolean }) {
  const [files, setFiles] = useState<File[]>([]);
  const [lang, setLang] = useState<OcrLang>("both");
  const [clean, setClean] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [step, setStep] = useState("");
  const [error, setError] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [copied, setCopied] = useState("");
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const worker = useRef<{ w: any; lang: OcrLang } | null>(null);
  const cancel = useRef(false);
  const progress = useRef<(p: number, s: string) => void>(() => {});

  useEffect(() => () => { worker.current?.w.terminate?.(); worker.current = null; }, []);

  const take = (list: FileList | null) => {
    const all = Array.from(list || []); const ok = all.filter(f => isImg(f) || isPdf(f));
    if (all.length > ok.length) setError(`${all.length - ok.length} file${all.length - ok.length === 1 ? " was" : "s were"} skipped. Use JPG, PNG, WebP, BMP or PDF files.`); else setError("");
    const big = ok.find(f => f.size > MAX_FILE); if (big) { setError(`${big.name} is ${fmtSize(big.size)}. The limit is ${fmtSize(MAX_FILE)}.`); return; }
    setFiles(p => [...p, ...ok]);
  };

  async function getWorker() {
    if (worker.current && worker.current.lang !== lang) { await worker.current.w.terminate?.(); worker.current = null; }
    if (!worker.current) { setStep("Loading the text engine (first time only)…"); worker.current = { w: await makeWorker(lang, (p, s) => progress.current(p, s)), lang }; }
    return worker.current.w;
  }

  async function run() {
    setBusy(true); setError(""); setResults([]); setPct(0); cancel.current = false;
    try {
      const w = await getWorker();
      // Count pages first so progress covers every page.
      type Job = { file: File; page: number; pages: number; doc?: any };
      const jobs: Job[] = []; const tasks: any[] = [];
      let pdfjs: any = null;
      for (const f of files) {
        if (isPdf(f)) {
          pdfjs ??= await loadPdfJs();
          const task = pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }); tasks.push(task);
          let doc; try { doc = await task.promise; } catch (e) { throw new Error(/password/i.test(String(e)) ? `${f.name} is password protected.` : `${f.name} could not be opened as a PDF.`); }
          const n = Math.min(doc.numPages, MAX_PAGES); for (let i = 1; i <= n; i++) jobs.push({ file: f, page: i, pages: doc.numPages, doc });
        } else jobs.push({ file: f, page: 1, pages: 1 });
      }
      const out: Result[] = [];
      for (let j = 0; j < jobs.length; j++) {
        if (cancel.current) break;
        const job = jobs[j];
        progress.current = (p, s) => { setPct(Math.round(((j + p) / jobs.length) * 100)); if (s) setStep(`Page ${j + 1} of ${jobs.length}: ${s}`); };
        setStep(`Preparing page ${j + 1} of ${jobs.length}…`);
        let source: HTMLCanvasElement | HTMLImageElement;
        if (job.doc) {
          const page = await job.doc.getPage(job.page), vp = page.getViewport({ scale: 2.2 }), c = document.createElement("canvas");
          c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
          await page.render({ canvasContext: c.getContext("2d")!, viewport: vp, canvas: c }).promise; source = c;
        } else source = await loadImg(job.file);
        const canvas = prepare(source, clean);
        const { data } = await w.recognize(canvas);
        out.push({ id: `r${++seq}`, file: job.file.name, page: job.page, pages: job.pages, thumb: thumbOf(source), text: (data.text || "").replace(/[ \t]+\n/g, "\n").trim(), conf: Math.round(data.confidence || 0) });
        setResults([...out]);
      }
      for (const t of tasks) { try { await t.destroy(); } catch { /* ignore */ } }
      setPct(100); setStep(cancel.current ? "Stopped." : "Done.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "The text could not be read."); worker.current?.w.terminate?.(); worker.current = null;
    } finally { setBusy(false); }
  }

  const all = results.map(r => (results.length > 1 ? `--- ${r.file}${r.pages > 1 ? ` (page ${r.page})` : ""} ---\n` : "") + r.text).join("\n\n");
  const flash = async (id: string, text: string) => { setCopied((await copy(text)) ? id : ""); setTimeout(() => setCopied(""), 1600); };

  return (
    <ToolShell tool="ocr" isAdmin={isAdmin}>
      <div className="tb-two">
        <div className="tb-card tb-stack">
          <div className={`tb-drop ${over ? "is-over" : ""}`} role="button" tabIndex={0} onClick={() => input.current?.click()} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.current?.click(); } }}
            onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}>
            <b>Add photos, screenshots or scanned PDFs</b><span>JPG, PNG, WebP, BMP or PDF. Everything is read on your device and never uploaded.</span>
            <input ref={input} data-testid="ocr-file" type="file" hidden multiple accept="image/*,.pdf,application/pdf" onChange={e => { take(e.target.files); e.target.value = ""; }} />
          </div>
          {files.length > 0 && (
            <div className="tb-files">{files.map((f, i) => <div className="tb-file" key={i}><b title={f.name}>{f.name}</b><span className="tb-muted">{fmtSize(f.size)}</span><button type="button" className="tb-btn is-danger is-sm" disabled={busy} onClick={() => setFiles(p => p.filter((_, j) => j !== i))}>Remove</button></div>)}</div>
          )}
          <div className="tb-row">
            <label className="tb-field" style={{ maxWidth: 260 }}><span>Language in the picture</span>
              <select value={lang} onChange={e => setLang(e.target.value as OcrLang)} disabled={busy}>{(Object.keys(LANG_LABEL) as OcrLang[]).map(k => <option key={k} value={k}>{LANG_LABEL[k]}</option>)}</select></label>
          </div>
          <label className="tb-row"><input type="checkbox" checked={clean} onChange={e => setClean(e.target.checked)} disabled={busy} /> Clean up the scan first (greyscale, contrast, size). Helps with dim photos and scanned pages.</label>
          <div className="tb-row">
            <button type="button" className="tb-btn" disabled={busy || !files.length} onClick={run}>{busy ? "Reading…" : "Extract text"}</button>
            {busy && <button type="button" className="tb-btn is-ghost" onClick={() => { cancel.current = true; }}>Stop</button>}
            {files.length > 0 && !busy && <button type="button" className="tb-btn is-ghost" onClick={() => { setFiles([]); setResults([]); setError(""); }}>Clear all</button>}
          </div>
          {busy && <div role="status" aria-live="polite"><div className="tb-progress"><i style={{ width: `${Math.max(4, pct)}%` }} /></div><p className="tb-muted" style={{ marginTop: 6 }}>{step}</p></div>}
          {error && <p className="tb-err" role="alert">{error}</p>}
          <p className="tb-muted">Tips: use a sharp, straight photo with good light. Bangla reading works best on printed text; handwriting and very small fonts are often wrong, so check the result. Scanned PDFs read up to {MAX_PAGES} pages per file.</p>
        </div>
        <div className="tb-card tb-stack" aria-live="polite">
          <div className="tb-row"><h3 style={{ margin: 0 }}>Extracted text</h3>
            {results.length > 0 && <div className="tb-acts">
              <button type="button" className="tb-btn is-sm" onClick={() => flash("all", all)}>{copied === "all" ? "Copied" : "Copy all"}</button>
              <button type="button" className="tb-btn is-ghost is-sm" onClick={() => save(all, `${safeFile(results.length === 1 ? fileBase(results[0].file) : "extracted-text")}.txt`)}>Download TXT</button>
            </div>}
          </div>
          {!results.length && <p className="tb-muted">{busy ? "Text will appear here page by page." : "Your text will appear here. You can edit it before copying."}</p>}
          {results.map(r => (
            <div key={r.id} className="tb-item">
              <div className="tb-row">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.thumb} alt="" width={48} height={48} style={{ objectFit: "cover", borderRadius: 8, border: "1px solid var(--line)" }} />
                <div style={{ minWidth: 0 }}><b style={{ wordBreak: "break-all" }}>{r.file}</b><div className="tb-muted">{r.pages > 1 ? `Page ${r.page} of ${r.pages} · ` : ""}{r.text.length.toLocaleString()} characters · confidence {r.conf}%</div></div>
              </div>
              <textarea aria-label={`Text from ${r.file} page ${r.page}`} rows={8} value={r.text} onChange={e => setResults(p => p.map(x => (x.id === r.id ? { ...x, text: e.target.value } : x)))} style={{ width: "100%", fontFamily: "inherit" }} />
              {r.conf < 60 && <p className="tb-err" style={{ fontWeight: 500 }}>Low confidence. Try a clearer image, or pick the right language.</p>}
              {!r.text && <p className="tb-muted">No text was found on this page.</p>}
              <div className="tb-acts" style={{ marginLeft: 0 }}>
                <button type="button" className="tb-btn is-sm" onClick={() => flash(r.id, r.text)}>{copied === r.id ? "Copied" : "Copy"}</button>
                <button type="button" className="tb-btn is-ghost is-sm" onClick={() => save(r.text, `${safeFile(fileBase(r.file))}${r.pages > 1 ? `-page-${r.page}` : ""}.txt`)}>Download TXT</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </ToolShell>
  );
}
