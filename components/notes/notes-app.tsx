"use client";
import BrandMark from "@/components/brand/brand-mark";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PageBack from "@/components/navigation/page-back";
import { DashedTile, FileIcon, FolderTile, NoteCard, NotesInsightsView, PencilBadge, fmtDate } from "@/components/notes/note-parts";
import { FOLDER_PALETTE, MAX_BODY, MAX_NOTES, MAX_TITLE, NOTE_COLORS, NOTE_PALETTE, addDays, cleanData, keyOfMs, localKey, mergeData, shortDate, wordCount, type Folder, type Note, type NoteColor } from "@/lib/notes-insights";

type Data = { notes: Note[]; folders: Folder[] };
type View = "notes" | "calendar" | "archive" | "trash";
type Range = "today" | "week" | "month" | "all";
type Sync = "idle" | "saving" | "synced" | "error";

const TRASH_DAYS = 30;
const sorter = (a: Note, b: Note) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt - a.updatedAt;
const makeId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `n-${Date.now()}-${Math.random().toString(36).slice(2)}`);
const sig = (d: Data) => `${d.notes.length}:${d.folders.length}:${d.notes.reduce((s, n) => s + n.updatedAt, 0)}:${d.folders.reduce((s, f) => s + f.updatedAt, 0)}`;
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const ymAdd = (ym: string, delta: number) => { const [y, m] = ym.split("-").map(Number); const t = y * 12 + (m - 1) + delta; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; };
const ymLabel = (ym: string) => `${MONTH_NAMES[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const RANGES: { id: Range; label: string }[] = [{ id: "today", label: "Today" }, { id: "week", label: "This week" }, { id: "month", label: "This month" }, { id: "all", label: "All" }];

function inRange(ms: number, range: Range, today: string, ym: string) {
  const k = keyOfMs(ms);
  if (range === "today") return k === today;
  if (range === "week") return k >= addDays(today, -6) && k <= today;
  if (range === "month") return k.slice(0, 7) === ym;
  return true;
}

function Tabs({ value, onChange, label }: { value: Range; onChange: (r: Range) => void; label: string }) {
  return <div className="flex gap-5" role="tablist" aria-label={label}>{RANGES.map(r => <button key={r.id} type="button" role="tab" aria-selected={value === r.id} onClick={() => onChange(r.id)} className={`border-b-2 pb-1 text-[15px] transition ${value === r.id ? "border-slate-900 font-semibold text-slate-900" : "border-transparent text-slate-400 hover:text-slate-600"}`}>{r.label}</button>)}</div>;
}
function MonthNav({ ym, onChange }: { ym: string; onChange: (ym: string) => void }) {
  return <div className="flex items-center gap-2 text-xs text-slate-500"><button type="button" aria-label="Previous month" onClick={() => onChange(ymAdd(ym, -1))} className="grid h-7 w-7 place-items-center rounded-full hover:bg-slate-200">◀</button><span className="min-w-[110px] text-center font-medium">{ymLabel(ym)}</span><button type="button" aria-label="Next month" onClick={() => onChange(ymAdd(ym, 1))} className="grid h-7 w-7 place-items-center rounded-full hover:bg-slate-200">▶</button></div>;
}

export default function NotesApp({ userId, userName }: { userId: string; userName?: string }) {
  const storageKey = `portifyNotes:${userId}`;
  const [data, setData] = useState<Data>({ notes: [], folders: [] });
  const [loaded, setLoaded] = useState(false);
  const [cloudReady, setCloudReady] = useState(false);
  const [sync, setSync] = useState<Sync>("idle");
  const [mode, setMode] = useState<"notes" | "insights">("notes");
  const [view, setView] = useState<View>("notes");
  const [folderTab, setFolderTab] = useState<Range>("all");
  const [noteTab, setNoteTab] = useState<Range>("all");
  const [ym, setYm] = useState("1970-01");
  const [calYm, setCalYm] = useState("1970-01");
  const [calDay, setCalDay] = useState<string>("1970-01-01");
  const [today, setToday] = useState("1970-01-01");
  const [clockReady, setClockReady] = useState(false);
  const [q, setQ] = useState("");
  const [folderFilter, setFolderFilter] = useState<string | null>(null);
  const [editor, setEditor] = useState<Note | null>(null);
  const [folderDialog, setFolderDialog] = useState<{ id?: string; name: string; color: NoteColor } | null>(null);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const isNewDraft = useRef(false);
  const dataRef = useRef(data);
  dataRef.current = data;
  const editorRef = useRef<Note | null>(null);
  editorRef.current = editor;
  useEffect(() => {
    const current = localKey();
    setToday(current);
    setYm(current.slice(0, 7));
    setCalYm(current.slice(0, 7));
    setCalDay(current);
    setClockReady(true);
  }, []);

  // ---- load from this device, then merge with the cloud copy
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const clean = cleanData(JSON.parse(raw));
        const cutoff = Date.now() - TRASH_DAYS * 86400000;
        // items trashed for 30+ days are removed for good (tombstone so other devices follow)
        setData({ notes: clean.notes.map(n => (!n.deleted && n.trashedAt && n.trashedAt < cutoff ? { id: n.id, title: "", body: "", color: n.color, folderId: null, createdAt: n.createdAt, updatedAt: Date.now(), deleted: true } : n)), folders: clean.folders });
      }
    } catch { /* corrupted local data is ignored */ }
    setLoaded(true);
  }, [storageKey]);

  const syncNow = useCallback(async () => {
    setSync("saving");
    try {
      const r = await fetch("/api/user/notes", { cache: "no-store" });
      if (!r.ok) throw new Error("load");
      const j = (await r.json()) as { data: unknown };
      const local = dataRef.current;
      const merged = mergeData(local, j.data as Data | null);
      if (sig(merged) !== sig(local)) setData(merged);
      const put = await fetch("/api/user/notes", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: merged, updatedAt: Date.now() }) });
      if (!put.ok) throw new Error("save");
      setSync("synced");
    } catch { setSync("error"); }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(storageKey, JSON.stringify(data)); } catch { /* storage full or blocked */ }
  }, [data, loaded, storageKey]);

  useEffect(() => { if (loaded) syncNow().finally(() => setCloudReady(true)); }, [loaded, syncNow]);
  useEffect(() => {
    if (!loaded || !cloudReady) return;
    const id = window.setTimeout(() => { void syncNow(); }, 1500);
    return () => window.clearTimeout(id);
  }, [data, loaded, cloudReady, syncNow]);

  // ---- data actions
  const upsertNote = useCallback((n: Note) => setData(d => ({ ...d, notes: d.notes.some(x => x.id === n.id) ? d.notes.map(x => (x.id === n.id ? n : x)) : [n, ...d.notes] })), []);
  const patchNote = useCallback((id: string, p: Partial<Note>) => setData(d => ({ ...d, notes: d.notes.map(n => (n.id === id ? { ...n, ...p, updatedAt: Date.now() } : n)) })), []);
  const liveCount = data.notes.filter(n => !n.deleted).length;

  function createNote(color: NoteColor = "yellow") {
    if (liveCount >= MAX_NOTES) { alert(`You have reached the limit of ${MAX_NOTES} notes. Delete some old notes first.`); return; }
    const now = Date.now();
    isNewDraft.current = true;
    setView("notes"); setMode("notes");
    setEditor({ id: makeId(), title: "", body: "", color, folderId: folderFilter, createdAt: now, updatedAt: now });
  }
  function openNote(n: Note) { isNewDraft.current = false; setEditor(n); }
  function editNote(p: Partial<Note>) {
    const cur = editorRef.current;
    if (!cur) return;
    const next = { ...cur, ...p, updatedAt: Date.now() };
    editorRef.current = next;
    setEditor(next);
    if (!isNewDraft.current || next.title.trim() || next.body.trim()) { upsertNote(next); isNewDraft.current = false; }
  }
  function trashEditor() { if (!editor) return; if (!isNewDraft.current) patchNote(editor.id, { trashedAt: Date.now() }); setEditor(null); }
  function deleteForever(id: string) {
    if (!confirm("Delete this note permanently? This cannot be undone.")) return;
    setData(d => ({ ...d, notes: d.notes.map(n => (n.id === id ? { id, title: "", body: "", color: n.color, folderId: null, createdAt: n.createdAt, updatedAt: Date.now(), deleted: true } : n)) }));
  }
  function emptyTrash() {
    if (!confirm("Permanently delete everything in Trash?")) return;
    const now = Date.now();
    setData(d => ({ ...d, notes: d.notes.map(n => (!n.deleted && n.trashedAt ? { id: n.id, title: "", body: "", color: n.color, folderId: null, createdAt: n.createdAt, updatedAt: now, deleted: true } : n)) }));
  }
  function saveFolder() {
    if (!folderDialog) return;
    const name = folderDialog.name.trim().slice(0, 60);
    if (!name) return;
    const now = Date.now();
    setData(d => folderDialog.id
      ? { ...d, folders: d.folders.map(f => (f.id === folderDialog.id ? { ...f, name, color: folderDialog.color, updatedAt: now } : f)) }
      : { ...d, folders: [{ id: makeId(), name, color: folderDialog.color, createdAt: now, updatedAt: now }, ...d.folders] });
    setFolderDialog(null);
  }
  function deleteFolder(id: string) {
    const f = data.folders.find(x => x.id === id);
    if (!f || !confirm(`Delete the folder "${f.name}"? Its notes are kept and moved out of the folder.`)) return;
    const now = Date.now();
    setData(d => ({ folders: d.folders.map(x => (x.id === id ? { ...x, deleted: true, updatedAt: now } : x)), notes: d.notes.map(n => (n.folderId === id ? { ...n, folderId: null, updatedAt: now } : n)) }));
    if (folderFilter === id) setFolderFilter(null);
    setMenu(null);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setEditor(null); setFolderDialog(null); setMenu(null); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => { document.body.style.overflow = editor || folderDialog ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [editor, folderDialog]);

  // ---- derived lists
  const folders = useMemo(() => data.folders.filter(f => !f.deleted), [data.folders]);
  const live = useMemo(() => data.notes.filter(n => !n.deleted && !n.trashedAt), [data.notes]);
  const active = useMemo(() => live.filter(n => !n.archived), [live]);
  const archived = useMemo(() => live.filter(n => n.archived), [live]);
  const trashed = useMemo(() => data.notes.filter(n => !n.deleted && n.trashedAt).sort((a, b) => (b.trashedAt || 0) - (a.trashedAt || 0)), [data.notes]);
  const term = q.trim().toLowerCase();
  const matches = useCallback((n: Note) => !term || n.title.toLowerCase().includes(term) || n.body.toLowerCase().includes(term), [term]);

  const folderRows = useMemo(() => folders.map(f => {
    const inside = active.filter(n => n.folderId === f.id);
    const last = Math.max(f.updatedAt, ...inside.map(n => n.updatedAt));
    return { f, count: inside.length, last };
  }).filter(r => inRange(r.last, folderTab, today, ym) && (!term || r.f.name.toLowerCase().includes(term))).sort((a, b) => b.last - a.last), [folders, active, folderTab, today, ym, term]);

  const shownNotes = useMemo(() => active.filter(n => (!folderFilter || n.folderId === folderFilter) && matches(n) && inRange(n.updatedAt, noteTab, today, ym)).sort(sorter), [active, folderFilter, matches, noteTab, today, ym]);
  const searchHits = useMemo(() => (view === "archive" ? archived : []).filter(matches).sort(sorter), [view, archived, matches]);

  const calCounts = useMemo(() => { const m = new Map<string, number>(); for (const n of live) m.set(keyOfMs(n.createdAt), (m.get(keyOfMs(n.createdAt)) || 0) + 1); return m; }, [live]);
  const calNotes = useMemo(() => live.filter(n => keyOfMs(n.createdAt) === calDay && matches(n)).sort(sorter), [live, calDay, matches]);
  const activeFolder = folders.find(f => f.id === folderFilter) || null;

  const navItems: { id: View; label: string; count: number; icon: string }[] = [
    { id: "notes", label: "My notes", count: active.length, icon: "▦" }, { id: "calendar", label: "Calendar", count: 0, icon: "▤" },
    { id: "archive", label: "Archive", count: archived.length, icon: "▣" }, { id: "trash", label: "Trash", count: trashed.length, icon: "⌫" },
  ];

  const syncText = sync === "saving" ? "Saving…" : sync === "synced" ? "Saved to your account" : sync === "error" ? "Offline: saved on this device only" : "";
  const folderOf = (n: Note) => folders.find(f => f.id === n.folderId);

  // calendar grid
  const calCells = useMemo(() => {
    const [y, m] = calYm.split("-").map(Number);
    const first = new Date(y, m - 1, 1).getDay(), days = new Date(y, m, 0).getDate();
    return [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => `${calYm}-${String(i + 1).padStart(2, "0")}`)] as (string | null)[];
  }, [calYm]);

  if (!clockReady) return <main className="grid min-h-screen place-items-center bg-slate-50 text-sm font-semibold text-slate-500">Loading notes…</main>;

  return (
    <main className="min-h-screen bg-[#f6f7fb] text-slate-900">
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3"><PageBack fallback="/dashboard" /><div><Link href="/" title="Portify BD home" aria-label="Portify BD home" className="logo-home inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-brand-700"><BrandMark size={18} />Portify BD</Link><h1 className="text-xl font-extrabold tracking-tight">My Notes</h1></div></div>
          <label className="order-last flex min-w-0 basis-full items-center gap-2 rounded-xl bg-slate-100 px-3.5 py-2.5 text-slate-500 sm:order-none sm:basis-auto sm:flex-1 sm:max-w-md sm:mx-auto">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search notes and folders" aria-label="Search notes" className="min-w-0 flex-1 !border-0 !bg-transparent !shadow-none text-sm !outline-none" />
            {q && <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="text-xs font-bold">✕</button>}
          </label>
          <div className="ml-auto flex items-center gap-3">
            <span className={`hidden text-[11px] font-semibold sm:block ${sync === "error" ? "text-amber-700" : "text-slate-400"}`} aria-live="polite">{syncText}</span>
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Notes view">
              {([["notes", "Notes"], ["insights", "Insights"]] as const).map(([v, l]) => <button key={v} type="button" role="tab" aria-selected={mode === v} onClick={() => setMode(v)} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${mode === v ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>{l}</button>)}
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
        {!loaded ? <p className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">Loading your notes…</p> : mode === "insights" ? (
          <><p className="mb-4 text-sm text-slate-500">{userName ? `${userName}, here` : "Here"} is how you are using your notes.</p><NotesInsightsView data={data} today={today} /></>
        ) : (
          <div className="flex flex-col gap-6 lg:flex-row">
            {/* left rail */}
            <aside className="lg:w-52 lg:shrink-0">
              <div className="rounded-2xl bg-white p-4 shadow-sm lg:sticky lg:top-24">
                <div className="flex items-center gap-3 lg:flex-col lg:items-start">
                  <button type="button" onClick={() => createNote()} className="flex items-center gap-2 text-sm font-semibold text-slate-900"><span className="grid h-7 w-7 place-items-center rounded-lg bg-slate-900 text-white" aria-hidden="true">+</span>Add new</button>
                  <div className="flex gap-2 lg:ml-9 lg:flex-col" aria-label="Create a note with a colour">{NOTE_COLORS.map(c => <button key={c} type="button" onClick={() => createNote(c)} aria-label={`New ${NOTE_PALETTE[c].label} note`} title={`New ${NOTE_PALETTE[c].label} note`} className="h-5 w-5 rounded-full ring-offset-2 transition hover:ring-2 hover:ring-slate-300" style={{ background: NOTE_PALETTE[c].dot }} />)}</div>
                </div>
                <nav className="mt-4 flex gap-1 overflow-x-auto border-t border-slate-100 pt-3 lg:flex-col lg:overflow-visible" aria-label="Notes sections">
                  {navItems.map(n => <button key={n.id} type="button" onClick={() => { setView(n.id); setFolderFilter(null); }} aria-current={view === n.id ? "page" : undefined} className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] font-medium transition ${view === n.id ? "bg-brand-50 text-brand-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"}`}><span aria-hidden="true" className="w-4 text-center">{n.icon}</span><span className="flex-1">{n.label}</span>{n.count > 0 && <span className="text-[11px] font-bold text-slate-400">{n.count}</span>}</button>)}
                </nav>
                <p className="mt-4 hidden rounded-lg bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500 lg:block">Your admin can view your notes to support your learning. Turn on <b>🔒 Private</b> inside a note to hide its text.</p>
              </div>
            </aside>

            <div className="min-w-0 flex-1 space-y-9">
              {view === "notes" && (<>
                <section aria-labelledby="folders-h">
                  <h2 id="folders-h" className="text-[26px] font-semibold tracking-tight">Recent Folders</h2>
                  <div className="mt-3"><Tabs value={folderTab} onChange={setFolderTab} label="Folder period" /></div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {folderRows.map(r => <FolderTile key={r.f.id} folder={r.f} count={r.count} active={folderFilter === r.f.id} onOpen={() => setFolderFilter(id => (id === r.f.id ? null : r.f.id))} onMenu={el => { const b = el.getBoundingClientRect(); setMenu({ id: r.f.id, x: Math.min(b.right - 160, window.innerWidth - 176), y: b.bottom + 4 }); }} />)}
                    <DashedTile label="New folder" onClick={() => setFolderDialog({ name: "", color: "blue" })}><FileIcon color="#222" size={34} /></DashedTile>
                  </div>
                  {folderRows.length === 0 && folders.length > 0 && <p className="mt-3 text-sm text-slate-400">No folders match this period.</p>}
                </section>

                <section aria-labelledby="notes-h">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div><h2 id="notes-h" className="text-[26px] font-semibold tracking-tight">{activeFolder ? activeFolder.name : "My Notes"}</h2>
                      {activeFolder && <button type="button" onClick={() => setFolderFilter(null)} className="mt-1 text-xs font-bold text-brand-700">← Show all notes</button>}</div>
                    {noteTab === "month" && <MonthNav ym={ym} onChange={setYm} />}
                  </div>
                  <div className="mt-3"><Tabs value={noteTab} onChange={setNoteTab} label="Note period" /></div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {shownNotes.map(n => <NoteCard key={n.id} note={n} onOpen={() => openNote(n)} />)}
                    <DashedTile label="New Note" onClick={() => createNote()}><PencilBadge size={30} /></DashedTile>
                  </div>
                  {shownNotes.length === 0 && <p className="mt-4 text-sm text-slate-500">{term ? `No notes match “${q.trim()}”.` : active.length === 0 ? "No notes yet. Pick a colour on the left or press New Note to write your first one." : "No notes in this period."}</p>}
                </section>
              </>)}

              {view === "calendar" && (
                <section aria-labelledby="cal-h">
                  <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="cal-h" className="text-[26px] font-semibold tracking-tight">Calendar</h2><MonthNav ym={calYm} onChange={setCalYm} /></div>
                  <div className="mt-4 rounded-3xl bg-white p-4 shadow-sm sm:p-6">
                    <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-400">{["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map(d => <span key={d}>{d}</span>)}</div>
                    <div className="mt-2 grid grid-cols-7 gap-1.5">{calCells.map((k, i) => k === null ? <span key={`e${i}`} /> : (
                      <button key={k} type="button" onClick={() => setCalDay(k)} aria-pressed={calDay === k} aria-label={`${shortDate(k)}, ${calCounts.get(k) || 0} notes`} className={`flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition ${calDay === k ? "bg-slate-900 font-bold text-white" : k === today ? "bg-brand-50 font-bold text-brand-700" : "hover:bg-slate-100"}`}>
                        {Number(k.slice(8))}{calCounts.get(k) ? <span className={`mt-0.5 rounded-full px-1.5 text-[9px] font-bold ${calDay === k ? "bg-white/25" : "bg-brand-600 text-white"}`}>{calCounts.get(k)}</span> : null}
                      </button>))}</div>
                  </div>
                  <h3 className="mt-6 text-lg font-semibold">Notes on {shortDate(calDay)}</h3>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{calNotes.map(n => <NoteCard key={n.id} note={n} onOpen={() => openNote(n)} />)}</div>
                  {calNotes.length === 0 && <p className="mt-3 text-sm text-slate-500">Nothing written on this day.</p>}
                </section>
              )}

              {view === "archive" && (
                <section><h2 className="text-[26px] font-semibold tracking-tight">Archive</h2><p className="mt-1 text-sm text-slate-500">Notes you have put away. Open one to restore it.</p>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{searchHits.map(n => <NoteCard key={n.id} note={n} onOpen={() => openNote(n)} />)}</div>
                  {searchHits.length === 0 && <p className="mt-4 text-sm text-slate-500">{term ? "No archived notes match your search." : "Your archive is empty."}</p>}</section>
              )}

              {view === "trash" && (
                <section><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-[26px] font-semibold tracking-tight">Trash</h2><p className="mt-1 text-sm text-slate-500">Notes are deleted for good after {TRASH_DAYS} days.</p></div>{trashed.length > 0 && <button type="button" onClick={emptyTrash} className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50">Empty trash</button>}</div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{trashed.filter(matches).map(n => (
                    <div key={n.id} className="flex flex-col gap-2"><div className="opacity-70"><NoteCard note={n} onOpen={() => undefined} /></div>
                      <div className="flex gap-2"><button type="button" onClick={() => patchNote(n.id, { trashedAt: null })} className="flex-1 rounded-lg bg-white py-2 text-xs font-bold text-brand-700 shadow-sm hover:bg-brand-50">Restore</button><button type="button" onClick={() => deleteForever(n.id)} className="flex-1 rounded-lg bg-white py-2 text-xs font-bold text-red-700 shadow-sm hover:bg-red-50">Delete forever</button></div></div>))}</div>
                  {trashed.length === 0 && <p className="mt-4 text-sm text-slate-500">Trash is empty.</p>}</section>
              )}
            </div>
          </div>
        )}
      </div>

      {/* folder menu */}
      {menu && <>
        <button type="button" aria-label="Close menu" className="fixed inset-0 z-40 cursor-default" onClick={() => setMenu(null)} />
        <div role="menu" className="fixed z-50 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-sm shadow-xl" style={{ left: Math.max(8, menu.x), top: menu.y }}>
          <button type="button" role="menuitem" className="block w-full px-4 py-2 text-left hover:bg-slate-50" onClick={() => { const f = folders.find(x => x.id === menu.id); if (f) setFolderDialog({ id: f.id, name: f.name, color: f.color }); setMenu(null); }}>Rename / colour</button>
          <button type="button" role="menuitem" className="block w-full px-4 py-2 text-left text-red-700 hover:bg-red-50" onClick={() => deleteFolder(menu.id)}>Delete folder</button>
        </div></>}

      {/* folder dialog */}
      {folderDialog && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" onMouseDown={e => { if (e.target === e.currentTarget) setFolderDialog(null); }}>
          <form onSubmit={e => { e.preventDefault(); saveFolder(); }} role="dialog" aria-modal="true" aria-label="Folder" className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-extrabold">{folderDialog.id ? "Edit folder" : "New folder"}</h2>
            <label className="mt-4 block text-xs font-bold text-slate-500">Name<input autoFocus value={folderDialog.name} maxLength={60} onChange={e => setFolderDialog({ ...folderDialog, name: e.target.value })} placeholder="e.g. Class Notes" className="mt-1 w-full border px-3 py-2.5 text-sm font-normal text-slate-900" /></label>
            <p className="mt-4 text-xs font-bold text-slate-500">Colour</p>
            <div className="mt-2 flex gap-2.5">{NOTE_COLORS.map(c => <button key={c} type="button" aria-label={NOTE_PALETTE[c].label} aria-pressed={folderDialog.color === c} onClick={() => setFolderDialog({ ...folderDialog, color: c })} className={`grid h-9 w-9 place-items-center rounded-full ring-offset-2 ${folderDialog.color === c ? "ring-2 ring-slate-900" : ""}`} style={{ background: FOLDER_PALETTE[c].icon }}>{folderDialog.color === c ? <span className="text-xs font-black text-white">✓</span> : null}</button>)}</div>
            <div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setFolderDialog(null)} className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button><button type="submit" disabled={!folderDialog.name.trim()} className="btn-indigo rounded-lg px-4 py-2 text-sm font-bold disabled:opacity-40">Save</button></div>
          </form>
        </div>)}

      {/* note editor */}
      {editor && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-3 sm:p-6" onMouseDown={e => { if (e.target === e.currentTarget) setEditor(null); }}>
          <div role="dialog" aria-modal="true" aria-label="Edit note" className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl shadow-2xl" style={{ background: NOTE_PALETTE[editor.color].card, color: NOTE_PALETTE[editor.color].ink }}>
            <div className="flex flex-wrap items-center gap-2 px-5 pt-4 sm:px-6">
              <div className="flex gap-2" role="group" aria-label="Note colour">{NOTE_COLORS.map(c => <button key={c} type="button" onClick={() => editNote({ color: c })} aria-label={NOTE_PALETTE[c].label} aria-pressed={editor.color === c} className={`h-6 w-6 rounded-full border-2 ${editor.color === c ? "border-slate-900" : "border-white/70"}`} style={{ background: NOTE_PALETTE[c].card }} />)}</div>
              <select value={editor.folderId || ""} onChange={e => editNote({ folderId: e.target.value || null })} aria-label="Folder" className="ml-auto max-w-[150px] !rounded-lg border-0 !bg-white/60 px-2 py-1.5 text-xs font-semibold !shadow-none"><option value="">No folder</option>{folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
              <button type="button" onClick={() => setEditor(null)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full bg-white/60 text-sm font-black hover:bg-white">✕</button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-2 pt-3 sm:px-6">
              <input autoFocus={isNewDraft.current} value={editor.title} maxLength={MAX_TITLE} onChange={e => editNote({ title: e.target.value })} placeholder="Title" aria-label="Note title" className="w-full !border-0 !bg-transparent !px-0 text-2xl font-semibold !shadow-none !outline-none placeholder:opacity-50" />
              <div className="my-2 border-b" style={{ borderColor: `${NOTE_PALETTE[editor.color].ink}30` }} />
              <textarea value={editor.body} maxLength={MAX_BODY} onChange={e => editNote({ body: e.target.value })} placeholder="Start writing…" aria-label="Note text" rows={12} className="min-h-[260px] w-full resize-none !border-0 !bg-transparent !px-0 text-[15px] leading-7 !shadow-none !outline-none placeholder:opacity-50" />
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t px-5 py-3 text-xs font-semibold sm:px-6" style={{ borderColor: `${NOTE_PALETTE[editor.color].ink}25` }}>
              <span className="opacity-75">{wordCount(editor.body)} words · {fmtDate(editor.createdAt)}</span>
              <div className="ml-auto flex flex-wrap gap-1.5">
                <button type="button" aria-pressed={!!editor.pinned} onClick={() => editNote({ pinned: !editor.pinned })} className="rounded-lg bg-white/60 px-2.5 py-1.5 hover:bg-white">{editor.pinned ? "📌 Unpin" : "📌 Pin"}</button>
                <button type="button" aria-pressed={!!editor.private} title="Admins will not see the text of a private note" onClick={() => editNote({ private: !editor.private })} className="rounded-lg bg-white/60 px-2.5 py-1.5 hover:bg-white">{editor.private ? "🔒 Private" : "🔓 Visible to admin"}</button>
                <button type="button" onClick={() => { editNote({ archived: !editor.archived }); setEditor(null); }} className="rounded-lg bg-white/60 px-2.5 py-1.5 hover:bg-white">{editor.archived ? "Unarchive" : "Archive"}</button>
                <button type="button" onClick={trashEditor} className="rounded-lg bg-white/60 px-2.5 py-1.5 text-red-800 hover:bg-white">Move to trash</button>
                <button type="button" onClick={() => setEditor(null)} className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-white">Done</button>
              </div>
            </div>
          </div>
        </div>)}
    </main>
  );
}
