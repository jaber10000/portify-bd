"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useRef, useState } from "react";
import { fmtSize, loadPdfJs, loadPdfLib, parseRanges } from "@/lib/toolbox/pdf-libs";
import { zipStore } from "@/lib/toolbox/zip";
import ToolShell from "./tool-shell";

type Tab = "merge" | "split" | "compress" | "img2pdf" | "pdf2img";
const TABS: { id: Tab; label: string }[] = [
  { id: "merge", label: "Merge" }, { id: "split", label: "Split" }, { id: "compress", label: "Compress" }, { id: "img2pdf", label: "Images to PDF" }, { id: "pdf2img", label: "PDF to images" },
];
type Entry = { id: string; file: File };
let seq = 0;
const entry = (file: File): Entry => ({ id: `f${++seq}-${file.size}`, file });
const base = (n: string) => n.replace(/\.[^.]+$/, "") || "file";
const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const isImg = (f: File) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name);

function save(blob: Blob, name: string) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const bytes = async (f: File) => new Uint8Array(await f.arrayBuffer());
const pdfErr = (e: unknown) => { const m = e instanceof Error ? e.message : String(e); return /encrypt|password/i.test(m) ? "This PDF is password protected. Remove the password first, then try again." : m || "Something went wrong with this file."; };
const toBlob = (c: HTMLCanvasElement, type: string, q?: number) => new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error("Could not create the image."))), type, q));

function Drop({ accept, multiple, onFiles, label, check }: { accept: string; multiple?: boolean; onFiles: (f: File[]) => void; label: string; check: (f: File) => boolean }) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const take = (list: FileList | null) => { const all = Array.from(list || []); const ok = all.filter(check); if (ok.length) onFiles(multiple ? ok : ok.slice(0, 1)); return all.length - ok.length; };
  return (
    <div className={`tb-drop ${over ? "is-over" : ""}`} role="button" tabIndex={0} onClick={() => input.current?.click()} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.current?.click(); } }}
      onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}>
      <b>{label}</b><span>Drop files here or click to choose. Files stay on your device.</span>
      <input ref={input} type="file" hidden accept={accept} multiple={multiple} onChange={e => { take(e.target.files); e.target.value = ""; }} />
    </div>
  );
}

function FileRows({ items, set, thumbs }: { items: Entry[]; set: (v: Entry[]) => void; thumbs?: boolean }) {
  const move = (i: number, d: number) => { const n = [...items], j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; set(n); };
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!thumbs) return; const made: string[] = [], next: Record<string, string> = {};
    items.forEach(e => { const u = URL.createObjectURL(e.file); made.push(u); next[e.id] = u; }); setUrls(next);
    return () => made.forEach(u => URL.revokeObjectURL(u));
  }, [items, thumbs]);
  if (!items.length) return null;
  return (
    <div className="tb-files">
      {items.map((e, i) => (
        <div className="tb-file" key={e.id}>
          {thumbs && urls[e.id] && /* eslint-disable-next-line @next/next/no-img-element */ <img src={urls[e.id]} alt="" />}
          <b title={e.file.name}>{i + 1}. {e.file.name}</b><span className="tb-muted">{fmtSize(e.file.size)}</span>
          <button type="button" className="tb-btn is-ghost is-sm" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
          <button type="button" className="tb-btn is-ghost is-sm" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
          <button type="button" className="tb-btn is-danger is-sm" aria-label={`Remove ${e.file.name}`} onClick={() => set(items.filter(x => x.id !== e.id))}>Remove</button>
        </div>
      ))}
    </div>
  );
}

function Status({ busy, pct, error, done }: { busy: boolean; pct: number; error: string; done: string }) {
  return (<div role="status" aria-live="polite" style={{ marginTop: 12 }}>
    {busy && <div className="tb-progress" aria-label="Progress"><i style={{ width: `${Math.max(4, pct)}%` }} /></div>}
    {error && <p className="tb-err">{error}</p>}{!busy && !error && done && <p className="tb-ok">{done}</p>}
  </div>);
}

