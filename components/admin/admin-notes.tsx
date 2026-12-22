"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FolderTile, NoteCard, NotesInsightsView, fmtDate, fmtStamp } from "@/components/notes/note-parts";
import { NOTE_PALETTE, localKey, shortDate, type Folder, type Note } from "@/lib/notes-insights";

type Row = { id: string; name: string; email: string; syncedAt: string; summary: { total: number; archived: number; folders: number; privateCount: number; words: number; today: number; week: number; streak: number; lastActive: string; lastActiveMs: number } };
type Recent = { id: string; studentId: string; student: string; title: string; preview: string; color: Note["color"]; updatedAt: number; private: boolean };
type List = { students: Row[]; recent: Recent[]; totals: { students: number; activeToday: number; notes: number; notesWeek: number; words: number } };

export function AdminNotesList() {
  const [d, setD] = useState<List | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"recent" | "notes" | "week" | "words" | "streak">("recent");
  useEffect(() => {
    fetch(`/api/admin/notes?today=${localKey()}`, { cache: "no-store" })
      .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setD(j); })
      .catch(e => setError(e.message || "Could not load user notes"));
  }, []);
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = (d?.students || []).filter(s => !term || s.name.toLowerCase().includes(term) || s.email.toLowerCase().includes(term));
    const by = { recent: (s: Row) => s.summary.lastActiveMs, notes: (s: Row) => s.summary.total, week: (s: Row) => s.summary.week, words: (s: Row) => s.summary.words, streak: (s: Row) => s.summary.streak };
    return [...list].sort((a, b) => by[sort](b) - by[sort](a));
  }, [d, q, sort]);

  if (error) return <p className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}. If the table is missing, run supabase/notes.sql.</p>;
  if (!d) return <p className="rounded-xl bg-white p-6">Loading user notes…</p>;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[{ l: "Users writing", v: d.totals.students }, { l: "Active today", v: d.totals.activeToday }, { l: "Total notes", v: d.totals.notes }, { l: "New this week", v: d.totals.notesWeek }, { l: "Words written", v: d.totals.words.toLocaleString() }].map(c => <div key={c.l} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-semibold text-slate-500">{c.l}</p><p className="mt-2 text-2xl font-black">{c.v}</p></div>)}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-black">Users</h2>
          <div className="flex flex-wrap gap-2">
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name or email" className="rounded-lg border px-3 py-2 text-sm" />
            <select value={sort} onChange={e => setSort(e.target.value as typeof sort)} aria-label="Sort by" className="rounded-lg border px-2 py-2 text-sm"><option value="recent">Most recently active</option><option value="notes">Most notes</option><option value="week">Most new this week</option><option value="words">Most words</option><option value="streak">Longest streak</option></select>
          </div>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead><tr className="text-[11px] uppercase tracking-wide text-slate-400"><th className="py-2 font-semibold">User</th><th className="font-semibold">Notes</th><th className="font-semibold">Folders</th><th className="font-semibold">7 days</th><th className="font-semibold">Words</th><th className="font-semibold">Streak</th><th className="font-semibold">Private</th><th className="font-semibold">Last active</th><th /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(s => (
                <tr key={s.id}>
                  <td className="py-3"><p className="font-bold">{s.name || "Student"}</p><p className="text-[11px] text-slate-400">{s.email}</p></td>
                  <td>{s.summary.total}</td><td>{s.summary.folders}</td><td>{s.summary.week}</td><td>{s.summary.words.toLocaleString()}</td><td>{s.summary.streak}d</td><td>{s.summary.privateCount}</td>
                  <td className="text-xs text-slate-500">{s.summary.lastActive ? shortDate(s.summary.lastActive) : "Never"}</td>
                  <td className="text-right"><Link href={`/admin/notes/${s.id}`} className="text-xs font-bold text-brand-700">View notes →</Link></td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-sm text-slate-400">{d.students.length ? "No users match your search." : "No user has saved notes yet."}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-black">Latest note activity</h2>
        <p className="mt-1 text-xs text-slate-500">The 12 most recently edited notes across all users. Private notes show only a placeholder.</p>
        <ul className="mt-4 divide-y divide-slate-100">
          {d.recent.map(r => (
            <li key={`${r.studentId}-${r.id}`} className="flex items-start gap-3 py-3">
              <span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ background: NOTE_PALETTE[r.color].dot }} />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{r.private ? "🔒 Private note" : r.title}</p>{r.preview && <p className="truncate text-xs text-slate-500">{r.preview}</p>}</div>
              <div className="shrink-0 text-right text-[11px] text-slate-400"><Link href={`/admin/notes/${r.studentId}`} className="font-bold text-brand-700">{r.student}</Link><br />{fmtStamp(r.updatedAt)}</div>
            </li>
          ))}
          {d.recent.length === 0 && <li className="py-6 text-center text-sm text-slate-400">No notes yet.</li>}
        </ul>
      </section>
    </div>
  );
}

