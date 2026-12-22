import { cleanReading, cleanReminders, cleanSave, cleanTyping, cleanVaultSummary } from "./clean";
import type { ToolId } from "./config";

export const pct = (b: { total: number; furthest: number; status: string }) => (b.status === "finished" ? 100 : b.total > 0 ? Math.min(100, Math.round((b.furthest / b.total) * 100)) : 0);

export type Summary =
  | { kind: "typing"; tests: number; best: number; avg: number; acc: number; last: number; trend: number[] }
  | { kind: "reading"; books: number; finished: number; reading: number; pages: number; percent: number; week: number; streak: number; trend: number[]; marks: number }
  | { kind: "vault"; total: number; files: number; expiring: number; counts: Record<string, number> }
  | { kind: "savebox"; items: number; pinned: number }
  | { kind: "reminders"; items: number; open: number; overdue: number; today: number };

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Reduces a tool's stored data to a few numbers. Never includes titles, notes, links or file names. */
export function summarize(tool: ToolId, data: unknown, now = Date.now()): Summary | null {
  if (tool === "typing") {
    const runs = cleanTyping(data).runs; if (!runs.length) return { kind: "typing", tests: 0, best: 0, avg: 0, acc: 0, last: 0, trend: [] };
    const sum = (f: (r: (typeof runs)[number]) => number) => runs.reduce((a, r) => a + f(r), 0);
    return { kind: "typing", tests: runs.length, best: Math.max(...runs.map(r => r.wpm)), avg: Math.round(sum(r => r.wpm) / runs.length), acc: Math.round(sum(r => r.acc) / runs.length), last: runs[runs.length - 1].wpm, trend: runs.slice(-20).map(r => r.wpm) };
  }
  if (tool === "reading") {
    const d = cleanReading(data), books = d.books;
    const dayPages = new Map(d.log.map(l => [l.day, l.pages]));
    const today = new Date(); let week = 0, streak = 0; const trend: number[] = [];
    for (let i = 13; i >= 0; i--) { const k = dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)); const p = dayPages.get(k) || 0; trend.push(p); if (i < 7) week += p; }
    for (let i = 0; i < 400; i++) { const k = dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)); if ((dayPages.get(k) || 0) > 0 || d.log.some(l => l.day === k && l.mins > 0)) streak++; else if (i > 0) break; else continue; }
    const pdf = books.filter(b => b.total > 0);
    return { kind: "reading", books: books.length, finished: books.filter(b => b.status === "finished").length, reading: books.filter(b => b.status === "reading").length, pages: books.reduce((a, b) => a + b.furthest, 0), percent: pdf.length ? Math.round(pdf.reduce((a, b) => a + pct(b), 0) / pdf.length) : 0, week, streak, trend, marks: books.reduce((a, b) => a + b.marks.length, 0) };
  }
  if (tool === "vault") { const s = cleanVaultSummary(data); return { kind: "vault", total: s.total, files: s.files, expiring: s.expiring, counts: s.counts }; }
  if (tool === "savebox") { const i = cleanSave(data).items; return { kind: "savebox", items: i.length, pinned: i.filter(x => x.pinned).length }; }
  if (tool === "reminders") { const i = cleanReminders(data).items, open = i.filter(x => !x.doneAt); const d0 = new Date(now); const s = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate()).getTime(); return { kind: "reminders", items: i.length, open: open.length, overdue: open.filter(x => x.due < now).length, today: open.filter(x => x.due >= s && x.due < s + 86400_000).length }; }
  return null;
}