function useJob() {
  const [busy, setBusy] = useState(false), [pct, setPct] = useState(0), [error, setError] = useState(""), [done, setDone] = useState("");
  const run = useCallback(async (fn: (progress: (p: number) => void) => Promise<string>) => {
    setBusy(true); setError(""); setDone(""); setPct(0);
    try { setDone(await fn(setPct)); } catch (e) { setError(pdfErr(e)); } finally { setBusy(false); }
  }, []);
  return { busy, pct, error, done, run };
}

async function renderPages(file: File, scale: number, each: (canvas: HTMLCanvasElement, index: number, total: number, ptW: number, ptH: number) => Promise<void>, progress: (p: number) => void) {
  const js = await loadPdfJs();
  const task = js.getDocument({ data: await bytes(file) });
  const doc = await task.promise;
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i), vp = page.getViewport({ scale }), base1 = page.getViewport({ scale: 1 });
      const c = document.createElement("canvas"); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
      const ctx = c.getContext("2d")!; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise;
      await each(c, i - 1, doc.numPages, base1.width, base1.height);
      page.cleanup(); c.width = c.height = 0; progress(Math.round((i / doc.numPages) * 100));
    }
  } finally { try { await task.destroy(); } catch { /* ignore */ } }
}

function MergeTab() {
  const [items, setItems] = useState<Entry[]>([]); const job = useJob();
  const go = () => job.run(async p => {
    const { PDFDocument } = await loadPdfLib(); const out = await PDFDocument.create(); let n = 0;
    for (let i = 0; i < items.length; i++) {
      let src; try { src = await PDFDocument.load(await bytes(items[i].file)); } catch (e) { throw new Error(`${items[i].file.name}: ${pdfErr(e)}`); }
      (await out.copyPages(src, src.getPageIndices())).forEach((pg: any) => { out.addPage(pg); n++; }); p(Math.round(((i + 1) / items.length) * 100));
    }
    const blob = new Blob([await out.save()], { type: "application/pdf" }); save(blob, "merged.pdf"); return `Merged ${items.length} files into ${n} pages (${fmtSize(blob.size)}).`;
  });
  return (<div className="tb-stack">
    <Drop accept="application/pdf,.pdf" multiple label="Add PDF files" check={isPdf} onFiles={f => setItems(v => [...v, ...f.map(entry)])} />
    <FileRows items={items} set={setItems} />
    <div className="tb-row"><button type="button" className="tb-btn" disabled={items.length < 2 || job.busy} onClick={go}>Merge {items.length > 1 ? `${items.length} PDFs` : ""}</button>{items.length > 0 && <button type="button" className="tb-btn is-ghost" onClick={() => setItems([])}>Clear</button>}</div>
    {items.length === 1 && <p className="tb-muted">Add at least one more PDF to merge. Order here is the order in the result.</p>}
    <Status {...job} />
  </div>);
}