type Detail = { user: { id: string; name: string; email: string }; data: { notes: Note[]; folders: Folder[] } | null; syncedAt: string | null };

export function AdminNotesStudent({ id, compact }: { id: string; compact?: boolean }) {
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"notes" | "insights">("notes");
  const [q, setQ] = useState("");
  const [folder, setFolder] = useState<string | null>(null);
  const [open, setOpen] = useState<Note | null>(null);
  useEffect(() => {
    fetch(`/api/admin/notes/${id}`, { cache: "no-store" })
      .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setD(j); })
      .catch(e => setError(e.message || "Could not load notes"));
  }, [id]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);

  const notes = d?.data?.notes || [], folders = d?.data?.folders || [];
  const term = q.trim().toLowerCase();
  const live = useMemo(() => notes.filter(n => !n.trashedAt), [notes]);
  const shown = useMemo(() => live.filter(n => (!folder || n.folderId === folder) && (!term || n.title.toLowerCase().includes(term) || n.body.toLowerCase().includes(term))).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt - a.updatedAt), [live, folder, term]);

  if (error) return <p className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>;
  if (!d) return <p className="rounded-xl bg-white p-6 text-sm">Loading notes…</p>;
  const empty = !d.data || live.length === 0 && folders.length === 0;
  const today = localKey();
  return (
    <div className="space-y-4">
      {!compact && <Link href="/admin/notes" className="text-xs font-bold text-brand-700">← Back to user notes</Link>}
      <section className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-5">
        <div><p className="text-[10px] font-black uppercase tracking-widest text-brand-700">STUDENT NOTES</p><h2 className="mt-1 text-xl font-black">{d.user.name || "Student"}</h2><p className="text-sm text-slate-500">{d.user.email}</p></div>
        <div className="flex items-center gap-4">
          {!empty && <div className="flex gap-1 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Notes view">{(["notes", "insights"] as const).map(v => <button key={v} type="button" role="tab" aria-selected={tab === v} onClick={() => setTab(v)} className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize ${tab === v ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>{v}</button>)}</div>}
          <div className="text-right text-[11px] text-slate-400">{d.syncedAt ? <>Last synced<br />{new Date(d.syncedAt).toLocaleString()}</> : "Not synced yet"}{compact && <><br /><Link href={`/admin/notes/${id}`} className="font-bold text-brand-700">Open full view →</Link></>}</div>
        </div>
      </section>

      {empty ? <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">This user has not written any notes yet.</p>
        : tab === "insights" ? <NotesInsightsView data={d.data!} today={today} />
        : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search this user's notes" aria-label="Search notes" className="min-w-[220px] flex-1 rounded-lg border px-3 py-2 text-sm" />
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">{shown.length} of {live.length} notes</span>
            </div>
            {folders.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {folders.map(f => <div key={f.id}><FolderTile folder={f} count={live.filter(n => n.folderId === f.id).length} active={folder === f.id} onOpen={() => setFolder(cur => (cur === f.id ? null : f.id))} /></div>)}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{shown.map(n => <NoteCard key={n.id} note={n} onOpen={() => setOpen(n)} />)}</div>
            {shown.length === 0 && <p className="text-sm text-slate-500">No notes match.</p>}
          </div>
        )}

      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" onMouseDown={e => { if (e.target === e.currentTarget) setOpen(null); }}>
          <div role="dialog" aria-modal="true" aria-label="Note" className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl shadow-2xl" style={{ background: NOTE_PALETTE[open.color].card, color: NOTE_PALETTE[open.color].ink }}>
            <div className="flex items-start justify-between gap-3 px-6 pt-5"><div><h3 className="break-words text-2xl font-semibold">{open.title || "Untitled note"}</h3><p className="mt-1 text-xs opacity-75">Created {fmtDate(open.createdAt)} · edited {fmtStamp(open.updatedAt)}{open.folderId ? ` · ${folders.find(f => f.id === open.folderId)?.name || ""}` : ""}{open.archived ? " · Archived" : ""}</p></div><button type="button" onClick={() => setOpen(null)} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/60 text-sm font-black hover:bg-white">✕</button></div>
            <div className="mt-3 min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap break-words px-6 pb-6 text-[15px] leading-7">{open.body || <span className="italic opacity-70">No text.</span>}</div>
            <p className="border-t px-6 py-2.5 text-[11px] font-semibold opacity-75" style={{ borderColor: `${NOTE_PALETTE[open.color].ink}25` }}>Read-only admin view</p>
          </div>
        </div>
      )}
    </div>
  );
}
