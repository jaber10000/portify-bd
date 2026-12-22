"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { delFile, getFile, putFile } from "@/lib/toolbox/blob-store";
import { cleanReading } from "@/lib/toolbox/clean";
import { fmtSize, loadPdfJs } from "@/lib/toolbox/pdf-libs";
import { pct } from "@/lib/toolbox/summary";
import type { Book, ReadKind, ReadStatus, ReadingData } from "@/lib/toolbox/types";
import { useToolState } from "./use-tool-state";
import ToolShell from "./tool-shell";

const EMPTY: ReadingData = { books: [], log: [] };
const rid = () => Math.random().toString(36).slice(2, 12);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const STATUS: Record<ReadStatus, string> = { want: "Want to read", reading: "Reading", finished: "Finished" };
const KIND: Record<ReadKind, string> = { pdf: "PDF book", article: "Article", course: "Course or video", other: "Other" };
const ago = (t: number | null) => { if (!t) return "Not started"; const d = Math.floor((Date.now() - t) / 86400_000); return d <= 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`; };
const bytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer());

function Stars({ value, onChange }: { value: number; onChange?: (n: number) => void }) {
  return <span role={onChange ? "radiogroup" : "img"} aria-label={`Rating ${value} of 5`} style={{ display: "inline-flex", gap: 2 }}>{[1, 2, 3, 4, 5].map(n => onChange
    ? <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => onChange(value === n ? 0 : n)} style={{ fontSize: 20, lineHeight: 1, color: n <= value ? "#f59e0b" : "var(--line)" }}>★</button>
    : <span key={n} style={{ color: n <= value ? "#f59e0b" : "var(--line)" }}>★</span>)}</span>;
}
function Bar({ p }: { p: number }) { return <div className="tb-progress" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label="Reading progress"><i style={{ width: `${Math.max(p ? 3 : 0, p)}%` }} /></div>; }

function Cover({ userId, book }: { userId: string; book: Book }) {
  const [u, setU] = useState("");
  useEffect(() => { let url = "", live = true; getFile(userId, `cover-${book.id}`).then(b => { if (b && live) { url = URL.createObjectURL(b); setU(url); } }).catch(() => {}); return () => { live = false; if (url) URL.revokeObjectURL(url); }; }, [userId, book.id]);
  const hue = [...book.title].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return u /* eslint-disable-next-line @next/next/no-img-element */ ? <img src={u} alt="" className="rd-cover" /> : <div className="rd-cover rd-cover-ph" style={{ background: `linear-gradient(150deg,hsl(${hue} 60% 42%),hsl(${(hue + 40) % 360} 65% 30%))` }} aria-hidden><span>{book.kind === "pdf" ? "PDF" : book.kind === "course" ? "▶" : "↗"}</span></div>;
}

export default function ReadingTool({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const { data, update, sync } = useToolState<ReadingData>("reading", userId, EMPTY, cleanReading);
  const [view, setView] = useState<string>(""); // book id or ""
  const [filter, setFilter] = useState<ReadStatus | "all">("all");
  const [adding, setAdding] = useState<"pdf" | "link" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: "", author: "", url: "", total: 0, kind: "article" as ReadKind });
  const book = data.books.find(b => b.id === view);

  const patch = useCallback((id: string, fn: (b: Book) => Partial<Book>) => update(d => ({ ...d, books: d.books.map(b => (b.id === id ? { ...b, ...fn(b), updatedAt: Date.now() } : b)) })), [update]);
  const addLog = useCallback((pages: number, mins: number) => update(d => { const day = today(), i = d.log.findIndex(l => l.day === day); const log = [...d.log]; if (i >= 0) log[i] = { ...log[i], pages: log[i].pages + pages, mins: Math.min(1440, log[i].mins + mins) }; else log.push({ day, pages, mins }); return { ...d, log: log.slice(-400) }; }), [update]);

  const stats = useMemo(() => {
    const b = data.books, withTotal = b.filter(x => x.total > 0), dayMap = new Map(data.log.map(l => [l.day, l]));
    const d0 = new Date(); let week = 0, streak = 0;
    for (let i = 0; i < 366; i++) { const dt = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - i), k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`, l = dayMap.get(k); if (i < 7) week += l?.pages || 0; if (l && (l.pages || l.mins)) streak++; else if (i > 0) break; }
    return { books: b.length, finished: b.filter(x => x.status === "finished").length, reading: b.filter(x => x.status === "reading").length, pages: b.reduce((a, x) => a + x.furthest, 0), overall: withTotal.length ? Math.round(withTotal.reduce((a, x) => a + pct(x), 0) / withTotal.length) : 0, week, streak, mins: data.log.reduce((a, l) => a + l.mins, 0) };
  }, [data]);
  const last14 = useMemo(() => { const m = new Map(data.log.map(l => [l.day, l.pages])); const d0 = new Date(); return Array.from({ length: 14 }, (_, i) => { const dt = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - 13 + i); return m.get(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`) || 0; }); }, [data.log]);

  async function addPdf(f: File | undefined) {
    if (!f) return; setError("");
    if (!/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name)) { setError("Choose a PDF file."); return; }
    if (f.size > 300 * 1024 * 1024) { setError("That PDF is larger than 300 MB."); return; }
    setBusy(true);
    try {
      const js = await loadPdfJs(), task = js.getDocument({ data: await bytes(f) });
      let doc: any; try { doc = await task.promise; } catch (e) { throw new Error(/password/i.test(String(e)) ? "This PDF is password protected. Remove the password first." : "This PDF could not be opened."); }
      const id = rid(); let title = f.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim(), author = "";
      try { const m = await doc.getMetadata(); if (m?.info?.Title && String(m.info.Title).trim().length > 2) title = String(m.info.Title).trim().slice(0, 200); if (m?.info?.Author) author = String(m.info.Author).slice(0, 120); } catch { /* no metadata */ }
      try { const p = await doc.getPage(1), vp = p.getViewport({ scale: 1 }), s = 260 / vp.width, v = p.getViewport({ scale: s }), c = document.createElement("canvas"); c.width = Math.ceil(v.width); c.height = Math.ceil(v.height); await p.render({ canvasContext: c.getContext("2d")!, viewport: v, canvas: c }).promise; const blob: Blob = await new Promise(r => c.toBlob(b => r(b as Blob), "image/jpeg", 0.8)); await putFile(userId, `cover-${id}`, blob); } catch { /* cover is optional */ }
      await putFile(userId, id, f); const total = doc.numPages; try { await task.destroy(); } catch { /* ignore */ }
      const now = Date.now(); const nb: Book = { id, kind: "pdf", title, author, url: "", total, page: 1, furthest: 0, status: "want", rating: 0, notes: "", marks: [], hasFile: true, fileName: f.name, startedAt: null, finishedAt: null, lastReadAt: null, createdAt: now, updatedAt: now };
      update(d => ({ ...d, books: [nb, ...d.books] })); setAdding(null); setView(id);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not add this PDF."); } finally { setBusy(false); }
  }
  function addLink(e: React.FormEvent) {
    e.preventDefault(); setError("");
    if (!form.title.trim()) { setError("Give it a title."); return; }
    if (form.url && !/^https?:\/\//i.test(form.url)) { setError("Links must start with http:// or https://"); return; }
    const now = Date.now(), id = rid();
    const nb: Book = { id, kind: form.kind, title: form.title.trim(), author: form.author.trim(), url: form.url.trim(), total: Math.max(0, Math.floor(form.total || 0)), page: 1, furthest: 0, status: "want", rating: 0, notes: "", marks: [], hasFile: false, fileName: "", startedAt: null, finishedAt: null, lastReadAt: null, createdAt: now, updatedAt: now };
    update(d => ({ ...d, books: [nb, ...d.books] })); setAdding(null); setForm({ title: "", author: "", url: "", total: 0, kind: "article" }); setView(id);
  }
  async function remove(b: Book) {
    if (!confirm(`Delete “${b.title}” and all its marks and notes? This cannot be undone.`)) return;
    await delFile(userId, b.id).catch(() => {}); await delFile(userId, `cover-${b.id}`).catch(() => {}); update(d => ({ ...d, books: d.books.filter(x => x.id !== b.id) })); setView("");
  }

  if (book) return <ToolShell tool="reading" isAdmin={isAdmin} sync={sync}><Reader key={book.id} userId={userId} book={book} patch={patch} addLog={addLog} back={() => setView("")} remove={() => remove(book)} /></ToolShell>;

  const shown = data.books.filter(b => filter === "all" || b.status === filter).sort((a, b) => (b.lastReadAt ?? b.createdAt) - (a.lastReadAt ?? a.createdAt));
  const resume = data.books.filter(b => b.status === "reading").sort((a, b) => (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0))[0];
  const maxBar = Math.max(1, ...last14);

  return (
    <ToolShell tool="reading" isAdmin={isAdmin} sync={sync} actions={<button type="button" className="tb-btn" onClick={() => { setError(""); setAdding("pdf"); }}>Add a book</button>}>
      <div className="tb-stats" style={{ marginBottom: 16 }}>
        <div className="tb-stat"><b>{stats.books}</b>items</div><div className="tb-stat"><b>{stats.reading}</b>reading now</div><div className="tb-stat"><b>{stats.finished}</b>finished</div>
        <div className="tb-stat"><b>{stats.overall}<small>%</small></b>average progress</div><div className="tb-stat"><b>{stats.pages}</b>pages read</div><div className="tb-stat"><b>{stats.streak}<small> d</small></b>day streak</div>
      </div>
      {resume && (
        <div className="tb-card rd-resume" style={{ marginBottom: 18 }}>
          <Cover userId={userId} book={resume} />
          <div style={{ minWidth: 0, flex: 1 }}><div className="tb-muted">Continue reading</div><h3 style={{ margin: "2px 0 8px", wordBreak: "break-word" }}>{resume.title}</h3><Bar p={pct(resume)} /><div className="tb-muted" style={{ marginTop: 6 }}>{resume.total ? `Page ${resume.page} of ${resume.total} · ` : ""}{pct(resume)}% · last read {ago(resume.lastReadAt).toLowerCase()}</div></div>
          <button type="button" className="tb-btn" onClick={() => setView(resume.id)}>{resume.total ? `Resume at page ${resume.page}` : "Open"}</button>
        </div>
      )}
      <div className="tb-two" style={{ marginBottom: 18 }}>
        <div className="tb-card"><h3 style={{ margin: "0 0 10px" }}>Pages per day, last 14 days</h3>
          <div className="rd-bars" role="img" aria-label={`Pages read each day for 14 days. This week: ${stats.week} pages.`}>{last14.map((v, i) => <div key={i} title={`${v} pages`} style={{ height: `${Math.max(4, (v / maxBar) * 100)}%`, opacity: v ? 1 : 0.25 }} />)}</div>
          <p className="tb-muted" style={{ marginTop: 8 }}>{stats.week} pages this week · {Math.round(stats.mins / 60 * 10) / 10} hours read in total</p></div>
        <div className="tb-card"><h3 style={{ margin: "0 0 10px" }}>Your shelf</h3><div className="tb-tabs" role="tablist" aria-label="Filter">{(["all", "reading", "finished", "want"] as const).map(f => <button key={f} type="button" role="tab" aria-selected={filter === f} className={`tb-tab ${filter === f ? "is-on" : ""}`} onClick={() => setFilter(f)}>{f === "all" ? "All" : STATUS[f]}</button>)}</div></div>
      </div>
      {shown.length === 0 ? <div className="tb-card tb-empty"><h2>{data.books.length ? "Nothing here yet" : "Add your first book"}</h2><p>{data.books.length ? "No items with this status." : "Upload a PDF to read it here and keep your place, or add an article or course to track."}</p><button type="button" className="tb-btn" onClick={() => setAdding("pdf")}>Add a book</button></div> : (
        <div className="rd-grid">{shown.map(b => (
          <div className="tb-card rd-card" key={b.id}>
            <div className="rd-card-top"><Cover userId={userId} book={b} /><div style={{ minWidth: 0 }}><span className="tb-pill">{STATUS[b.status]}</span><h3 style={{ margin: "6px 0 2px", fontSize: 15.5, wordBreak: "break-word" }}>{b.title}</h3>{b.author && <div className="tb-muted">{b.author}</div>}<div style={{ marginTop: 4 }}><Stars value={b.rating} /></div></div></div>
            <Bar p={pct(b)} /><div className="tb-muted">{b.total ? `Page ${b.page} of ${b.total} · ` : ""}{pct(b)}% · {ago(b.lastReadAt)}{b.marks.length ? ` · ${b.marks.length} mark${b.marks.length === 1 ? "" : "s"}` : ""}</div>
            <div className="tb-row"><button type="button" className="tb-btn is-sm" onClick={() => setView(b.id)}>{b.furthest ? "Continue" : "Open"}</button></div>
          </div>))}</div>
      )}

      {adding && (
        <div className="tb-modal-bg" role="dialog" aria-modal="true" aria-label="Add to your library" onMouseDown={e => { if (e.target === e.currentTarget && !busy) setAdding(null); }}>
          <div className="tb-modal tb-stack">
            <h2>Add to your library</h2>
            <div className="tb-tabs" role="tablist"><button type="button" role="tab" aria-selected={adding === "pdf"} className={`tb-tab ${adding === "pdf" ? "is-on" : ""}`} onClick={() => setAdding("pdf")}>PDF book</button><button type="button" role="tab" aria-selected={adding === "link"} className={`tb-tab ${adding === "link" ? "is-on" : ""}`} onClick={() => setAdding("link")}>Article, course or other</button></div>
            {adding === "pdf" ? (
              <div className="tb-stack"><label className="tb-drop" style={{ cursor: "pointer" }}><b>{busy ? "Preparing your book…" : "Choose a PDF"}</b><span>The file is saved in this browser so you can read it here. It is not uploaded. Large books can take a moment.</span><input type="file" hidden accept="application/pdf,.pdf" disabled={busy} onChange={e => { addPdf(e.target.files?.[0]); e.target.value = ""; }} /></label>
                <p className="tb-muted" style={{ fontSize: 12.5 }}>Your progress, marks and notes sync to your account. The PDF itself stays on this device, so on another device you add the same PDF again to keep reading.</p></div>
            ) : (
              <form className="tb-stack" onSubmit={addLink}>
                <label className="tb-field"><span>Title</span><input value={form.title} autoFocus maxLength={200} onChange={e => setForm({ ...form, title: e.target.value })} /></label>
                <div className="tb-row"><label className="tb-field"><span>Author or source</span><input value={form.author} onChange={e => setForm({ ...form, author: e.target.value })} /></label><label className="tb-field"><span>Type</span><select value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value as ReadKind })}><option value="article">Article</option><option value="course">Course or video</option><option value="other">Other</option></select></label></div>
                <label className="tb-field"><span>Link (optional)</span><input type="url" inputMode="url" placeholder="https://" value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} /></label>
                <label className="tb-field" style={{ maxWidth: 260 }}><span>Total pages, lessons or minutes (optional)</span><input type="number" min={0} value={form.total || ""} onChange={e => setForm({ ...form, total: +e.target.value })} /></label>
                <div className="tb-row"><button type="submit" className="tb-btn">Add</button></div>
              </form>
            )}
            {error && <p className="tb-err" role="alert">{error}</p>}
            <div><button type="button" className="tb-btn is-ghost" disabled={busy} onClick={() => setAdding(null)}>Close</button></div>
          </div>
        </div>
      )}
    </ToolShell>
  );
}

/* ---------------- Reader and book page ---------------- */
function Reader({ userId, book, patch, addLog, back, remove }: { userId: string; book: Book; patch: (id: string, fn: (b: Book) => Partial<Book>) => void; addLog: (p: number, m: number) => void; back: () => void; remove: () => void }) {
  const isPdf = book.kind === "pdf";
  const [doc, setDoc] = useState<any>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">(isPdf ? "loading" : "ready");
  const [err, setErr] = useState("");
  const [zoom, setZoom] = useState(1);
  const [tab, setTab] = useState<"marks" | "notes" | "info">("marks");
  const [jump, setJump] = useState(String(book.page));
  const [markText, setMarkText] = useState("");
  const [markKind, setMarkKind] = useState<"important" | "highlight">("important");
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const task = useRef<any>(null);
  const loadTask = useRef<any>(null);
  const secs = useRef(0);
  const pageRef = useRef(book.page);
  const total = book.total || (doc?.numPages ?? 0);

  const load = useCallback(async () => {
    if (!isPdf) return; setState("loading");
    try {
      const blob = await getFile(userId, book.id); if (!blob) { setState("missing"); return; }
      const js = await loadPdfJs(); const t = js.getDocument({ data: await bytes(blob) }); loadTask.current = t; const d = await t.promise; setDoc(d); setState("ready");
    } catch (e) { setErr(e instanceof Error ? e.message : "Could not open this PDF."); setState("error"); }
  }, [isPdf, userId, book.id]);
  useEffect(() => { load(); return () => { try { task.current?.cancel(); } catch { /* ignore */ } try { loadTask.current?.destroy(); } catch { /* ignore */ } }; }, [load]);

  const go = useCallback((n: number) => {
    const max = total || 1; const p = Math.max(1, Math.min(max, Math.round(n))); if (p === pageRef.current && book.lastReadAt) { setJump(String(p)); return; }
    pageRef.current = p; setJump(String(p));
    patch(book.id, b => {
      const furthest = Math.max(b.furthest, p), gained = furthest - b.furthest, now = Date.now(); if (gained > 0) addLog(Math.min(gained, 50), 0);
      const done = b.total > 0 && furthest >= b.total;
      return { page: p, furthest, lastReadAt: now, startedAt: b.startedAt ?? now, status: b.status === "want" ? "reading" : b.status, ...(done && b.status !== "finished" ? { status: "finished" as ReadStatus, finishedAt: now } : {}) };
    });
  }, [book.id, book.lastReadAt, total, patch, addLog]);

  // Draw the current page.
  const render = useCallback(async () => {
    if (!doc || !canvas.current || !wrap.current) return;
    try { task.current?.cancel(); } catch { /* ignore */ }
    const page = await doc.getPage(Math.min(book.page, doc.numPages)), base = page.getViewport({ scale: 1 }), avail = Math.max(260, wrap.current.clientWidth - 8);
    const scale = (avail / base.width) * zoom, dpr = Math.min(2, window.devicePixelRatio || 1), vp = page.getViewport({ scale: scale * dpr }), c = canvas.current;
    c.width = Math.floor(vp.width); c.height = Math.floor(vp.height); c.style.width = `${Math.floor(vp.width / dpr)}px`; c.style.height = `${Math.floor(vp.height / dpr)}px`;
    const t = page.render({ canvasContext: c.getContext("2d")!, viewport: vp, canvas: c }); task.current = t; try { await t.promise; } catch { /* cancelled */ }
  }, [doc, book.page, zoom]);
  useEffect(() => { render(); const on = () => render(); window.addEventListener("resize", on); return () => window.removeEventListener("resize", on); }, [render]);

  // Opening a book for the first time counts as starting it.
  useEffect(() => { if (state === "ready" && isPdf && !book.lastReadAt) go(book.page); }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  // Time spent: add a minute to today's log for every 60 seconds the page is visible.
  useEffect(() => { const t = window.setInterval(() => { if (document.visibilityState !== "visible") return; secs.current += 15; if (secs.current >= 60) { secs.current = 0; addLog(0, 1); } }, 15000); return () => window.clearInterval(t); }, [addLog]);
  useEffect(() => {
    if (!isPdf) return; const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (/INPUT|TEXTAREA|SELECT/.test(t.tagName)) return; if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); go(book.page + 1); } if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(book.page - 1); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [isPdf, go, book.page]);

  const marked = book.marks.some(m => m.page === book.page && m.kind === "important");
  const toggleImportant = () => patch(book.id, b => ({ marks: marked ? b.marks.filter(m => !(m.page === b.page && m.kind === "important")) : [...b.marks, { id: rid(), page: b.page, kind: "important", text: "", at: Date.now() }] }));
  const addMark = (e: React.FormEvent) => { e.preventDefault(); const t = markText.trim(); if (!t && markKind === "highlight") return; patch(book.id, b => ({ marks: [...b.marks, { id: rid(), page: b.page, kind: markKind, text: t.slice(0, 2000), at: Date.now() }] })); setMarkText(""); };
  const marks = [...book.marks].sort((a, b) => a.page - b.page || a.at - b.at);
  const p = pct(book);

  async function reattach(f: File | undefined) {
    if (!f) return; try { const js = await loadPdfJs(), t = js.getDocument({ data: await bytes(f) }), d = await t.promise; const n = d.numPages; try { await t.destroy(); } catch { /* ignore */ } if (book.total && n !== book.total && !confirm(`This PDF has ${n} pages but your saved book has ${book.total}. Use it anyway?`)) return; await putFile(userId, book.id, f); patch(book.id, () => ({ hasFile: true, fileName: f.name, total: book.total || n })); load(); } catch { setErr("That PDF could not be opened."); setState("error"); }
  }

  return (
    <div className="tb-stack">
      <div className="tb-row">
        <button type="button" className="tb-btn is-ghost is-sm" onClick={back}>← Library</button>
        <div style={{ minWidth: 0, flex: 1 }}><h2 style={{ margin: 0, fontSize: 18, wordBreak: "break-word" }}>{book.title}</h2><div className="tb-muted">{book.author || KIND[book.kind]} · {p}% · {STATUS[book.status]}</div></div>
        <div style={{ width: 160 }}><Bar p={p} /></div>
      </div>
      <div className="rd-layout">
        {isPdf ? (
          <div className="tb-card tb-stack" style={{ minWidth: 0 }}>
            {state === "missing" && <div className="tb-empty"><h3>This PDF is not on this device</h3><p className="tb-muted">Your place (page {book.page}) and marks are saved. Choose the same PDF{book.fileName ? ` (${book.fileName})` : ""} to keep reading here.</p><label className="tb-btn" style={{ cursor: "pointer" }}>Choose the PDF<input type="file" hidden accept="application/pdf,.pdf" onChange={e => { reattach(e.target.files?.[0]); e.target.value = ""; }} /></label></div>}
            {state === "error" && <p className="tb-err" role="alert">{err}</p>}{state === "loading" && <p className="tb-muted">Opening your book…</p>}
            {state === "ready" && (
              <>
                <div className="tb-row rd-bar">
                  <button type="button" className="tb-btn is-ghost is-sm" disabled={book.page <= 1} onClick={() => go(book.page - 1)} aria-label="Previous page">←</button>
                  <form onSubmit={e => { e.preventDefault(); go(+jump || 1); }} className="tb-row" style={{ gap: 6, flexWrap: "nowrap" }}><input aria-label="Page number" inputMode="numeric" value={jump} onChange={e => setJump(e.target.value.replace(/\D/g, ""))} onBlur={() => setJump(String(book.page))} style={{ width: 64, textAlign: "center" }} /><span className="tb-muted" style={{ whiteSpace: "nowrap" }}>of {total}</span></form>
                  <button type="button" className="tb-btn is-ghost is-sm" disabled={book.page >= total} onClick={() => go(book.page + 1)} aria-label="Next page">→</button>
                  <button type="button" className={`tb-btn is-sm ${marked ? "" : "is-ghost"}`} aria-pressed={marked} onClick={toggleImportant}>{marked ? "★ Important" : "☆ Mark important"}</button>
                  <div className="tb-acts"><button type="button" className="tb-btn is-ghost is-sm" aria-label="Zoom out" onClick={() => setZoom(z => Math.max(0.5, +(z - 0.25).toFixed(2)))}>−</button><button type="button" className="tb-btn is-ghost is-sm" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button><button type="button" className="tb-btn is-ghost is-sm" aria-label="Zoom in" onClick={() => setZoom(z => Math.min(3, +(z + 0.25).toFixed(2)))}>+</button></div>
                </div>
                <input type="range" aria-label="Reading position" min={1} max={Math.max(1, total)} value={book.page} onChange={e => go(+e.target.value)} />
                <div ref={wrap} className="rd-page"><canvas ref={canvas} aria-label={`Page ${book.page} of ${total}`} /></div>
                <p className="tb-muted" style={{ fontSize: 12.5 }}>Tip: use the ← → keys to turn pages. Your place is saved automatically, so next time you open this book it starts at page {book.page}.</p>
              </>
            )}
          </div>
        ) : (
          <div className="tb-card tb-stack">
            {book.url && <a className="tb-btn" href={book.url} target="_blank" rel="noopener noreferrer" style={{ width: "fit-content" }}>Open the link ↗</a>}
            <div className="tb-row"><label className="tb-field" style={{ maxWidth: 200 }}><span>Where you are{book.total ? ` (of ${book.total})` : ""}</span><input type="number" min={0} value={book.furthest || ""} onChange={e => { const v = Math.max(0, Math.min(book.total || 100000, Math.floor(+e.target.value || 0))), now = Date.now(); const gained = Math.max(0, v - book.furthest); if (gained) addLog(Math.min(gained, 50), 0); patch(book.id, b => ({ furthest: v, page: Math.max(1, v), lastReadAt: now, startedAt: b.startedAt ?? now, status: b.total && v >= b.total ? "finished" : b.status === "want" && v > 0 ? "reading" : b.status, finishedAt: b.total && v >= b.total ? (b.finishedAt ?? now) : b.finishedAt })); }} /></label>
              {book.total > 0 && <label className="tb-field" style={{ flex: 2 }}><span>Progress: {p}%</span><input type="range" min={0} max={book.total} value={book.furthest} onChange={e => { const v = +e.target.value, gained = Math.max(0, v - book.furthest), now = Date.now(); if (gained) addLog(Math.min(gained, 50), 0); patch(book.id, b => ({ furthest: v, page: Math.max(1, v), lastReadAt: now, startedAt: b.startedAt ?? now, status: v >= b.total ? "finished" : b.status === "want" && v > 0 ? "reading" : b.status })); }} /></label>}</div>
            {!book.total && <label className="tb-field" style={{ maxWidth: 260 }}><span>Total pages, lessons or minutes</span><input type="number" min={0} value={book.total || ""} onChange={e => patch(book.id, () => ({ total: Math.max(0, Math.floor(+e.target.value || 0)) }))} /></label>}
          </div>
        )}

        <div className="tb-card tb-stack" style={{ minWidth: 0 }}>
          <div className="tb-tabs" role="tablist">{([["marks", `Marks (${book.marks.length})`], ["notes", "Notes"], ["info", "Details"]] as const).map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={`tb-tab ${tab === id ? "is-on" : ""}`} onClick={() => setTab(id)}>{l}</button>)}</div>
          {tab === "marks" && (
            <>
              <form className="tb-stack" onSubmit={addMark}>
                <div className="tb-row"><select aria-label="Mark type" value={markKind} onChange={e => setMarkKind(e.target.value as "important" | "highlight")} style={{ flex: "0 0 auto", width: "auto" }}><option value="important">Important note</option><option value="highlight">Highlight (quote)</option></select><span className="tb-muted">on {isPdf ? `page ${book.page}` : `${book.furthest ? `position ${book.furthest}` : "this item"}`}</span></div>
                <textarea rows={3} aria-label="Mark text" placeholder={markKind === "highlight" ? "Type or paste the sentence you want to keep" : "Why is this important? (optional)"} value={markText} onChange={e => setMarkText(e.target.value)} />
                <div><button type="submit" className="tb-btn is-sm">Save mark</button></div>
              </form>
              {marks.length === 0 ? <p className="tb-muted">Your important pages and highlights are listed here. Tap one to jump back to it.</p> : (
                <div className="tb-list" style={{ maxHeight: 360, overflow: "auto" }}>{marks.map(m => (
                  <div className="tb-item" key={m.id}>
                    <div className="tb-row"><button type="button" className="tb-pill" onClick={() => isPdf && go(m.page)} style={{ cursor: isPdf ? "pointer" : "default" }}>{m.kind === "important" ? "★" : "❝"} {isPdf ? `Page ${m.page}` : `Mark`}</button><button type="button" className="tb-btn is-ghost is-sm" style={{ marginLeft: "auto" }} onClick={() => patch(book.id, b => ({ marks: b.marks.filter(x => x.id !== m.id) }))} aria-label="Delete mark">Delete</button></div>
                    {m.text ? <p className="tb-text" style={{ maxHeight: 120 }}>{m.text}</p> : <p className="tb-muted">Marked as important.</p>}
                  </div>))}</div>
              )}
            </>
          )}
          {tab === "notes" && <label className="tb-field"><span>Your notes on this {isPdf ? "book" : "item"}</span><textarea rows={12} value={book.notes} maxLength={20000} onChange={e => patch(book.id, () => ({ notes: e.target.value }))} placeholder="What did you learn? What will you do with it?" /></label>}
          {tab === "info" && (
            <div className="tb-stack">
              <div><div className="tb-label">Your rating</div><Stars value={book.rating} onChange={n => patch(book.id, () => ({ rating: n }))} /></div>
              <label className="tb-field"><span>Status</span><select value={book.status} onChange={e => { const s = e.target.value as ReadStatus; patch(book.id, b => ({ status: s, finishedAt: s === "finished" ? (b.finishedAt ?? Date.now()) : null, startedAt: s !== "want" ? (b.startedAt ?? Date.now()) : b.startedAt })); }}>{(Object.keys(STATUS) as ReadStatus[]).map(s => <option key={s} value={s}>{STATUS[s]}</option>)}</select></label>
              <label className="tb-field"><span>Title</span><input value={book.title} maxLength={200} onChange={e => patch(book.id, () => ({ title: e.target.value }))} /></label>
              <label className="tb-field"><span>Author</span><input value={book.author} maxLength={120} onChange={e => patch(book.id, () => ({ author: e.target.value }))} /></label>
              <p className="tb-muted" style={{ fontSize: 13 }}>{KIND[book.kind]}{book.total ? ` · ${book.total} ${isPdf ? "pages" : "units"}` : ""}{book.fileName ? ` · ${book.fileName}` : ""}<br />Started {book.startedAt ? new Date(book.startedAt).toLocaleDateString() : "not yet"}{book.finishedAt ? ` · finished ${new Date(book.finishedAt).toLocaleDateString()}` : ""}</p>
              <div><button type="button" className="tb-btn is-danger" onClick={remove}>Delete this book</button></div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