function SplitTab() {
  const [file, setFile] = useState<File | null>(null), [pages, setPages] = useState(0), [mode, setMode] = useState<"range" | "every" | "all">("range"), [range, setRange] = useState(""), [every, setEvery] = useState(1); const job = useJob();
  useEffect(() => { setPages(0); if (!file) return; let live = true; loadPdfLib().then(async ({ PDFDocument }) => { const d = await PDFDocument.load(await bytes(file)); if (live) setPages(d.getPageCount()); }).catch(e => { if (live) void job.run(async () => { throw e; }); }); return () => { live = false; }; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [file]);
  const go = () => job.run(async p => {
    const { PDFDocument } = await loadPdfLib(); const src = await PDFDocument.load(await bytes(file!)), n = src.getPageCount(), name = base(file!.name);
    const make = async (idx: number[]) => { const d = await PDFDocument.create(); (await d.copyPages(src, idx)).forEach((pg: any) => d.addPage(pg)); return d.save(); };
    if (mode === "range") { const idx = parseRanges(range, n); const blob = new Blob([await make(idx)], { type: "application/pdf" }); save(blob, `${name}-pages.pdf`); return `Saved ${idx.length} pages as ${name}-pages.pdf.`; }
    const groups: number[][] = []; const size = mode === "all" ? 1 : Math.max(1, Math.floor(every));
    for (let i = 0; i < n; i += size) groups.push(Array.from({ length: Math.min(size, n - i) }, (_, k) => i + k));
    const files: { name: string; data: Uint8Array }[] = [];
    for (let g = 0; g < groups.length; g++) { files.push({ name: `${name}-${String(g + 1).padStart(3, "0")}.pdf`, data: await make(groups[g]) }); p(Math.round(((g + 1) / groups.length) * 100)); }
    save(zipStore(files), `${name}-split.zip`); return `Split into ${files.length} PDFs. Downloaded as a ZIP.`;
  });
  return (<div className="tb-stack">
    <Drop accept="application/pdf,.pdf" label={file ? "Choose a different PDF" : "Choose a PDF to split"} check={isPdf} onFiles={f => setFile(f[0])} />
    {file && <p className="tb-muted"><b>{file.name}</b> · {fmtSize(file.size)} · {pages ? `${pages} pages` : "reading…"}</p>}
    {file && pages > 0 && <>
      <div className="tb-tabs" role="tablist">{([["range", "Pick pages"], ["every", "Every N pages"], ["all", "One file per page"]] as const).map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={mode === id} className={`tb-tab ${mode === id ? "is-on" : ""}`} onClick={() => setMode(id)}>{l}</button>)}</div>
      {mode === "range" && <label className="tb-field"><span>Pages to keep (for example 1-3, 5, 8-)</span><input type="text" value={range} onChange={e => setRange(e.target.value)} placeholder={`1-${Math.min(3, pages)}`} /></label>}
      {mode === "every" && <label className="tb-field" style={{ maxWidth: 220 }}><span>Pages per file</span><input type="number" min={1} max={pages} value={every} onChange={e => setEvery(+e.target.value)} /></label>}
      <div><button type="button" className="tb-btn" disabled={job.busy || (mode === "range" && !range.trim())} onClick={go}>{mode === "range" ? "Extract pages" : "Split and download ZIP"}</button></div>
    </>}
    <Status {...job} />
  </div>);
}

function CompressTab() {
  const [file, setFile] = useState<File | null>(null), [mode, setMode] = useState<"light" | "strong">("light"), [level, setLevel] = useState<"low" | "med" | "high">("med"), [res, setRes] = useState<{ from: number; to: number } | null>(null); const job = useJob();
  const go = () => job.run(async p => {
    setRes(null); const { PDFDocument } = await loadPdfLib(); const name = base(file!.name); let out: Uint8Array;
    if (mode === "light") { const d = await PDFDocument.load(await bytes(file!)); out = await d.save({ useObjectStreams: true }); p(100); }
    else {
      const cfg = { low: { s: 1, q: 0.5 }, med: { s: 1.4, q: 0.7 }, high: { s: 2, q: 0.85 } }[level]; const d = await PDFDocument.create();
      await renderPages(file!, cfg.s, async (c, _i, _t, w, h) => { const jpg = await d.embedJpg(new Uint8Array(await (await toBlob(c, "image/jpeg", cfg.q)).arrayBuffer())); d.addPage([w, h]).drawImage(jpg, { x: 0, y: 0, width: w, height: h }); }, p);
      out = await d.save();
    }
    setRes({ from: file!.size, to: out.length });
    if (out.length >= file!.size) return mode === "light" ? "This file is already well optimised, so nothing was downloaded. Try Strong compression if it has large images." : "Strong compression would make this file larger because it is mostly text, so nothing was downloaded. Your original is already small.";
    save(new Blob([out as BlobPart], { type: "application/pdf" }), `${name}-compressed.pdf`); return `Downloaded ${name}-compressed.pdf.`;
  });
  return (<div className="tb-stack">
    <Drop accept="application/pdf,.pdf" label={file ? "Choose a different PDF" : "Choose a PDF to compress"} check={isPdf} onFiles={f => { setFile(f[0]); setRes(null); }} />
    {file && <p className="tb-muted"><b>{file.name}</b> · {fmtSize(file.size)}</p>}
    <div className="tb-presets">
      <button type="button" className={`tb-preset ${mode === "light" ? "is-on" : ""}`} onClick={() => setMode("light")}>Light<small>Keeps text selectable. Small savings.</small></button>
      <button type="button" className={`tb-preset ${mode === "strong" ? "is-on" : ""}`} onClick={() => setMode("strong")}>Strong<small>Turns pages into images. Big savings.</small></button>
    </div>
    {mode === "strong" && <><label className="tb-field" style={{ maxWidth: 260 }}><span>Quality</span><select value={level} onChange={e => setLevel(e.target.value as any)}><option value="low">Smallest file</option><option value="med">Balanced</option><option value="high">Best quality</option></select></label>
      <p className="tb-muted">Strong compression makes each page a picture, so text can no longer be selected or searched. Keep your original.</p></>}
    <div><button type="button" className="tb-btn" disabled={!file || job.busy} onClick={go}>Compress PDF</button></div>
    {res && <div className="tb-stats"><div className="tb-stat"><b>{fmtSize(res.from)}</b><span>Before</span></div><div className="tb-stat"><b>{fmtSize(res.to)}</b><span>After</span></div><div className="tb-stat"><b>{res.to < res.from ? `-${Math.round((1 - res.to / res.from) * 100)}%` : "0%"}</b><span>Saved</span></div></div>}
    <Status {...job} />
  </div>);
}

