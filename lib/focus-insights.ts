// Pure helpers for Focus Mate insights. Used by the student page and the admin pages.
// All dates are plain "YYYY-MM-DD" keys (the student's own local day), so results do not depend on the server time zone.

export const DAILY_GOAL_MIN = 120;

export type FocusTask = { id?: string; title?: string; done?: boolean; date?: string; due?: string; doneOn?: string; kind?: string };
export type FocusSkill = { id: string; name: string; targetMin: number; loggedMin: number };
export type FocusData = {
  tasks?: FocusTask[];
  minutes?: Record<string, number>;
  sessions?: Record<string, number>;
  skills?: FocusSkill[];
};

const WD = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n: number) => String(n).padStart(2, "0");
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export const isDayKey = (v: unknown): v is string => typeof v === "string" && DAY_RE.test(v);
export const localKey = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const utc = (k: string) => { const [y, m, d] = k.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const toKey = (ms: number) => { const d = new Date(ms); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
export const addDays = (k: string, n: number) => toKey(utc(k) + n * 86400000);
export const diffDays = (a: string, b: string) => Math.round((utc(a) - utc(b)) / 86400000);
const weekday = (k: string) => new Date(utc(k)).getUTCDay();
export const shortDate = (k: string) => `${MONTHS[Number(k.slice(5, 7)) - 1]} ${Number(k.slice(8, 10))}`;
export const ymAdd = (ym: string, delta: number) => { const [y, m] = ym.split("-").map(Number); const t = y * 12 + (m - 1) + delta; return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`; };
export const fmtMin = (m: number) => { const v = Math.max(0, Math.round(m)); if (v < 60) return `${v}m`; const h = Math.floor(v / 60), r = v % 60; return r ? `${h}h ${r}m` : `${h}h`; };

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);

// Data comes from the browser, so it is cleaned before any maths is done on it.
function prep(data: FocusData | null | undefined) {
  const tasks = (Array.isArray(data?.tasks) ? data!.tasks!.slice(0, 5000) : []).filter(t => t && typeof t === "object");
  const doneBy: Record<string, number> = {};
  for (const t of tasks) if (t.done && isDayKey(t.doneOn)) doneBy[t.doneOn] = (doneBy[t.doneOn] || 0) + 1;
  const clean = (src: unknown) => { const out: Record<string, number> = {}; if (src && typeof src === "object") for (const [k, v] of Object.entries(src as Record<string, unknown>)) if (isDayKey(k) && num(v)) out[k] = num(v); return out; };
  const skills = (Array.isArray(data?.skills) ? data!.skills!.slice(0, 50) : []).filter(s => s && typeof s.name === "string")
    .map(s => ({ id: String(s.id), name: s.name.slice(0, 40), targetMin: num(s.targetMin), loggedMin: num(s.loggedMin) }));
  return { tasks, doneBy, minutes: clean(data?.minutes), sessions: clean(data?.sessions), skills };
}
type P = ReturnType<typeof prep>;
const sessionsOn = (p: P, k: string) => p.sessions[k] ?? Math.round((p.minutes[k] || 0) / 25);
const dueKey = (t: FocusTask) => (isDayKey(t.due) ? t.due : isDayKey(t.date) ? t.date : "");
const sumMinutes = (p: P, from: string, to: string) => { let s = 0; for (let i = 0, n = diffDays(to, from); i <= n; i++) s += p.minutes[addDays(from, i)] || 0; return s; };

function completion(p: P, from: string, to: string) {
  const list = p.tasks.filter(t => { const d = dueKey(t); return d && d >= from && d <= to; });
  const done = list.filter(t => t.done).length;
  return { done, total: list.length, pct: list.length ? Math.round((done / list.length) * 100) : 0 };
}

function streaks(p: P, today: string) {
  const productive = (k: string) => (p.minutes[k] || 0) > 0 || (p.doneBy[k] || 0) > 0;
  let current = 0, k = productive(today) ? today : addDays(today, -1);
  while (productive(k) && current < 3650) { current++; k = addDays(k, -1); }
  const keys = Array.from(new Set([...Object.keys(p.minutes), ...Object.keys(p.doneBy)])).filter(productive).sort();
  let longest = 0, run = 0, prev = "";
  for (const key of keys) { run = prev && diffDays(key, prev) === 1 ? run + 1 : 1; longest = Math.max(longest, run); prev = key; }
  return { current, longest, lastActive: keys.length ? keys[keys.length - 1] : "" };
}
export const productivityStreak = (data: FocusData, today: string) => streaks(prep(data), today).current;

export function computeInsights(data: FocusData, today: string) {
  const p = prep(data);
  const activeKeys = Object.keys(p.minutes);
  const totalMinutes = activeKeys.reduce((s, k) => s + p.minutes[k], 0);
  const totalSessions = activeKeys.reduce((s, k) => s + sessionsOn(p, k), 0);
  const activeDays = activeKeys.length;

  const last7 = Array.from({ length: 7 }, (_, i) => { const key = addDays(today, i - 6); return { key, label: WD[weekday(key)], minutes: p.minutes[key] || 0, completed: p.doneBy[key] || 0 }; });
  const weekMinutes = last7.reduce((s, d) => s + d.minutes, 0);
  const prevWeekMinutes = sumMinutes(p, addDays(today, -13), addDays(today, -7));
  const weekStart = addDays(today, -weekday(today));
  const weekDays = Array.from({ length: 7 }, (_, i) => { const key = addDays(weekStart, i); return { key, label: WD[i], isToday: key === today, future: key > today, productive: (p.minutes[key] || 0) > 0 || (p.doneBy[key] || 0) > 0 }; });
  const weeks = Array.from({ length: 8 }, (_, i) => { const end = addDays(today, -7 * (7 - i)), start = addDays(end, -6); return { key: end, label: shortDate(start), minutes: sumMinutes(p, start, end) }; });

  const skills = p.skills.map(s => ({ ...s, pct: s.targetMin ? Math.min(100, Math.round((s.loggedMin / s.targetMin) * 100)) : 0 }));
  const st = streaks(p, today);
  return {
    totalMinutes, totalSessions, activeDays,
    avgMinPerActiveDay: activeDays ? Math.round(totalMinutes / activeDays) : 0,
    avgSessionsPerActiveDay: activeDays ? Math.round((totalSessions / activeDays) * 10) / 10 : 0,
    todayMinutes: p.minutes[today] || 0, weekMinutes, prevWeekMinutes,
    weekDeltaPct: prevWeekMinutes ? Math.round(((weekMinutes - prevWeekMinutes) / prevWeekMinutes) * 100) : null,
    last7, weekDays, weeks,
    completion: { week: completion(p, addDays(today, -6), today), month: completion(p, addDays(today, -29), today), all: completion(p, "0000-01-01", today) },
    streak: { current: st.current, longest: st.longest }, lastActive: st.lastActive, skills,
  };
}

export function summarize(data: FocusData, today: string) {
  const i = computeInsights(data, today);
  return { todayMinutes: i.todayMinutes, weekMinutes: i.weekMinutes, totalMinutes: i.totalMinutes, streak: i.streak.current, completion30: i.completion.month.total ? i.completion.month.pct : null, lastActive: i.lastActive };
}

export function monthReport(data: FocusData, today: string, ym: string) {
  const p = prep(data);
  const [y, m] = ym.split("-").map(Number);
  const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const curYm = today.slice(0, 7);
  const elapsed = ym < curYm ? dim : ym === curYm ? Number(today.slice(8, 10)) : 0;
  const daily = Array.from({ length: dim }, (_, i) => { const key = `${ym}-${pad(i + 1)}`; return { day: i + 1, key, minutes: p.minutes[key] || 0, future: key > today }; });
  const minutes = daily.reduce((s, d) => s + d.minutes, 0);
  const sessions = daily.reduce((s, d) => s + sessionsOn(p, d.key), 0);
  const to = `${ym}-${pad(dim)}`;
  const comp = `${ym}-01` > today ? { done: 0, total: 0, pct: 0 } : completion(p, `${ym}-01`, to > today ? today : to);
  const prevMinutes = Object.keys(p.minutes).filter(k => k.startsWith(ymAdd(ym, -1))).reduce((s, k) => s + p.minutes[k], 0);
  const best = daily.reduce((a, d) => (d.minutes > a.minutes ? d : a), daily[0]);
  const completedInMonth = Object.entries(p.doneBy).filter(([k]) => k.startsWith(ym)).reduce((s, [, v]) => s + v, 0);
  const overdueNow = p.tasks.filter(t => !t.done && dueKey(t) && dueKey(t) < today).length;
  const goalDays = daily.filter(d => d.minutes >= DAILY_GOAL_MIN).length;
  const activeDays = daily.filter(d => d.minutes > 0).length;
  const verdict = !minutes && !comp.total ? "No focus time or tasks recorded for this month."
    : comp.total && comp.pct < 50 ? "Task completion is below half. Try planning fewer tasks per day."
    : activeDays >= Math.max(1, Math.round(elapsed * 0.7)) ? "Very consistent month. Keep the routine going."
    : "Good progress. A few more focus days would make it more consistent.";
  return {
    ym, label: `${MONTH_NAMES[m - 1]} ${y}`, daily, minutes, sessions, activeDays, goalDays, elapsed,
    avgPerDay: elapsed ? Math.round(minutes / elapsed) : 0,
    best: best && best.minutes > 0 ? best : null,
    prevMinutes, deltaPct: prevMinutes ? Math.round(((minutes - prevMinutes) / prevMinutes) * 100) : null,
    tasksDue: comp.total, tasksDone: comp.done, completionPct: comp.pct, completedInMonth, overdueNow, verdict,
  };
}

export function monthReportText(r: ReturnType<typeof monthReport>, name?: string) {
  const lines = [`Focus Mate monthly report${name ? ` for ${name}` : ""}, ${r.label}`,
    `Focus time: ${fmtMin(r.minutes)} in ${r.sessions} session${r.sessions === 1 ? "" : "s"} over ${r.activeDays} active day${r.activeDays === 1 ? "" : "s"} (average ${fmtMin(r.avgPerDay)} per day)`,
    `Tasks: ${r.tasksDone}/${r.tasksDue} due tasks completed (${r.completionPct}%), ${r.completedInMonth} finished this month`,
    `Days at the ${fmtMin(DAILY_GOAL_MIN)} goal: ${r.goalDays}`];
  if (r.best) lines.push(`Best day: ${shortDate(r.best.key)} with ${fmtMin(r.best.minutes)}`);
  if (r.deltaPct !== null) lines.push(`Compared with last month: ${r.deltaPct >= 0 ? "+" : ""}${r.deltaPct}% focus time`);
  lines.push(r.verdict);
  return lines.join("\n");
}
