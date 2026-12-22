import type { RemCategory, RemRepeat, Reminder } from "./types";

export const CAT_LABEL: Record<RemCategory, string> = { deadline: "Deadline", payment: "Payment", class: "Class", assignment: "Assignment", interview: "Interview", other: "Other" };
export const CAT_COLOR: Record<RemCategory, string> = { deadline: "#ef4444", payment: "#10b981", class: "#3b82f6", assignment: "#f59e0b", interview: "#8b5cf6", other: "#64748b" };
export const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const endMs = (r: Reminder) => (r.allDay ? startOfDay(r.due) + 86_400_000 : r.due);

export function nextDue(r: Reminder, from = Date.now()): number {
  let t = r.due; const step = (x: number) => {
    const d = new Date(x);
    if (r.repeat === "daily") d.setDate(d.getDate() + 1);
    else if (r.repeat === "weekly") d.setDate(d.getDate() + 7);
    else if (r.repeat === "monthly") { const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
    return d.getTime();
  };
  if (r.repeat === "none") return t;
  do { t = step(t); } while (t < from && t < r.due + 1000 * 86_400_000);
  return t;
}

export type Bucket = "overdue" | "today" | "tomorrow" | "week" | "later" | "done";
export const BUCKETS: { id: Bucket; label: string }[] = [{ id: "overdue", label: "Overdue" }, { id: "today", label: "Today" }, { id: "tomorrow", label: "Tomorrow" }, { id: "week", label: "Next 7 days" }, { id: "later", label: "Later" }, { id: "done", label: "Done" }];
export function bucketOf(r: Reminder, now = Date.now()): Bucket {
  if (r.doneAt) return "done";
  if (endMs(r) < now) return "overdue";
  const today = startOfDay(now), day = startOfDay(r.due);
  if (day <= today) return "today";
  if (day === today + 86_400_000 || (day - today) / 86_400_000 < 2) return "tomorrow";
  if (day - today < 8 * 86_400_000) return "week";
  return "later";
}

export function fmtDue(r: Reminder, now = Date.now()): string {
  const d = new Date(r.due), today = startOfDay(now), diff = Math.round((startOfDay(r.due) - today) / 86_400_000);
  const day = diff === 0 ? "Today" : diff === 1 ? "Tomorrow" : diff === -1 ? "Yesterday" : d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: Math.abs(diff) > 300 ? "numeric" : undefined });
  return r.allDay ? day : `${day}, ${d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
}
export function until(r: Reminder, now = Date.now()): string {
  const ms = endMs(r) - now, a = Math.abs(ms), m = Math.round(a / 60000);
  const s = m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`;
  return ms < 0 ? `${s} overdue` : `in ${s}`;
}

/** Light natural-language parse: "Pay rent tomorrow 6pm", "Quiz in 3 days", "Viva next monday 10:30". */
export function parseQuick(input: string, now = Date.now()): { title: string; due: number; allDay: boolean; category: RemCategory; repeat: RemRepeat } {
  let s = input.trim(), base = new Date(now), hasTime = false, repeat: RemRepeat = "none";
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => void) => { const m = s.match(re); if (m) { fn(m); s = s.replace(re, " "); } };
  take(/\bevery\s+(day|week|month)\b/i, m => { repeat = m[1].toLowerCase() === "day" ? "daily" : m[1].toLowerCase() === "week" ? "weekly" : "monthly"; });
  take(/\bday after tomorrow\b/i, () => base.setDate(base.getDate() + 2));
  take(/\byesterday\b/i, () => base.setDate(base.getDate() - 1));
  take(/\btomorrow\b/i, () => base.setDate(base.getDate() + 1));
  take(/\btoday\b/i, () => { /* now */ });
  take(/\bin\s+(\d{1,3})\s*(day|days|week|weeks|hour|hours)\b/i, m => { const n = +m[1], u = m[2].toLowerCase(); if (u.startsWith("hour")) { base = new Date(now + n * 3_600_000); hasTime = true; } else base.setDate(base.getDate() + n * (u.startsWith("week") ? 7 : 1)); });
  take(/\b(?:next\s+|on\s+)?(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/i, m => { const want = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(m[1].toLowerCase()); let add = (want - base.getDay() + 7) % 7; if (add === 0) add = 7; base.setDate(base.getDate() + add); });
  take(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i, m => { let h = +m[1] % 12; if (m[3].toLowerCase() === "pm") h += 12; base.setHours(h, +(m[2] || 0), 0, 0); hasTime = true; });
  if (!hasTime) take(/\b(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/, m => { base.setHours(+m[1], +m[2], 0, 0); hasTime = true; });
  let title = s.replace(/\s{2,}/g, " ").replace(/\b(on|at|by|due)\s*$/i, "").trim() || input.trim();
  title = title[0].toUpperCase() + title.slice(1);
  const lower = input.toLowerCase();
  const category: RemCategory = /\b(pay|bill|rent|fee|invoice|subscription|emi|tuition)\b/.test(lower) ? "payment" : /\b(interview|viva|screening)\b/.test(lower) ? "interview" : /\b(assignment|homework|lab report|project submission)\b/.test(lower) ? "assignment" : /\b(class|lecture|lab|tutorial|seminar)\b/.test(lower) ? "class" : /\b(deadline|submit|due|apply|application)\b/.test(lower) ? "deadline" : "other";
  if (!hasTime) { base.setHours(0, 0, 0, 0); } else base.setSeconds(0, 0);
  return { title, due: base.getTime(), allDay: !hasTime, category, repeat };
}

const icsEsc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const stamp = (t: number) => new Date(t).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const day = (t: number) => { const d = new Date(t); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`; };
export function toIcs(list: Reminder[]): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Portify BD//Reminder Center//EN", "CALSCALE:GREGORIAN"];
  for (const r of list) {
    lines.push("BEGIN:VEVENT", `UID:${r.id}@portify-bd`, `DTSTAMP:${stamp(Date.now())}`);
    if (r.allDay) lines.push(`DTSTART;VALUE=DATE:${day(r.due)}`, `DTEND;VALUE=DATE:${day(r.due + 86_400_000 + 3_600_000)}`);
    else lines.push(`DTSTART:${stamp(r.due)}`, `DTEND:${stamp(r.due + 30 * 60_000)}`);
    lines.push(`SUMMARY:${icsEsc(`${CAT_LABEL[r.category]}: ${r.title}`)}`);
    const desc = [r.amount && `Amount: ${r.amount}`, r.notes].filter(Boolean).join("\n"); if (desc) lines.push(`DESCRIPTION:${icsEsc(desc)}`);
    if (r.repeat !== "none") lines.push(`RRULE:FREQ=${r.repeat.toUpperCase().replace("DAILY", "DAILY").replace("WEEKLY", "WEEKLY").replace("MONTHLY", "MONTHLY")}`);
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEsc(r.title)}`, `TRIGGER:-PT${Math.max(r.alertBefore, 0)}M`, "END:VALARM", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