function ImgToPdfTab() {
  const [items, setItems] = useState<Entry[]>([]), [size, setSize] = useState<"a4" | "letter" | "fit">("a4"), [margin, setMargin] = useState(24); const job = useJob();
  const go = () => job.run(async p => {
    const { PDFDocument } = await loadPdfLib(); const d = await PDFDocument.create();
    for (let i = 0; i < items.length; i++) {
      const f = items[i].file; let img;
      if (/jpe?g$/i.test(f.type) || /\.jpe?g$/i.test(f.name)) img = await d.embedJpg(await bytes(f));
      else if (/png$/i.test(f.type) || /\.png$/i.test(f.name)) img = await d.embedPng(await bytes(f));
      else { const bm = await createImageBitmap(f); const c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height; const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(bm, 0, 0); img = await d.embedJpg(new Uint8Array(await (await toBlob(c, "image/jpeg", 0.92)).arrayBuffer())); }
      const iw = img.width, ih = img.height;
      if (size === "fit") { d.addPage([iw, ih]).drawImage(img, { x: 0, y: 0, width: iw, height: ih }); }
      else {
        let [pw, ph] = size === "a4" ? [595.28, 841.89] : [612, 792]; if (iw > ih) [pw, ph] = [ph, pw];
        const k = Math.min((pw - margin * 2) / iw, (ph - margin * 2) / ih), w = iw * k, h = ih * k;
        d.addPage([pw, ph]).drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
      }
      p(Math.round(((i + 1) / items.length) * 100));
    }
    const blob = new Blob([await d.save()], { type: "application/pdf" }); save(blob, "images.pdf"); return `Created images.pdf with ${items.length} pages (${fmtSize(blob.size)}).`;
  });
  return (<div className="tb-stack">
    <Drop accept="image/*" multiple label="Add images (JPG, PNG, WebP…)" check={isImg} onFiles={f => setItems(v => [...v, ...f.map(entry)])} />
    <FileRows items={items} set={setItems} thumbs />
    <div className="tb-row">
      <label className="tb-field"><span>Page size</span><select value={size} onChange={e => setSize(e.target.value as any)}><option value="a4">A4</option><option value="letter">US Letter</option><option value="fit">Same as image</option></select></label>
      {size !== "fit" && <label className="tb-field"><span>Margin</span><select value={margin} onChange={e => setMargin(+e.target.value)}><option value={0}>None</option><option value={24}>Small</option><option value={48}>Large</option></select></label>}
    </div>
    <div className="tb-row"><button type="button" className="tb-btn" disabled={!items.length || job.busy} onClick={go}>Create PDF</button>{items.length > 0 && <button type="button" className="tb-btn is-ghost" onClick={() => setItems([])}>Clear</button>}</div>
    <Status {...job} />
  </div>);
}

