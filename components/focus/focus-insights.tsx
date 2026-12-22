"use client";
import { useMemo, useState } from "react";
import { DAILY_GOAL_MIN, computeInsights, fmtMin, monthReport, monthReportText, shortDate, ymAdd, type FocusData } from "@/lib/focus-insights";

type Props = {
  data: FocusData;
  today: string; // user's local day, YYYY-MM-DD
  name?: string;
  // Only passed on the student page. The admin view is read-only.
  editable?: { addSkill: (name: string, hours: number) => void; removeSkill: (id: string) => void };
};

const card = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

export default function FocusInsights({ data, today, name, editable }: Props) {
  const [ym, setYm] = useState(today.slice(0, 7));
  const [mode, setMode] = useState<"daily" | "weekly">("daily");
  const [skillName, setSkillName] = useState("");
  const [skillHours, setSkillHours] = useState("20");
  const [copied, setCopied] = useState(false);
  const ins = useMemo(() => computeInsights(data, today), [data, today]);
  const rep = useMemo(() => monthReport(data, today, ym), [data, today, ym]);

  const bars = mode === "daily"
    ? rep.daily.map(d => ({ key: d.key, label: d.day === 1 || d.day % 5 === 0 ? String(d.day) : "", minutes: d.minutes, future: d.future }))
    : ins.weeks.map(w => ({ key: w.key, label: w.label, minutes: w.minutes, future: false }));
  const max = Math.max(60, ...bars.map(b => b.minutes));
  const goalPct = Math.min(100, Math.round((ins.todayMinutes / DAILY_GOAL_MIN) * 100));
  const streakNote = ins.streak.current === 0 ? "Finish a session or a task today to start a streak." : ins.streak.current < 3 ? "Building momentum!" : "Keep it going!";
  const R = 50, C = 2 * Math.PI * R;
  const comp = ins.completion;

  async function copy() { try { await navigator.clipboard.writeText(monthReportText(rep, name)); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ } }
  function submitSkill(e: React.FormEvent) {
    e.preventDefault();
    const n = skillName.trim(), h = Number(skillHours);
    if (!n || !editable || !Number.isFinite(h) || h <= 0) return;
    editable.addSkill(n.slice(0, 40), Math.min(1000, h)); setSkillName("");
  }

  return (
    <div className="space-y-5">
      {/* summary cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { l: "Time focused", v: fmtMin(ins.totalMinutes), s: `${ins.activeDays} active day${ins.activeDays === 1 ? "" : "s"}` },
          { l: "Focus sessions", v: String(ins.totalSessions), s: "All time" },
          { l: "Average study time", v: fmtMin(ins.avgMinPerActiveDay), s: "Per active day" },
          { l: "Average sessions", v: String(ins.avgSessionsPerActiveDay), s: "Per active day" },
        ].map(c => <div key={c.l} className={card}><p className="text-xs font-semibold text-slate-500">{c.l}</p><p className="mt-2 text-3xl font-black tracking-tight">{c.v}</p><p className="mt-1 text-xs text-slate-400">{c.s}</p></div>)}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        {/* streak */}
        <section className={card}>
          <div className="flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-orange-50 text-2xl" aria-hidden="true">🔥</div>
            <div><h2 className="text-xl font-extrabold">{ins.streak.current} day streak</h2><p className="text-sm text-slate-500">{streakNote}</p></div>
            <p className="ml-auto text-right text-[11px] font-semibold text-slate-400">Longest<br /><span className="text-base font-extrabold text-slate-700">{ins.streak.longest}d</span></p>
          </div>
          <p className="mt-5 text-sm font-bold">{fmtMin(ins.todayMinutes)} <span className="font-medium text-slate-400">/ {fmtMin(DAILY_GOAL_MIN)} today</span></p>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={goalPct} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${goalPct}%` }} /></div>
          <div className="mt-5 grid grid-cols-7 gap-1 text-center">
            {ins.weekDays.map(d => (
              <div key={d.key} className="flex flex-col items-center gap-1.5">
                <span className={`grid h-9 w-9 place-items-center rounded-full border-2 text-sm font-bold ${d.productive ? "border-brand-600 bg-brand-600 text-white" : d.isToday ? "border-brand-600 text-brand-700" : d.future ? "border-slate-100 text-slate-200" : "border-slate-200 text-transparent"}`}>{d.productive ? "✓" : "·"}</span>
                <span className={`text-[11px] font-semibold ${d.isToday ? "text-brand-700" : "text-slate-400"}`}>{d.label}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] text-slate-400">A day counts when you finish a focus session or complete a task.</p>
        </section>

        {/* task completion */}
        <section className={card}>
          <h2 className="text-sm font-extrabold">Task completion rate</h2>
          <div className="mt-3 flex items-center gap-5">
            <div className="relative h-32 w-32 shrink-0">
              <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90"><circle cx="60" cy="60" r={R} fill="none" stroke="#e2e8f0" strokeWidth="10" /><circle cx="60" cy="60" r={R} fill="none" stroke="#059669" strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - comp.month.pct / 100)} style={{ transition: "stroke-dashoffset .5s" }} /></svg>
              <div className="absolute inset-0 grid place-items-center text-center"><div><p className="text-2xl font-extrabold">{comp.month.pct}%</p><p className="text-[10px] font-semibold text-slate-500">last 30 days</p></div></div>
            </div>
            <ul className="space-y-2 text-xs">
              {[{ l: "Last 7 days", c: comp.week }, { l: "Last 30 days", c: comp.month }, { l: "All time", c: comp.all }].map(r => <li key={r.l}><span className="font-bold text-slate-700">{r.l}:</span> <span className="text-slate-500">{r.c.total ? `${r.c.done}/${r.c.total} done (${r.c.pct}%)` : "No tasks due"}</span></li>)}
            </ul>
          </div>
          <p className="mt-3 text-[11px] text-slate-400">Counts tasks whose due date has arrived.</p>
        </section>
      </div>

      {/* time spent */}
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold">Time spent</h2>
            <p className="text-[11px] text-slate-500">{mode === "daily" ? rep.label : "Last 8 weeks"} · this week {fmtMin(ins.weekMinutes)}{ins.weekDeltaPct !== null ? ` (${ins.weekDeltaPct >= 0 ? "+" : ""}${ins.weekDeltaPct}% vs last week)` : ""}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {mode === "daily" && (
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setYm(ymAdd(ym, -1))} aria-label="Previous month" className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50">‹</button>
                <button type="button" onClick={() => setYm(ymAdd(ym, 1))} disabled={ym >= today.slice(0, 7)} aria-label="Next month" className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30">›</button>
              </div>
            )}
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1" role="tablist">
              {(["daily", "weekly"] as const).map(m => <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`rounded-lg px-3 py-1.5 text-[11px] font-bold capitalize ${mode === m ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>{m}</button>)}
            </div>
          </div>
        </div>
        <div className="mt-5 flex gap-3">
          <div className="flex-1">
            <div className="flex h-44 items-end gap-[3px] border-b border-slate-200" role="img" aria-label={`Focused minutes, ${mode}`}>
              {bars.map(b => <div key={b.key} title={`${shortDate(b.key)}: ${fmtMin(b.minutes)}`} className="flex h-full flex-1 items-end"><div className={`w-full rounded-t ${b.future ? "bg-slate-100" : "bg-brand-600"}`} style={{ height: `${b.future ? 3 : Math.max(b.minutes ? 3 : 0, (b.minutes / max) * 100)}%` }} /></div>)}
            </div>
            <div className="mt-1.5 flex gap-[3px]">{bars.map(b => <span key={b.key} className="flex-1 overflow-visible whitespace-nowrap text-[10px] font-semibold text-slate-400">{b.label}</span>)}</div>
          </div>
          <div className="flex h-44 flex-col justify-between text-right text-[10px] font-semibold text-slate-400"><span>{fmtMin(max)}</span><span>{fmtMin(max / 2)}</span><span>0</span></div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* skills */}
        <section className={card}>
          <h2 className="text-sm font-extrabold">Skill progress</h2>
          <p className="text-[11px] text-slate-500">Focus time logged against each skill&apos;s target.</p>
          <ul className="mt-4 space-y-4">
            {ins.skills.map(s => (
              <li key={s.id}>
                <div className="flex items-center justify-between gap-2 text-sm"><span className="truncate font-bold">{s.name}</span><span className="shrink-0 text-xs text-slate-500">{fmtMin(s.loggedMin)} / {fmtMin(s.targetMin)} · {s.pct}%</span></div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${s.pct >= 100 ? "bg-emerald-500" : "bg-brand-600"}`} style={{ width: `${s.pct}%` }} /></div>
                  {editable && <button type="button" onClick={() => editable.removeSkill(s.id)} aria-label={`Remove ${s.name}`} className="text-slate-300 hover:text-red-600">×</button>}
                </div>
              </li>
            ))}
            {ins.skills.length === 0 && <li className="py-4 text-center text-xs text-slate-400">{editable ? "No skills yet. Add one below, then pick it in the Pomodoro timer." : "This user has not added any skills yet."}</li>}
          </ul>
          {editable && (
            <form onSubmit={submitSkill} className="mt-4 flex flex-wrap gap-2 rounded-xl bg-slate-50 p-3">
              <input value={skillName} onChange={e => setSkillName(e.target.value)} placeholder="Skill, e.g. Python" maxLength={40} className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" />
              <input type="number" min={1} max={1000} value={skillHours} onChange={e => setSkillHours(e.target.value)} aria-label="Target hours" className="w-20 rounded-lg border px-2 py-2 text-sm" />
              <span className="self-center text-xs text-slate-500">hours</span>
              <button className="rounded-lg bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700">Add</button>
            </form>
          )}
        </section>

        {/* monthly report */}
        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="text-sm font-extrabold">Monthly report</h2><p className="text-[11px] text-slate-500">{rep.label}</p></div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setYm(ymAdd(ym, -1))} aria-label="Previous month" className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50">‹</button>
              <button type="button" onClick={() => setYm(ymAdd(ym, 1))} disabled={ym >= today.slice(0, 7)} aria-label="Next month" className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30">›</button>
              <button type="button" onClick={copy} className="ml-1 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:border-brand-300">{copied ? "Copied" : "Copy"}</button>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 text-center sm:grid-cols-3">
            {[{ v: fmtMin(rep.minutes), l: "Focus time" }, { v: String(rep.sessions), l: "Sessions" }, { v: String(rep.activeDays), l: "Active days" }, { v: fmtMin(rep.avgPerDay), l: "Avg per day" }, { v: rep.tasksDue ? `${rep.completionPct}%` : "-", l: "Tasks done" }, { v: String(rep.goalDays), l: "Goal days" }].map(x => <div key={x.l} className="rounded-xl bg-slate-50 px-2 py-3"><p className="text-lg font-extrabold">{x.v}</p><p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{x.l}</p></div>)}
          </div>
          <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
            {rep.best && <li><span className="font-bold text-slate-700">Best day:</span> {shortDate(rep.best.key)} with {fmtMin(rep.best.minutes)}</li>}
            {rep.deltaPct !== null && <li><span className="font-bold text-slate-700">Vs last month:</span> {rep.deltaPct >= 0 ? "+" : ""}{rep.deltaPct}% focus time</li>}
            <li><span className="font-bold text-slate-700">Tasks:</span> {rep.tasksDone}/{rep.tasksDue} due tasks completed{rep.overdueNow > 0 ? `, ${rep.overdueNow} overdue right now` : ""}</li>
          </ul>
          <p className="mt-3 rounded-xl bg-brand-50 p-3 text-xs font-semibold text-brand-800">{rep.verdict}</p>
        </section>
      </div>
    </div>
  );
}
