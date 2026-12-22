"use client";
import BrandMark from "@/components/brand/brand-mark";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PageBack from "@/components/navigation/page-back";
import FocusInsights from "@/components/focus/focus-insights";
import { productivityStreak } from "@/lib/focus-insights";

type Kind = "Task" | "Assignment" | "Exam" | "Deadline";
type Task = { id: string; title: string; tag: string; time: string; done: boolean; date: string; pomos: number; kind?: Kind; due?: string; doneOn?: string };
type Skill = { id: string; name: string; targetMin: number; loggedMin: number };
type Mode = "focus" | "short" | "long";
type Store = {
  tasks: Task[];
  minutes: Record<string, number>; // focused minutes per day (YYYY-MM-DD)
  sessions: Record<string, number>; // finished focus sessions per day
  skills: Skill[]; // skills with target and logged focus minutes
  blocked: string[];
  durations: Record<Mode, number>;
  focusMode: boolean;
  reminders: boolean; // browser notifications for overdue items
  notifiedOn: string; // last day an overdue notification was sent
};

const TAGS = ["Study", "Project", "Work", "Personal"];
const KINDS: Kind[] = ["Task", "Assignment", "Exam", "Deadline"];
const KIND_WEIGHT: Record<Kind, number> = { Exam: 20, Assignment: 12, Deadline: 10, Task: 0 };
const MODE_LABEL: Record<Mode, string> = { focus: "Focus", short: "Short break", long: "Long break" };
const DEFAULTS: Store = { tasks: [], minutes: {}, sessions: {}, skills: [], blocked: ["Facebook", "YouTube", "Instagram"], durations: { focus: 25, short: 5, long: 15 }, focusMode: true, reminders: false, notifiedOn: "" };
const DAILY_GOAL_MIN = 120;

const makeId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `t-${Date.now()}-${Math.random().toString(36).slice(2)}`);
const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const pad = (n: number) => String(n).padStart(2, "0");
const fmtTime = (t: string) => { if (!t) return ""; const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`; };

const parseKey = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const dayDiff = (a: string, b: string) => Math.round((parseKey(a).getTime() - parseKey(b).getTime()) / 86400000);
const dueOf = (t: Task) => t.due || t.date;
const kindOf = (t: Task): Kind => t.kind || "Task";
const dueText = (days: number) => (days < 0 ? `Overdue ${-days}d` : days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`);
const fmtDate = (k: string) => parseKey(k).toLocaleDateString("en-US", { month: "short", day: "numeric" });

// Auto-priority: how close the due date is, plus a bonus for exams and assignments.
function urgencyBase(days: number) { if (days < 0) return 100 + Math.min(30, -days); if (days === 0) return 70; if (days === 1) return 55; if (days <= 3) return 40; if (days <= 7) return 20; return 5; }
const priorityScore = (t: Task, today: string) => urgencyBase(dayDiff(dueOf(t), today)) + KIND_WEIGHT[kindOf(t)];
const priorityLabel = (score: number) => (score >= 80 ? "High" : score >= 45 ? "Medium" : "Low");
const PRIORITY_STYLE: Record<string, string> = { High: "bg-red-50 text-red-700", Medium: "bg-amber-50 text-amber-700", Low: "bg-slate-100 text-slate-500" };
const byPriority = (today: string) => (a: Task, b: Task) => priorityScore(b, today) - priorityScore(a, today) || (a.time || "99:99").localeCompare(b.time || "99:99") || a.title.localeCompare(b.title);

function greeting(date: Date) { const h = date.getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; }