function PdfToImgTab() {
  const [file, setFile] = useState<File | null>(null), [fmt, setFmt] = useState<"png" | "jpeg">("png"), [scale, setScale] = useState(2), [out, setOut] = useState<{ name: string; blob: Blob; url: string }[]>([]); const job = useJob();
  useEffect(() => () => out.forEach(o => URL.revokeObjectURL(o.url)), [out]);
  const go = () => job.run(async p => {
    setOut([]); const name = base(file!.name), made: { name: string; blob: Blob; url: string }[] = [];
    await renderPages(file!, scale, async (c, i, total) => { const b = await toBlob(c, `image/${fmt}`, 0.92); made.push({ name: `${name}-page-${String(i + 1).padStart(String(total).length, "0")}.${fmt === "png" ? "png" : "jpg"}`, blob: b, url: URL.createObjectURL(b) }); }, p);
    setOut(made); return `Created ${made.length} images.`;
  });
  const zip = async () => { const files = await Promise.all(out.map(async o => ({ name: o.name, data: new Uint8Array(await o.blob.arrayBuffer()) }))); save(zipStore(files), `${base(file!.name)}-images.zip`); };
  return (<div className="tb-stack">
    <Drop accept="application/pdf,.pdf" label={file ? "Choose a different PDF" : "Choose a PDF"} check={isPdf} onFiles={f => { setFile(f[0]); setOut([]); }} />
    {file && <p className="tb-muted"><b>{file.name}</b> · {fmtSize(file.size)}</p>}
    <div className="tb-row">
      <label className="tb-field"><span>Format</span><select value={fmt} onChange={e => setFmt(e.target.value as any)}><option value="png">PNG (sharp)</option><option value="jpeg">JPG (smaller)</option></select></label>
      <label className="tb-field"><span>Resolution</span><select value={scale} onChange={e => setScale(+e.target.value)}><option value={1}>Screen (72 dpi)</option><option value={2}>Good (144 dpi)</option><option value={3}>Print (216 dpi)</option></select></label>
    </div>
    <div className="tb-row"><button type="button" className="tb-btn" disabled={!file || job.busy} onClick={go}>Convert to images</button>{out.length > 1 && <button type="button" className="tb-btn is-ghost" onClick={zip}>Download all (ZIP)</button>}</div>
    <Status {...job} />
    {out.length > 0 && <div className="tb-thumbs">{out.map(o => <div className="tb-thumb" key={o.name}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={o.url} alt={o.name} /><span>{o.name}</span><button type="button" className="tb-btn is-ghost is-sm" onClick={() => save(o.blob, o.name)}>Download</button></div>)}</div>}
  </div>);
}

export default function PdfTool({ isAdmin }: { userId: string; isAdmin: boolean }) {
  const [tab, setTab] = useState<Tab>("merge");
  return (
    <ToolShell tool="pdf" isAdmin={isAdmin}>
      <div className="tb-card">
        <div className="tb-tabs" role="tablist" aria-label="PDF tools" style={{ marginBottom: 18 }}>{TABS.map(t => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`tb-tab ${tab === t.id ? "is-on" : ""}`} onClick={() => setTab(t.id)}>{t.label}</button>)}</div>
        {tab === "merge" && <MergeTab />}{tab === "split" && <SplitTab />}{tab === "compress" && <CompressTab />}{tab === "img2pdf" && <ImgToPdfTab />}{tab === "pdf2img" && <PdfToImgTab />}
      </div>
      <p className="tb-muted" style={{ marginTop: 14 }}>Everything runs in your browser. Your PDFs are never uploaded. Very large files (over 100 MB) may be slow on phones.</p>
    </ToolShell>
  );
}
