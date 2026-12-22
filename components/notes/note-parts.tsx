"use client";
// Presentational pieces shared by the student Notes page and the admin pages.
import { FOLDER_PALETTE, NOTE_PALETTE, computeInsights, plainPreview, shortDate, type Folder, type Note, type NotesData } from "@/lib/notes-insights";
import { useMemo } from "react";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const fmtDate = (ms: number) => { const d = new Date(ms); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`; };
export const fmtStamp = (ms: number) => { const d = new Date(ms); return `${d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}, ${DAYS[d.getDay()]}`; };

export function FileIcon({ color, size = 48 }: { color: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true"><path d="M8 12a6 6 0 0 1 6-6h14l12 12v18a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6V12Z" fill={color} /><path d="M28 6v8a4 4 0 0 0 4 4h8" fill="#fff" fillOpacity=".55" /></svg>;
}
export function PencilBadge({ size = 24, dark = true }: { size?: number; dark?: boolean }) {
  return <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-md" style={{ width: size, height: size, background: dark ? "#111" : "transparent" }}><svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></span>;
}
const ClockIcon = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></svg>;

export function NoteCard({ note, onOpen, studentLabel }: { note: Note; onOpen: () => void; studentLabel?: string }) {
  const p = NOTE_PALETTE[note.color];
  return (
    <article role="button" tabIndex={0} onClick={onOpen} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }} aria-label={`Open note ${note.title || "Untitled"}`}
      className="flex min-h-[250px] cursor-pointer flex-col rounded-3xl p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2" style={{ background: p.card, color: p.ink }}>
      <p className="text-[11px] opacity-80">{fmtDate(note.createdAt)}{studentLabel ? ` · ${studentLabel}` : ""}</p>
      <div className="mt-1 flex items-start justify-between gap-2 border-b pb-2.5" style={{ borderColor: `${p.ink}30` }}>
        <h3 className="min-w-0 break-words text-[19px] font-semibold leading-snug">{note.title || "Untitled note"}</h3>
        <PencilBadge />
      </div>
      <p className="mt-3 line-clamp-5 whitespace-pre-line break-words text-[13.5px] leading-6 opacity-85">{plainPreview(note.body, 240) || <span className="italic opacity-70">No text yet</span>}</p>
      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-4 text-[11px] opacity-85">
        <span className="inline-flex items-center gap-1.5"><ClockIcon />{fmtStamp(note.updatedAt)}</span>
        {note.pinned && <span className="font-semibold">📌 Pinned</span>}
        {note.private && <span className="font-semibold">🔒 Private</span>}
      </div>
    </article>
  );
}

export function FolderTile({ folder, count, onOpen, onMenu, active }: { folder: Folder; count: number; onOpen: () => void; onMenu?: (el: HTMLElement) => void; active?: boolean }) {
  const p = FOLDER_PALETTE[folder.color];
  return (
    <div className={`relative flex min-h-[180px] flex-col rounded-3xl p-5 transition hover:shadow-md ${active ? "ring-2 ring-brand-600" : ""}`} style={{ background: p.bg }}>
      <button type="button" onClick={onOpen} aria-label={`Open folder ${folder.name}`} className="absolute inset-0 rounded-3xl" />
      <div className="relative flex items-start justify-between"><FileIcon color={p.icon} />
        {onMenu && <button type="button" aria-label={`Folder options for ${folder.name}`} onClick={e => onMenu(e.currentTarget)} className="relative z-10 grid h-8 w-8 place-items-center rounded-full text-xl font-black leading-none text-slate-900 hover:bg-black/5">•••</button>}
      </div>
      <div className="relative mt-auto pt-4"><h3 className="break-words text-xl font-semibold text-slate-900">{folder.name}</h3><p className="mt-1 text-[11px] text-slate-600">{fmtDate(folder.updatedAt)} · {count} note{count === 1 ? "" : "s"}</p></div>
    </div>
  );
}

export function DashedTile({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className="flex min-h-[150px] flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-slate-300 bg-transparent text-sm font-medium text-slate-700 transition hover:border-brand-500 hover:bg-white/70 hover:text-brand-700">{children}<span>{label}</span></button>;
}

const card = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

export function NotesInsightsView({ data, today }: { data: NotesData; today: string }) {
  const ins = useMemo(() => computeInsights(data, today), [data, today]);
  const max = Math.max(3, ...ins.perDay.map(d => d.count));
  const folderMax = Math.max(1, ...ins.byFolder.map(f => f.count));
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { l: "Total notes", v: String(ins.total), s: `${ins.archived} archived · ${ins.folders} folder${ins.folders === 1 ? "" : "s"}` },
          { l: "Words written", v: ins.words.toLocaleString(), s: `About ${ins.avgWords} per note` },
          { l: "New this week", v: String(ins.week), s: `${ins.month} in the last 30 days` },
          { l: "Active days", v: String(ins.activeDays), s: "Days with note activity" },
        ].map(c => <div key={c.l} className={card}><p className="text-xs font-semibold text-slate-500">{c.l}</p><p className="mt-2 text-3xl font-black tracking-tight">{c.v}</p><p className="mt-1 text-xs text-slate-400">{c.s}</p></div>)}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <section className={card}>
          <div className="flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-orange-50 text-2xl" aria-hidden="true">📝</div>
            <div><h2 className="text-xl font-extrabold">{ins.streak} day note streak</h2><p className="text-sm text-slate-500">{ins.streak === 0 ? "Write or edit a note today to start a streak." : ins.streak < 3 ? "Good start!" : "Great habit, keep going!"}</p></div>
          </div>
          <div className="mt-5 grid grid-cols-7 gap-1 text-center">
            {ins.weekDays.map(d => (
              <div key={d.key} className="flex flex-col items-center gap-1.5">
                <span className={`grid h-9 w-9 place-items-center rounded-full border-2 text-sm font-bold ${d.active ? "border-brand-600 bg-brand-600 text-white" : d.isToday ? "border-brand-600 text-brand-700" : "border-slate-200 text-transparent"}`}>{d.active ? "✓" : "·"}</span>
                <span className={`text-[11px] font-semibold ${d.isToday ? "text-brand-700" : "text-slate-400"}`}>{d.label}</span>
              </div>
            ))}
          </div>
        </section>
        <section className={card}>
          <h2 className="text-sm font-extrabold">Notes by colour</h2>
          {ins.byColor.length === 0 ? <p className="mt-4 text-sm text-slate-400">No notes yet.</p> : (
            <ul className="mt-4 space-y-2.5">{ins.byColor.map(c => <li key={c.color} className="flex items-center gap-3 text-sm"><span className="h-3.5 w-3.5 rounded-full" style={{ background: NOTE_PALETTE[c.color].dot }} /><span className="w-16 text-slate-600">{NOTE_PALETTE[c.color].label}</span><span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full" style={{ width: `${(c.count / ins.total) * 100}%`, background: NOTE_PALETTE[c.color].dot }} /></span><span className="w-6 text-right font-bold">{c.count}</span></li>)}</ul>
          )}
        </section>
      </div>

      <section className={card}>
        <div className="flex items-center justify-between"><h2 className="text-sm font-extrabold">Notes created, last 14 days</h2><span className="text-[11px] text-slate-400">{ins.perDay.reduce((s, d) => s + d.count, 0)} total</span></div>
        <div className="mt-5 flex h-40 items-end gap-1.5" role="img" aria-label="Bar chart of notes created per day">
          {ins.perDay.map((d, i) => (
            <div key={d.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" title={`${shortDate(d.key)}: ${d.count} new, ${ins.edits[i]} edited`}>
              <span className="text-[10px] font-bold text-slate-500">{d.count || ""}</span>
              <div className="w-full rounded-t-md bg-brand-600" style={{ height: `${Math.max(d.count ? 6 : 2, (d.count / max) * 100)}%`, opacity: d.count ? 1 : 0.15 }} />
              <span className="text-[9px] font-semibold text-slate-400">{i % 2 === 0 ? d.label.split(" ")[1] : ""}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className={card}>
          <h2 className="text-sm font-extrabold">Notes by folder</h2>
          {ins.byFolder.length === 0 ? <p className="mt-4 text-sm text-slate-400">No notes yet.</p> : <ul className="mt-4 space-y-2.5">{ins.byFolder.map(f => <li key={f.name} className="flex items-center gap-3 text-sm"><span className="w-28 truncate text-slate-600" title={f.name}>{f.name}</span><span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-brand-600" style={{ width: `${(f.count / folderMax) * 100}%` }} /></span><span className="w-6 text-right font-bold">{f.count}</span></li>)}</ul>}
        </section>
        <section className={card}>
          <h2 className="text-sm font-extrabold">Longest note</h2>
          {ins.longest && ins.longest.body ? <div className="mt-3"><p className="font-bold">{ins.longest.title || "Untitled note"}</p><p className="text-xs text-slate-400">{ins.longest.body.trim().split(/\s+/).length.toLocaleString()} words · {fmtDate(ins.longest.updatedAt)}</p></div> : <p className="mt-4 text-sm text-slate-400">Write a note to see it here.</p>}
        </section>
      </div>
    </div>
  );
}