export default function FocusMate({ userId, userName }: { userId: string; userName: string }) {
  const storageKey = `portifyFocus:${userId}`;
  const [store, setStore] = useState<Store>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const [mode, setMode] = useState<Mode>("focus");
  const [secondsLeft, setSecondsLeft] = useState(DEFAULTS.durations.focus * 60);
  const [running, setRunning] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState("");
  const [title, setTitle] = useState("");
  const [tag, setTag] = useState("Study");
  const [time, setTime] = useState("");
  const [kind, setKind] = useState<Kind>("Task");
  const [dueDate, setDueDate] = useState("1970-01-01");
  const [todayDate, setTodayDate] = useState<Date>(() => new Date(0));
  const [clockReady, setClockReady] = useState(false);
  const [hubFilter, setHubFilter] = useState<"All" | Kind>("All");
  const [notice, setNotice] = useState("");
  const [view, setView] = useState<"planner" | "insights">("planner");
  const [activeSkillId, setActiveSkillId] = useState("");
  const [cloudReady, setCloudReady] = useState(false);
  const [syncState, setSyncState] = useState<"idle" | "synced" | "error">("idle");
  const stamp = useRef(0); // time of the last local change, used to decide whether this device or the cloud is newer
  const applyingCloud = useRef(false);
  const [copied, setCopied] = useState(false);
  const [site, setSite] = useState("");
  const [message, setMessage] = useState("");
  const endAt = useRef(0);
  const today = keyOf(todayDate);

  useEffect(() => {
    const current = new Date();
    setTodayDate(current);
    setDueDate(keyOf(current));
    setClockReady(true);
  }, []);

  // ---- load / save (browser storage first, then synced to the cloud so admins can see it)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Store>;
        const merged: Store = { ...DEFAULTS, ...parsed, durations: { ...DEFAULTS.durations, ...(parsed.durations || {}) } };
        setStore(merged);
        setSecondsLeft(merged.durations.focus * 60);
      }
      stamp.current = Number(localStorage.getItem(`${storageKey}:ts`)) || (raw ? Date.now() : 0);
    } catch { /* ignore corrupted data */ }
    setLoaded(true);
  }, [storageKey]);

  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    fetch("/api/user/focus", { cache: "no-store" })
      .then(r => (r.ok ? r.json() : null))
      .then((j: { data: Partial<Store> | null; updatedAt: number } | null) => {
        if (cancelled || !j) return;
        if (j.data && Number(j.updatedAt) > stamp.current) {
          applyingCloud.current = true;
          stamp.current = Number(j.updatedAt);
          setStore(prev => ({ ...DEFAULTS, ...prev, ...j.data, durations: { ...DEFAULTS.durations, ...(j.data?.durations || {}) } }));
        }
        setSyncState("synced");
      })
      .catch(() => { if (!cancelled) setSyncState("error"); })
      .finally(() => { if (!cancelled) setCloudReady(true); });
    return () => { cancelled = true; };
  }, [loaded]);

  const hydrated = useRef(false);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(storageKey, JSON.stringify(store)); } catch { /* storage full or blocked */ }
    if (!hydrated.current) { hydrated.current = true; return; } // the first run only reflects what was loaded
    if (applyingCloud.current) { applyingCloud.current = false; return; }
    stamp.current = Date.now();
    try { localStorage.setItem(`${storageKey}:ts`, String(stamp.current)); } catch { /* optional */ }
  }, [store, loaded, storageKey]);

  // upload a moment after the last change so admins see the student's data
  useEffect(() => {
    if (!loaded || !cloudReady || !stamp.current) return;
    const id = window.setTimeout(() => {
      fetch("/api/user/focus", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: store, updatedAt: stamp.current }) })
        .then(r => setSyncState(r.ok ? "synced" : "error")).catch(() => setSyncState("error"));
    }, 1500);
    return () => window.clearTimeout(id);
  }, [store, loaded, cloudReady]);

  // ---- timer
  const finish = useCallback(() => {
    setRunning(false);
    if (mode === "focus") {
      const mins = store.durations.focus;
      setStore(prev => ({
        ...prev,
        minutes: { ...prev.minutes, [today]: (prev.minutes[today] || 0) + mins },
        sessions: { ...prev.sessions, [today]: (prev.sessions[today] || 0) + 1 },
        skills: activeSkillId ? prev.skills.map(k => (k.id === activeSkillId ? { ...k, loggedMin: k.loggedMin + mins } : k)) : prev.skills,
        tasks: prev.tasks.map(t => (t.id === activeTaskId ? { ...t, pomos: t.pomos + 1 } : t)),
      }));
      setMessage(`Nice work! ${mins} focused minutes added. Time for a break.`);
      setMode("short");
      setSecondsLeft(store.durations.short * 60);
    } else {
      setMessage("Break finished. Ready for the next focus session?");
      setMode("focus");
      setSecondsLeft(store.durations.focus * 60);
    }
    try { if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(200); } catch { /* optional */ }
  }, [mode, store.durations, today, activeTaskId, activeSkillId]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) finish();
    }, 500);
    return () => window.clearInterval(timer);
  }, [running, finish]);

  useEffect(() => {
    const previous = document.title;
    if (running) document.title = `${pad(Math.floor(secondsLeft / 60))}:${pad(secondsLeft % 60)} · ${MODE_LABEL[mode]}`;
    return () => { document.title = previous; };
  }, [running, secondsLeft, mode]);

  function start() { if (secondsLeft <= 0) return; setMessage(""); endAt.current = Date.now() + secondsLeft * 1000; setRunning(true); }
  function pause() { setRunning(false); }
  function reset() { setRunning(false); setSecondsLeft(store.durations[mode] * 60); }
  function switchMode(next: Mode) { setRunning(false); setMode(next); setSecondsLeft(store.durations[next] * 60); setMessage(""); }
  function adjust(delta: number) {
    if (running) return;
    const next = Math.min(90, Math.max(5, store.durations[mode] + delta));
    setStore(prev => ({ ...prev, durations: { ...prev.durations, [mode]: next } }));
    setSecondsLeft(next * 60);
  }

  // ---- tasks
  function addTask(e: React.FormEvent) {
    e.preventDefault();
    const name = title.trim();
    if (!name) return;
    const due = dueDate || today;
    setStore(prev => ({ ...prev, tasks: [...prev.tasks, { id: makeId(), title: name.slice(0, 80), tag, time, done: false, date: due, due, kind, pomos: 0 }] }));
    setTitle(""); setTime("");
  }
  const toggleTask = (id: string) => setStore(prev => ({ ...prev, tasks: prev.tasks.map(t => (t.id === id ? { ...t, done: !t.done, doneOn: t.done ? undefined : today } : t)) }));
  const moveToToday = (id: string) => setStore(prev => ({ ...prev, tasks: prev.tasks.map(t => (t.id === id ? { ...t, due: today, date: today } : t)) }));

  // ---- overdue reminders (in-app banner always; browser notification if allowed)
  async function enableReminders() {
    if (typeof Notification === "undefined") { setNotice("This browser does not support notifications. The in-app overdue banner still works."); return; }
    try {
      const result = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (result === "granted") { setStore(prev => ({ ...prev, reminders: true, notifiedOn: "" })); setNotice("Overdue reminders are on."); }
      else setNotice("Notifications are blocked. Allow them in your browser settings to get overdue alerts.");
    } catch { setNotice("Could not turn on notifications in this browser."); }
  }
  const disableReminders = () => { setStore(prev => ({ ...prev, reminders: false })); setNotice("Overdue notifications are off."); };

  useEffect(() => {
    if (!loaded || !store.reminders) return;
    const check = () => {
      try {
        if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
        const day = keyOf(new Date());
        if (store.notifiedOn === day) return;
        const late = store.tasks.filter(t => !t.done && dueOf(t) < day);
        if (!late.length) return;
        new Notification(`${late.length} overdue item${late.length > 1 ? "s" : ""}`, { body: late.slice(0, 3).map(t => t.title).join(", ") });
        setStore(prev => ({ ...prev, notifiedOn: day }));
      } catch { /* notifications are optional */ }
    };
    check();
    const id = window.setInterval(check, 60000);
    return () => window.clearInterval(id);
  }, [loaded, store.reminders, store.tasks, store.notifiedOn]);
  const removeTask = (id: string) => { setStore(prev => ({ ...prev, tasks: prev.tasks.filter(t => t.id !== id) })); if (activeTaskId === id) setActiveTaskId(""); };

  // ---- skills
  const addSkill = (name: string, hours: number) => setStore(prev => (prev.skills.some(k => k.name.toLowerCase() === name.toLowerCase()) ? prev : { ...prev, skills: [...prev.skills, { id: makeId(), name, targetMin: Math.round(hours * 60), loggedMin: 0 }] }));
  const removeSkill = (id: string) => { setStore(prev => ({ ...prev, skills: prev.skills.filter(k => k.id !== id) })); if (activeSkillId === id) setActiveSkillId(""); };

  // ---- distraction list
  function addSite(e: React.FormEvent) {
    e.preventDefault();
    const value = site.trim().slice(0, 40);
    if (!value || store.blocked.some(x => x.toLowerCase() === value.toLowerCase())) { setSite(""); return; }
    setStore(prev => ({ ...prev, blocked: [...prev.blocked, value] }));
    setSite("");
  }

  // ---- derived data
  const overdue = useMemo(() => store.tasks.filter(t => !t.done && dueOf(t) < today).sort(byPriority(today)), [store.tasks, today]);
  // today's list: due today, overdue and still open, or finished today. Sorted by auto-priority.
  const todays = useMemo(() => store.tasks.filter(t => dueOf(t) === today || (!t.done && dueOf(t) < today) || (t.done && t.doneOn === today)).sort((a, b) => Number(a.done) - Number(b.done) || byPriority(today)(a, b)), [store.tasks, today]);
  const doneCount = todays.filter(t => t.done).length;
  const performance = todays.length ? Math.round((doneCount / todays.length) * 100) : 0;
  const hub = useMemo(() => store.tasks.filter(t => !t.done && kindOf(t) !== "Task" && (hubFilter === "All" || kindOf(t) === hubFilter)).sort((a, b) => dueOf(a).localeCompare(dueOf(b)) || byPriority(today)(a, b)), [store.tasks, hubFilter, today]);
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = new Date(todayDate); d.setDate(d.getDate() - (6 - i));
    const k = keyOf(d);
    return { key: k, label: d.toLocaleDateString("en-US", { weekday: "short" }).charAt(0), full: d.toLocaleDateString("en-US", { weekday: "short", day: "numeric" }), minutes: store.minutes[k] || 0, completed: store.tasks.filter(t => t.done && t.doneOn === k).length, isToday: k === today };
  }), [store.minutes, store.tasks, today, todayDate]);
  const weekMax = Math.max(DAILY_GOAL_MIN, ...week.map(d => d.minutes));
  const weekTotal = week.reduce((sum, d) => sum + d.minutes, 0);
  const todayMinutes = store.minutes[today] || 0;
  const streak = useMemo(() => productivityStreak(store, today), [store, today]);

  // ---- daily progress report
  const report = useMemo(() => {
    const completedToday = store.tasks.filter(t => t.done && t.doneOn === today);
    const pendingToday = store.tasks.filter(t => !t.done && dueOf(t) === today);
    const upcoming = store.tasks.filter(t => !t.done && kindOf(t) !== "Task" && dayDiff(dueOf(t), today) > 0 && dayDiff(dueOf(t), today) <= 7).sort((a, b) => dueOf(a).localeCompare(dueOf(b)));
    const next = store.tasks.filter(t => !t.done).sort(byPriority(today))[0];
    const goalPct = Math.min(100, Math.round((todayMinutes / DAILY_GOAL_MIN) * 100));
    const verdict = !todays.length && !todayMinutes ? "Nothing planned or tracked today yet."
      : overdue.length ? `${overdue.length} overdue item${overdue.length > 1 ? "s" : ""} need attention first.`
      : pendingToday.length ? `${pendingToday.length} task${pendingToday.length > 1 ? "s" : ""} still open for today.`
      : "Everything planned for today is done. Great job!";
    return { completedToday, pendingToday, upcoming, next, goalPct, verdict };
  }, [store.tasks, today, todayMinutes, todays.length, overdue.length]);

  function reportText() {
    const lines = [`Focus Mate daily report, ${fmtDate(today)}`, `Completed: ${report.completedToday.length} | Still open today: ${report.pendingToday.length} | Overdue: ${overdue.length}`, `Focused: ${todayMinutes} min (${report.goalPct}% of ${DAILY_GOAL_MIN} min goal) | Streak: ${streak} day${streak === 1 ? "" : "s"}`];
    if (report.completedToday.length) lines.push("Done: " + report.completedToday.map(t => t.title).join(", "));
    if (overdue.length) lines.push("Overdue: " + overdue.map(t => `${t.title} (${dueText(dayDiff(dueOf(t), today))})`).join(", "));
    if (report.upcoming.length) lines.push("Coming up: " + report.upcoming.map(t => `${t.title} [${kindOf(t)}, ${fmtDate(dueOf(t))}]`).join(", "));
    lines.push(report.verdict);
    return lines.join("\n");
  }
  async function copyReport() {
    try { await navigator.clipboard.writeText(reportText()); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { setNotice("Could not copy. Select the report text and copy it manually."); }
  }

  const calendar = useMemo(() => {
    const now = todayDate; const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const cells: (number | null)[] = Array(first.getDay()).fill(null);
    for (let d = 1; d <= days; d++) cells.push(d);
    return { cells, label: now.toLocaleDateString("en-US", { month: "long", year: "numeric" }), day: now.getDate() };
  }, [todayDate]);

  const total = store.durations[mode] * 60;
  const progress = total ? 1 - secondsLeft / total : 0;
  const R = 78, C = 2 * Math.PI * R;
  const first = userName.split(" ")[0] || "there";
  const activeTask = store.tasks.find(t => t.id === activeTaskId);

  if (!clockReady) return <main className="grid min-h-screen place-items-center bg-slate-50 text-sm font-semibold text-slate-500">Preparing your planner…</main>;

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <PageBack fallback="/dashboard" />
            <div><Link href="/" title="Portify BD home" aria-label="Portify BD home" className="logo-home inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-brand-700"><BrandMark size={18} />Portify BD</Link><h1 className="text-lg font-extrabold">Focus Mate</h1></div>
          </div>
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Focus Mate view">
            {(["planner", "insights"] as const).map(v => <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize ${view === v ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>{v}</button>)}
          </div>
          <button type="button" role="switch" aria-checked={store.focusMode} onClick={() => setStore(prev => ({ ...prev, focusMode: !prev.focusMode }))} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1.5 pl-3 pr-1.5 text-xs font-bold text-slate-700">
            Focus mode
            <span className={`relative h-6 w-11 rounded-full transition ${store.focusMode ? "bg-brand-600" : "bg-slate-300"}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${store.focusMode ? "left-[22px]" : "left-0.5"}`} /></span>
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {overdue.length > 0 && (
          <section role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-red-800">{overdue.length} overdue item{overdue.length > 1 ? "s" : ""}</h2>
              {store.reminders
                ? <button type="button" onClick={disableReminders} className="text-[11px] font-bold text-red-700 underline">Turn off notifications</button>
                : <button type="button" onClick={enableReminders} className="rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-red-700">Enable notifications</button>}
            </div>
            <ul className="mt-3 space-y-2">
              {overdue.slice(0, 5).map(t => (
                <li key={t.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate font-bold">{t.title}</span>
                  <span className="text-[11px] font-semibold text-red-700">{kindOf(t)} · {dueText(dayDiff(dueOf(t), today))}</span>
                  <button type="button" onClick={() => moveToToday(t.id)} className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 hover:border-brand-300">Move to today</button>
                  <button type="button" onClick={() => toggleTask(t.id)} className="rounded-lg bg-brand-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-brand-700">Done</button>
                </li>
              ))}
            </ul>
            {overdue.length > 5 && <p className="mt-2 text-[11px] text-red-700">+{overdue.length - 5} more in Today&apos;s tasks</p>}
          </section>
        )}
        {notice && <p role="status" className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700">{notice}</p>}
        {syncState === "error" && <p className="rounded-xl bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800">Could not sync to the cloud. Your data is saved on this device and will sync when the connection works.</p>}
        {view === "insights" ? <FocusInsights data={store} today={today} name={userName} editable={{ addSkill, removeSkill }} /> : <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
          <div className="space-y-5">
            {/* greeting + calendar */}
            <section className="grid gap-5 overflow-hidden rounded-2xl bg-slate-900 p-6 text-white shadow-sm sm:grid-cols-[1fr_auto]">
              <div className="flex flex-col justify-between gap-5">
                <div>
                  <h2 className="text-2xl font-extrabold">{greeting(todayDate)}, {first}!</h2>
                  <p className="mt-2 text-sm text-slate-300">{todays.length === 0 ? "You have no tasks yet. Add your first task for today." : `You have ${todays.length - doneCount} task${todays.length - doneCount === 1 ? "" : "s"} left for today.`}</p>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  {[{ v: `${todayMinutes}m`, l: "Focused today" }, { v: `${weekTotal}m`, l: "This week" }, { v: `${streak}d`, l: "Day streak" }].map(s => <div key={s.l} className="rounded-xl bg-white/10 px-2 py-3"><p className="text-lg font-extrabold">{s.v}</p><p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-300">{s.l}</p></div>)}
                </div>
              </div>
              <div className="rounded-xl bg-white/10 p-3 sm:w-60">
                <p className="mb-2 text-center text-xs font-bold">{calendar.label}</p>
                <div className="grid grid-cols-7 gap-1 text-center text-[10px]">
                  {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i} className="font-bold text-slate-400">{d}</span>)}
                  {calendar.cells.map((d, i) => <span key={i} className={`grid h-6 place-items-center rounded-full text-[11px] ${d === calendar.day ? "bg-brand-500 font-bold text-white" : "text-slate-200"}`}>{d ?? ""}</span>)}
                </div>
              </div>
            </section>

            {/* assignments, exams and deadlines in one place */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold">Assignments, exams &amp; deadlines</h2>
                <div className="flex gap-1" role="tablist" aria-label="Filter by type">
                  {(["All", "Assignment", "Exam", "Deadline"] as const).map(f => <button key={f} type="button" role="tab" aria-selected={hubFilter === f} onClick={() => setHubFilter(f)} className={`rounded-full px-3 py-1 text-[11px] font-bold ${hubFilter === f ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-500"}`}>{f}</button>)}
                </div>
              </div>
              <ul className="mt-3 divide-y divide-slate-100">
                {hub.map(t => {
                  const days = dayDiff(dueOf(t), today);
                  return (
                    <li key={t.id} className="flex items-center gap-3 py-3">
                      <input type="checkbox" checked={t.done} onChange={() => toggleTask(t.id)} aria-label={`Mark ${t.title} done`} className="h-4 w-4 shrink-0 accent-blue-600" />
                      <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{t.title}</p><p className="text-[11px] text-slate-500">{kindOf(t)} · {t.tag} · {fmtDate(dueOf(t))}{t.time ? ` ${fmtTime(t.time)}` : ""}</p></div>
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${days < 0 ? "bg-red-50 text-red-700" : days === 0 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}`}>{dueText(days)}</span>
                    </li>
                  );
                })}
                {hub.length === 0 && <li className="py-6 text-center text-xs text-slate-400">No pending {hubFilter === "All" ? "assignments, exams or deadlines" : hubFilter.toLowerCase() + "s"}. Add one from the form on the right.</li>}
              </ul>
            </section>

            <div className="grid gap-5 sm:grid-cols-[1.3fr_1fr]">
              {/* weekly productivity */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between"><h2 className="text-sm font-extrabold">Weekly productivity</h2><span className="text-[11px] font-semibold text-slate-500">{weekTotal} min total</span></div>
                <div className="mt-4 flex h-40 items-end justify-between gap-2" role="img" aria-label="Focused minutes for the last 7 days">
                  {week.map(d => (
                    <div key={d.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                      <span className="text-[10px] font-semibold text-slate-500">{d.minutes || ""}</span>
                      <div className="flex w-full flex-1 items-end rounded-full bg-slate-100"><div className={`w-full rounded-full transition-all ${d.isToday ? "bg-brand-600" : "bg-brand-300"}`} style={{ height: `${Math.max(d.minutes ? 8 : 0, (d.minutes / weekMax) * 100)}%` }} /></div>
                      <span className={`text-[11px] font-bold ${d.isToday ? "text-brand-700" : "text-slate-400"}`}>{d.label}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[11px] text-slate-500">Daily goal: {DAILY_GOAL_MIN} focused minutes.</p>
              </section>

              {/* task performance */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Task performance</h2><p className="text-[11px] text-slate-500">Today</p>
                <div className="relative mx-auto mt-3 h-36 w-36">
                  <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90"><circle cx="60" cy="60" r="50" fill="none" stroke="#e2e8f0" strokeWidth="10" /><circle cx="60" cy="60" r="50" fill="none" stroke="#059669" strokeWidth="10" strokeLinecap="round" strokeDasharray={2 * Math.PI * 50} strokeDashoffset={2 * Math.PI * 50 * (1 - performance / 100)} style={{ transition: "stroke-dashoffset .5s" }} /></svg>
                  <div className="absolute inset-0 grid place-items-center text-center"><div><p className="text-2xl font-extrabold">{performance}%</p><p className="text-[10px] font-semibold text-slate-500">{doneCount}/{todays.length} done</p></div></div>
                </div>
              </section>
            </div>

            {/* daily progress report */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><h2 className="text-sm font-extrabold">Daily progress report</h2><p className="text-[11px] text-slate-500">{fmtDate(today)}</p></div>
                <button type="button" onClick={copyReport} className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:border-brand-300">{copied ? "Copied" : "Copy report"}</button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 text-center">
                {[{ v: report.completedToday.length, l: "Completed" }, { v: report.pendingToday.length, l: "Open today" }, { v: overdue.length, l: "Overdue" }, { v: `${report.goalPct}%`, l: "Focus goal" }].map(x => <div key={x.l} className="rounded-xl bg-slate-50 px-2 py-3"><p className="text-lg font-extrabold">{x.v}</p><p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{x.l}</p></div>)}
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-700">{report.verdict}</p>
              {report.completedToday.length > 0 && <p className="mt-2 text-xs text-slate-500"><span className="font-bold text-slate-700">Done:</span> {report.completedToday.map(t => t.title).join(", ")}</p>}
              {report.upcoming.length > 0 && <p className="mt-1 text-xs text-slate-500"><span className="font-bold text-slate-700">Coming up:</span> {report.upcoming.slice(0, 4).map(t => `${t.title} (${fmtDate(dueOf(t))})`).join(", ")}</p>}
              {report.next && <p className="mt-1 text-xs text-slate-500"><span className="font-bold text-slate-700">Next priority:</span> {report.next.title}</p>}
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[320px] text-left text-[11px]">
                  <thead><tr className="text-slate-400"><th className="py-1 font-semibold">Day</th><th className="py-1 font-semibold">Focus (min)</th><th className="py-1 font-semibold">Tasks done</th></tr></thead>
                  <tbody>{[...week].reverse().map(d => <tr key={d.key} className={`border-t border-slate-100 ${d.isToday ? "font-bold text-brand-700" : "text-slate-600"}`}><td className="py-1.5">{d.full}</td><td>{d.minutes}</td><td>{d.completed}</td></tr>)}</tbody>
                </table>
              </div>
            </section>

            {/* distraction list */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-extrabold">Distraction list</h2><span className="text-[11px] text-slate-500">A reminder list. Your browser cannot block other sites from here.</span></div>
              <div className="mt-3 flex flex-wrap gap-2">
                {store.blocked.map(b => <span key={b} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">{b}<button type="button" aria-label={`Remove ${b}`} onClick={() => setStore(prev => ({ ...prev, blocked: prev.blocked.filter(x => x !== b) }))} className="text-slate-400 hover:text-red-600">×</button></span>)}
                {store.blocked.length === 0 && <span className="text-xs text-slate-400">Nothing listed yet.</span>}
              </div>
              <form onSubmit={addSite} className="mt-3 flex gap-2"><input value={site} onChange={e => setSite(e.target.value)} placeholder="Add an app or site to avoid" maxLength={40} className="min-w-0 flex-1 rounded-xl border px-3 py-2.5 text-sm" /><button className="rounded-xl bg-brand-600 px-4 text-sm font-bold text-white hover:bg-brand-700">Add</button></form>
            </section>
          </div>

          <div className="space-y-5">
            {/* tasks */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div><h2 className="text-sm font-extrabold">Today&apos;s tasks</h2><p className="text-[11px] text-slate-500">Sorted by priority automatically</p></div>
              <ul className="mt-3 divide-y divide-slate-100">
                {todays.map(t => (
                  <li key={t.id} className="flex items-center gap-3 py-3">
                    <input type="checkbox" checked={t.done} onChange={() => toggleTask(t.id)} aria-label={`Mark ${t.title} done`} className="h-4 w-4 shrink-0 accent-blue-600" />
                    <div className="min-w-0 flex-1"><p className={`truncate text-sm font-bold ${t.done ? "text-slate-400 line-through" : ""}`}>{t.title}</p><p className="text-[11px] text-slate-500">{kindOf(t) !== "Task" ? `${kindOf(t)} · ` : ""}{t.tag}{dueOf(t) < today ? ` · ${dueText(dayDiff(dueOf(t), today))}` : ""}{t.pomos > 0 ? ` · ${t.pomos} session${t.pomos > 1 ? "s" : ""}` : ""}</p></div>
                    {!t.done && <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${PRIORITY_STYLE[priorityLabel(priorityScore(t, today))]}`}>{priorityLabel(priorityScore(t, today))}</span>}
                    {t.time && <span className="text-[11px] font-semibold text-slate-500">{fmtTime(t.time)}</span>}
                    <button type="button" onClick={() => setActiveTaskId(activeTaskId === t.id ? "" : t.id)} title="Focus on this task" className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${activeTaskId === t.id ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 text-slate-500 hover:border-brand-300"}`}>{activeTaskId === t.id ? "Focusing" : "Focus"}</button>
                    <button type="button" onClick={() => removeTask(t.id)} aria-label={`Delete ${t.title}`} className="text-slate-300 hover:text-red-600">×</button>
                  </li>
                ))}
                {todays.length === 0 && <li className="py-6 text-center text-xs text-slate-400">No tasks for today yet.</li>}
              </ul>
              <form onSubmit={addTask} className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3">
                <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Add task, assignment, exam or deadline" maxLength={80} className="w-full rounded-lg border px-3 py-2.5 text-sm" />
                <div className="flex gap-2">
                  <select value={kind} onChange={e => setKind(e.target.value as Kind)} aria-label="Type" className="min-w-0 flex-1 rounded-lg border px-2 py-2 text-xs">{KINDS.map(x => <option key={x}>{x}</option>)}</select>
                  <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} aria-label="Due date" className="rounded-lg border px-2 py-2 text-xs" />
                </div>
                <div className="flex gap-2">
                  <select value={tag} onChange={e => setTag(e.target.value)} aria-label="Task category" className="min-w-0 flex-1 rounded-lg border px-2 py-2 text-xs">{TAGS.map(x => <option key={x}>{x}</option>)}</select>
                  <input type="time" value={time} onChange={e => setTime(e.target.value)} aria-label="Task time" className="rounded-lg border px-2 py-2 text-xs" />
                  <button className="rounded-lg bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700">Add</button>
                </div>
              </form>
            </section>

            {/* pomodoro */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between"><h2 className="text-sm font-extrabold">Pomodoro timer</h2><span className="max-w-[55%] truncate text-[11px] font-semibold text-slate-500">{activeTask ? activeTask.title : "No task selected"}</span></div>
              <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1" role="tablist">
                {(Object.keys(MODE_LABEL) as Mode[]).map(m => <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => switchMode(m)} className={`rounded-lg px-2 py-2 text-[11px] font-bold transition ${mode === m ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>{MODE_LABEL[m]}</button>)}
              </div>
              <select value={activeSkillId} onChange={e => setActiveSkillId(e.target.value)} aria-label="Skill for this session" className="mt-3 w-full rounded-lg border px-2 py-2 text-xs"><option value="">No skill selected</option>{store.skills.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}</select>
              <div className="relative mx-auto mt-5 h-52 w-52">
                <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90"><circle cx="90" cy="90" r={R} fill="none" stroke="#e2e8f0" strokeWidth="10" /><circle cx="90" cy="90" r={R} fill="none" stroke={mode === "focus" ? "#059669" : "#0f766e"} strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} style={{ transition: "stroke-dashoffset .5s linear" }} /></svg>
                <div className="absolute inset-0 grid place-items-center text-center"><div><p className="text-4xl font-extrabold tabular-nums" aria-live="off">{pad(Math.floor(secondsLeft / 60))}:{pad(secondsLeft % 60)}</p><p className="mt-1 text-[11px] font-bold uppercase tracking-widest text-slate-500">{MODE_LABEL[mode]}</p></div></div>
              </div>
              <div className="mt-4 flex items-center justify-center gap-3">
                <button type="button" onClick={() => adjust(-5)} disabled={running} aria-label="Decrease minutes" className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 text-lg font-bold disabled:opacity-30">−</button>
                {running ? <button type="button" onClick={pause} className="rounded-xl bg-slate-900 px-8 py-3 text-sm font-bold text-white">Pause</button> : <button type="button" onClick={start} className="rounded-xl bg-brand-600 px-8 py-3 text-sm font-bold text-white hover:bg-brand-700">{secondsLeft < total ? "Resume" : "Start"}</button>}
                <button type="button" onClick={() => adjust(5)} disabled={running} aria-label="Increase minutes" className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 text-lg font-bold disabled:opacity-30">+</button>
              </div>
              <div className="mt-2 text-center"><button type="button" onClick={reset} className="text-[11px] font-bold text-slate-400 hover:text-slate-700">Reset</button></div>
              {message && <p role="status" className="mt-3 rounded-xl bg-brand-50 p-3 text-center text-xs font-semibold text-brand-800">{message}</p>}
              {store.focusMode && running && mode === "focus" && store.blocked.length > 0 && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-center text-xs font-semibold text-amber-800">Stay focused. Keep away from {store.blocked.join(", ")} until the timer ends.</p>}
            </section>
          </div>
        </div>}
      </div>
    </main>
  );
}
