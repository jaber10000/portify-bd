"use client";
import { useEffect, useMemo, useState } from "react";
import { cleanReminders } from "@/lib/toolbox/clean";
import { BUCKETS, CAT_COLOR, CAT_LABEL, bucketOf, fmtDue, nextDue, parseQuick, toIcs, until, type Bucket } from "@/lib/toolbox/reminders";
import { REM_CATEGORIES, type RemCategory, type RemPriority, type RemRepeat, type Reminder } from "@/lib/toolbox/types";
import { useToolState } from "./use-tool-state";
import ToolShell from "./tool-shell";

const newId = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const ALERTS = [{ v: 0, l: "At the time" }, { v: 10, l: "10 minutes before" }, { v: 30, l: "30 minutes before" }, { v: 60, l: "1 hour before" }, { v: 1440, l: "1 day before" }, { v: 2880, l: "2 days before" }];
const pad = (n: number) => String(n).padStart(2, "0");
const toLocalInput = (t: number, allDay: boolean) => { const d = new Date(t); const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; return allDay ? day : `${day}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
type Draft = { id?: string; title: string; category: RemCategory; when: string; allDay: boolean; priority: RemPriority; repeat: RemRepeat; alertBefore: number; notes: string; amount: string };
const blank = (): Draft => { const d = new Date(Date.now() + 86_400_000); d.setHours(9, 0, 0, 0); return { title: "", category: "deadline", when: toLocalInput(d.getTime(), false), allDay: false, priority: "normal", repeat: "none", alertBefore: 60, notes: "", amount: "" }; };

export default function Reminders({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const { data, update, ready, sync } = useToolState("reminders", userId, { items: [] as Reminder[] }, cleanReminders);
  const [now, setNow] = useState(() => Date.now()), [cat, setCat] = useState<RemCategory | "all">("all"), [q, setQ] = useState(""), [quick, setQuick] = useState(""), [draft, setDraft] = useState<Draft | null>(null);
  const [showDone, setShowDone] = useState(false), [perm, setPerm] = useState<NotificationPermission | "unsupported">("default"), [msg, setMsg] = useState("");
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(t); }, []);
  useEffect(() => { setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission); }, []);
  const say = (t: string) => { setMsg(t); window.setTimeout(() => setMsg(""), 2000); };

  // Browser alerts only fire while this page is open.
  useEffect(() => {
    if (perm !== "granted" || !ready) return;
    let sent: string[] = []; try { sent = JSON.parse(localStorage.getItem(`portify-tb:rem-sent:${userId}`) || "[]"); } catch { /* ignore */ }
    let changed = false;
    for (const r of data.items) {
      if (r.doneAt) continue; const at = r.due - r.alertBefore * 60_000, key = `${r.id}:${r.due}`;
      if (now >= at && now < r.due + 6 * 3_600_000 && !sent.includes(key)) { try { new Notification(r.title, { body: `${CAT_LABEL[r.category]} · ${fmtDue(r, now)}${r.amount ? ` · ${r.amount}` : ""}`, tag: key }); } catch { /* blocked */ } sent.push(key); changed = true; }
    }
    if (changed) try { localStorage.setItem(`portify-tb:rem-sent:${userId}`, JSON.stringify(sent.slice(-300))); } catch { /* ignore */ }
  }, [now, perm, ready, data.items, userId]);

  const visible = useMemo(() => { const s = q.trim().toLowerCase(); return data.items.filter(r => (cat === "all" || r.category === cat) && (!s || `${r.title} ${r.notes}`.toLowerCase().includes(s))); }, [data.items, cat, q]);
  const grouped = useMemo(() => {
    const g: Record<Bucket, Reminder[]> = { overdue: [], today: [], tomorrow: [], week: [], later: [], done: [] };
    visible.forEach(r => g[bucketOf(r, now)].push(r));
    (Object.keys(g) as Bucket[]).forEach(k => g[k].sort((a, b) => (k === "done" ? (b.doneAt || 0) - (a.doneAt || 0) : a.due - b.due)));
    return g;
  }, [visible, now]);
  const all = useMemo(() => { const c: Record<string, number> = { all: 0 }; data.items.filter(r => !r.doneAt).forEach(r => { c.all++; c[r.category] = (c[r.category] || 0) + 1; }); return c; }, [data.items]);
  const top = { overdue: grouped.overdue.length, today: grouped.today.length, week: grouped.tomorrow.length + grouped.week.length, done: data.items.filter(r => r.doneAt && now - r.doneAt < 7 * 86_400_000).length };

  function addQuick() {
    if (!quick.trim()) return; const p = parseQuick(quick, Date.now()), t = Date.now();
    update(d => ({ items: [...d.items, { id: newId(), title: p.title, category: p.category, due: p.due, allDay: p.allDay, notes: "", amount: "", priority: "normal", repeat: p.repeat, alertBefore: p.allDay ? 0 : 30, doneAt: null, createdAt: t, updatedAt: t }] }));
    setQuick(""); say(`Added for ${fmtDue({ ...blankR, due: p.due, allDay: p.allDay })}`);
  }
  const blankR: Reminder = { id: "", title: "", category: "other", due: 0, allDay: false, notes: "", amount: "", priority: "normal", repeat: "none", alertBefore: 0, doneAt: null, createdAt: 0, updatedAt: 0 };
  function commit() {
    if (!draft || !draft.title.trim() || !draft.when) return; const t = Date.now();
    const due = draft.allDay ? new Date(`${draft.when.slice(0, 10)}T00:00`).getTime() : new Date(draft.when).getTime(); if (!Number.isFinite(due)) return;
    const r: Reminder = { id: draft.id || newId(), title: draft.title.trim(), category: draft.category, due, allDay: draft.allDay, notes: draft.notes, amount: draft.amount.trim(), priority: draft.priority, repeat: draft.repeat, alertBefore: draft.allDay ? Math.max(draft.alertBefore, 0) : draft.alertBefore, doneAt: null, createdAt: t, updatedAt: t };
    update(d => ({ items: d.items.some(i => i.id === r.id) ? d.items.map(i => (i.id === r.id ? { ...r, createdAt: i.createdAt, doneAt: i.doneAt } : i)) : [...d.items, r] }));
    setDraft(null); say("Saved");
  }
  const edit = (r: Reminder) => setDraft({ id: r.id, title: r.title, category: r.category, when: toLocalInput(r.due, r.allDay), allDay: r.allDay, priority: r.priority, repeat: r.repeat, alertBefore: r.alertBefore, notes: r.notes, amount: r.amount });
  function toggle(r: Reminder) {
    update(d => ({ items: d.items.map(i => { if (i.id !== r.id) return i; if (i.doneAt) return { ...i, doneAt: null, updatedAt: Date.now() }; if (i.repeat !== "none") return { ...i, due: nextDue(i), updatedAt: Date.now() }; return { ...i, doneAt: Date.now(), updatedAt: Date.now() }; }) }));
    if (!r.doneAt && r.repeat !== "none") say("Done. Moved to the next date.");
  }
  const remove = (r: Reminder) => { if (window.confirm(`Delete “${r.title}”?`)) update(d => ({ items: d.items.filter(i => i.id !== r.id) })); };
  function ics(list: Reminder[], name: string) { if (!list.length) return; const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([toIcs(list)], { type: "text/calendar" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); }
  async function askPerm() { if (typeof Notification === "undefined") return; setPerm(await Notification.requestPermission()); }

  const row = (r: Reminder) => {
    const late = !r.doneAt && bucketOf(r, now) === "overdue", soon = !r.doneAt && !late && r.due - now < 3 * 3_600_000;
    return (
      <div key={r.id} className={`tb-item tb-rem ${r.doneAt ? "is-done" : ""}`}>
        <button type="button" className={`tb-check ${r.doneAt ? "is-on" : ""}`} aria-label={r.doneAt ? `Mark ${r.title} as not done` : `Mark ${r.title} as done`} aria-pressed={!!r.doneAt} onClick={() => toggle(r)}>✓</button>
        <div style={{ flex: 1, minWidth: 0, display: "grid", gap: 6 }}>
          <div className="tb-item-top"><span className="tb-dim" style={{ background: CAT_COLOR[r.category] }} aria-hidden /><h3 title={r.title}>{r.title}</h3><span className="tb-pill">{CAT_LABEL[r.category]}</span>{r.priority === "high" && <span className="tb-pill" style={{ color: "#dc2626" }}>High</span>}</div>
          <div className="tb-row" style={{ gap: 12 }}><span className={`tb-due ${late ? "is-late" : soon ? "is-soon" : ""}`}>{fmtDue(r, now)}{!r.doneAt && ` · ${until(r, now)}`}</span>{r.amount && <span className="tb-pill">{r.amount}</span>}{r.repeat !== "none" && <span className="tb-muted">Repeats {r.repeat}</span>}</div>
          {r.notes && <p className="tb-text" style={{ maxHeight: 70 }}>{r.notes}</p>}
          <div className="tb-acts" style={{ marginLeft: 0 }}><button type="button" className="tb-btn is-ghost is-sm" onClick={() => edit(r)}>Edit</button><button type="button" className="tb-btn is-ghost is-sm" onClick={() => ics([r], "reminder.ics")}>Add to calendar</button><button type="button" className="tb-btn is-danger is-sm" onClick={() => remove(r)}>Delete</button></div>
        </div>
      </div>
    );
  };

  return (
    <ToolShell tool="reminders" isAdmin={isAdmin} sync={sync}>
      <div className="tb-stats" style={{ marginBottom: 18 }}>
        <div className="tb-stat"><b style={{ color: top.overdue ? "#dc2626" : undefined }}>{top.overdue}</b><span>Overdue</span></div><div className="tb-stat"><b>{top.today}</b><span>Due today</span></div>
        <div className="tb-stat"><b>{top.week}</b><span>Next 7 days</span></div><div className="tb-stat"><b>{top.done}</b><span>Done this week</span></div>
      </div>
      <div className="tb-card" style={{ marginBottom: 18 }}>
        <label className="tb-field"><span>Add a reminder</span><input type="text" value={quick} onChange={e => setQuick(e.target.value)} onKeyDown={e => { if (e.key === "Enter") addQuick(); }} placeholder="Try: Pay internet bill tomorrow 6pm" /></label>
        <div className="tb-row" style={{ marginTop: 10 }}>
          <button type="button" className="tb-btn" disabled={!quick.trim()} onClick={addQuick}>Add</button><button type="button" className="tb-btn is-ghost" onClick={() => setDraft(blank())}>Add with details</button>
          <span className="tb-muted">Understands today, tomorrow, next friday, in 3 days, 5pm, every week.</span><span className="tb-ok" role="status" style={{ marginLeft: "auto" }}>{msg}</span>
        </div>
      </div>
      <div className="tb-row" style={{ marginBottom: 6 }}>
        <input type="search" aria-label="Search reminders" placeholder="Search reminders" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 280 }} />
        <div className="tb-tabs" role="tablist" aria-label="Category">
          <button type="button" role="tab" aria-selected={cat === "all"} className={`tb-tab ${cat === "all" ? "is-on" : ""}`} onClick={() => setCat("all")}>All {all.all || ""}</button>
          {REM_CATEGORIES.map(c => <button key={c} type="button" role="tab" aria-selected={cat === c} className={`tb-tab ${cat === c ? "is-on" : ""}`} onClick={() => setCat(c)}>{CAT_LABEL[c]} {all[c] || ""}</button>)}
        </div>
      </div>
      <div className="tb-row" style={{ margin: "8px 0 4px" }}>
        <button type="button" className="tb-btn is-ghost is-sm" disabled={!data.items.some(r => !r.doneAt)} onClick={() => ics(data.items.filter(r => !r.doneAt), "portify-reminders.ics")}>Export all to calendar</button>
        {perm === "default" && <button type="button" className="tb-btn is-ghost is-sm" onClick={askPerm}>Turn on browser alerts</button>}
        {perm === "granted" && <span className="tb-muted">Browser alerts are on. They appear while this page is open.</span>}
        {perm === "denied" && <span className="tb-muted">Alerts are blocked in your browser settings.</span>}
      </div>

      {!ready ? <p className="tb-muted">Loading…</p> : data.items.length === 0 ? (
        <div className="tb-card tb-empty"><h2>No reminders yet</h2><p>Add your next deadline, payment, class, assignment or interview above. Everything shows up here in one list.</p></div>
      ) : (
        <>
          {BUCKETS.filter(b => b.id !== "done").map(b => grouped[b.id].length > 0 && <div key={b.id}><div className="tb-bucket" style={b.id === "overdue" ? { color: "#dc2626" } : undefined}>{b.label}<em>{grouped[b.id].length}</em></div><div className="tb-list">{grouped[b.id].map(row)}</div></div>)}
          {visible.filter(r => !r.doneAt).length === 0 && <div className="tb-card tb-empty"><h2>{visible.length ? "All done here" : "Nothing matches"}</h2><p>{visible.length ? "Nice work. Completed items are listed below." : "Try a different search or category."}</p></div>}
          {grouped.done.length > 0 && <div><button type="button" className="tb-bucket" style={{ width: "100%", background: "none", border: 0, cursor: "pointer" }} aria-expanded={showDone} onClick={() => setShowDone(v => !v)}>Done<em>{grouped.done.length}</em><span style={{ marginLeft: "auto" }}>{showDone ? "Hide" : "Show"}</span></button>{showDone && <div className="tb-list">{grouped.done.map(row)}<div><button type="button" className="tb-btn is-danger is-sm" onClick={() => window.confirm("Delete all completed reminders?") && update(d => ({ items: d.items.filter(i => !i.doneAt) }))}>Clear completed</button></div></div>}</div>}
        </>
      )}

      {draft && (
        <div className="tb-modal-bg" role="dialog" aria-modal="true" aria-label={draft.id ? "Edit reminder" : "New reminder"} onMouseDown={e => { if (e.target === e.currentTarget) setDraft(null); }}>
          <div className="tb-modal tb-stack">
            <h2>{draft.id ? "Edit reminder" : "New reminder"}</h2>
            <label className="tb-field"><span>What do you need to remember?</span><input type="text" autoFocus value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></label>
            <div className="tb-row">
              <label className="tb-field"><span>Type</span><select value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value as RemCategory })}>{REM_CATEGORIES.map(c => <option key={c} value={c}>{CAT_LABEL[c]}</option>)}</select></label>
              <label className="tb-field"><span>Priority</span><select value={draft.priority} onChange={e => setDraft({ ...draft, priority: e.target.value as RemPriority })}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select></label>
            </div>
            <div className="tb-row">
              <label className="tb-field"><span>{draft.allDay ? "Date" : "Date and time"}</span><input type={draft.allDay ? "date" : "datetime-local"} value={draft.allDay ? draft.when.slice(0, 10) : draft.when} onChange={e => setDraft({ ...draft, when: e.target.value })} /></label>
              <label className="tb-field"><span>Repeat</span><select value={draft.repeat} onChange={e => setDraft({ ...draft, repeat: e.target.value as RemRepeat })}><option value="none">Does not repeat</option><option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option></select></label>
            </div>
            <label className="tb-row" style={{ fontSize: 13 }}><input type="checkbox" checked={draft.allDay} onChange={e => setDraft({ ...draft, allDay: e.target.checked, when: e.target.checked ? draft.when.slice(0, 10) : `${draft.when.slice(0, 10)}T09:00` })} /> All day, no specific time</label>
            <div className="tb-row">
              <label className="tb-field"><span>Alert</span><select value={draft.alertBefore} onChange={e => setDraft({ ...draft, alertBefore: +e.target.value })}>{ALERTS.map(a => <option key={a.v} value={a.v}>{a.l}</option>)}</select></label>
              {draft.category === "payment" && <label className="tb-field"><span>Amount</span><input type="text" value={draft.amount} onChange={e => setDraft({ ...draft, amount: e.target.value })} placeholder="৳1,500" /></label>}
            </div>
            <label className="tb-field"><span>Notes (optional)</span><textarea value={draft.notes} onChange={e => setDraft({ ...draft, notes: e.target.value })} style={{ minHeight: 80 }} /></label>
            <div className="tb-row" style={{ justifyContent: "flex-end" }}><button type="button" className="tb-btn is-ghost" onClick={() => setDraft(null)}>Cancel</button><button type="button" className="tb-btn" disabled={!draft.title.trim() || !draft.when} onClick={commit}>Save reminder</button></div>
          </div>
        </div>
      )}
    </ToolShell>
  );
}
