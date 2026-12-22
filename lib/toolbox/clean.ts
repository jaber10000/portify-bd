import type { RemData, RemCategory, RemPriority, RemRepeat, Reminder, SaveData, SaveItem, SaveKind } from "./types";
import { REM_CATEGORIES, SAVE_KINDS } from "./types";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const id = (v: unknown) => str(v, 64).replace(/[^\w-]/g, "") || Math.random().toString(36).slice(2, 12);

/** Drops unknown fields, caps lengths and counts. Used by the server before storing and by the client when loading. */
export function cleanSave(input: unknown): SaveData {
  const raw = (input && typeof input === "object" ? (input as { items?: unknown }).items : []) as unknown;
  const list = Array.isArray(raw) ? raw.slice(0, 500) : [];
  const items: SaveItem[] = list.filter(x => x && typeof x === "object").map(x => {
    const r = x as Record<string, unknown>;
    const kind = SAVE_KINDS.includes(r.kind as SaveKind) ? (r.kind as SaveKind) : "text";
    const now = Date.now();
    return {
      id: id(r.id), kind, title: str(r.title, 140), body: str(r.body, 40_000), lang: str(r.lang, 24),
      tags: (Array.isArray(r.tags) ? r.tags : []).map(t => str(t, 30).trim()).filter(Boolean).slice(0, 12),
      pinned: r.pinned === true, private: r.private === true, createdAt: num(r.createdAt, now), updatedAt: num(r.updatedAt, now),
      expiresAt: typeof r.expiresAt === "number" && Number.isFinite(r.expiresAt) ? r.expiresAt : null,
    };
  });
  return { items };
}

export function cleanReminders(input: unknown): RemData {
  const raw = (input && typeof input === "object" ? (input as { items?: unknown }).items : []) as unknown;
  const list = Array.isArray(raw) ? raw.slice(0, 1000) : [];
  const priorities: RemPriority[] = ["low", "normal", "high"], repeats: RemRepeat[] = ["none", "daily", "weekly", "monthly"];
  const items: Reminder[] = list.filter(x => x && typeof x === "object").map(x => {
    const r = x as Record<string, unknown>;
    const now = Date.now();
    return {
      id: id(r.id), title: str(r.title, 160), category: REM_CATEGORIES.includes(r.category as RemCategory) ? (r.category as RemCategory) : "other",
      due: num(r.due, now), allDay: r.allDay === true, notes: str(r.notes, 2000), amount: str(r.amount, 40),
      priority: priorities.includes(r.priority as RemPriority) ? (r.priority as RemPriority) : "normal",
      repeat: repeats.includes(r.repeat as RemRepeat) ? (r.repeat as RemRepeat) : "none",
      alertBefore: Math.max(0, Math.min(10080, num(r.alertBefore, 0))),
      doneAt: typeof r.doneAt === "number" && Number.isFinite(r.doneAt) ? r.doneAt : null, createdAt: num(r.createdAt, now), updatedAt: num(r.updatedAt, now),
    };
  });
  return { items };
}

import type { Book, ReadKind, ReadLog, ReadMark, ReadStatus, ReadingData, TypingData, TypingRun, VaultCategory, VaultData, VaultItem, VaultSummary } from "./types";
import { VAULT_CATEGORIES } from "./types";

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const ts = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function cleanTyping(input: unknown): TypingData {
  const raw = (input && typeof input === "object" ? (input as { runs?: unknown }).runs : []) as unknown;
  const runs: TypingRun[] = (Array.isArray(raw) ? raw : []).filter(x => x && typeof x === "object").slice(-300).map(x => {
    const r = x as Record<string, unknown>;
    return { id: id(r.id), at: num(r.at, Date.now()), wpm: clamp(num(r.wpm), 0, 400), raw: clamp(num(r.raw), 0, 500), acc: clamp(num(r.acc), 0, 100), mistakes: clamp(num(r.mistakes), 0, 5000), chars: clamp(num(r.chars), 0, 50000), secs: clamp(num(r.secs), 0, 3600), mode: str(r.mode, 24) };
  });
  return { runs };
}

export function cleanVault(input: unknown): VaultData {
  const raw = (input && typeof input === "object" ? (input as { items?: unknown }).items : []) as unknown;
  const items: VaultItem[] = (Array.isArray(raw) ? raw : []).filter(x => x && typeof x === "object").slice(0, 1000).map(x => {
    const r = x as Record<string, unknown>; const now = Date.now();
    return {
      id: id(r.id), category: VAULT_CATEGORIES.includes(r.category as VaultCategory) ? (r.category as VaultCategory) : "record", title: str(r.title, 160), details: str(r.details, 8000), url: str(r.url, 2000),
      tags: (Array.isArray(r.tags) ? r.tags : []).map(t => str(t, 30).trim()).filter(Boolean).slice(0, 10), expires: ts(r.expires), fileName: str(r.fileName, 200), fileSize: clamp(num(r.fileSize), 0, 1e9), fileType: str(r.fileType, 80),
      pinned: r.pinned === true, createdAt: num(r.createdAt, now), updatedAt: num(r.updatedAt, now),
    };
  });
  return { items };
}
export function vaultSummary(items: VaultItem[], now = Date.now()): VaultSummary {
  const counts = { document: 0, certificate: 0, id: 0, link: 0, record: 0 } as Record<VaultCategory, number>;
  for (const i of items) counts[i.category]++;
  return { total: items.length, files: items.filter(i => i.fileName).length, expiring: items.filter(i => i.expires !== null && i.expires < now + 30 * 86400_000).length, counts };
}
/** What the server keeps for the vault: counts only. Titles, notes, links and files never leave the device. */
export function cleanVaultSummary(input: unknown): VaultSummary {
  const r = (input && typeof input === "object" ? input : {}) as Record<string, unknown>, c = (r.counts && typeof r.counts === "object" ? r.counts : {}) as Record<string, unknown>;
  const counts = {} as Record<VaultCategory, number>; for (const k of VAULT_CATEGORIES) counts[k] = clamp(num(c[k]), 0, 100000);
  return { total: clamp(num(r.total), 0, 100000), files: clamp(num(r.files), 0, 100000), expiring: clamp(num(r.expiring), 0, 100000), counts };
}

export function cleanReading(input: unknown): ReadingData {
  const r0 = (input && typeof input === "object" ? input : {}) as { books?: unknown; log?: unknown };
  const kinds: ReadKind[] = ["pdf", "article", "course", "other"], statuses: ReadStatus[] = ["want", "reading", "finished"];
  const books: Book[] = (Array.isArray(r0.books) ? r0.books : []).filter(x => x && typeof x === "object").slice(0, 300).map(x => {
    const r = x as Record<string, unknown>; const now = Date.now();
    const total = clamp(Math.floor(num(r.total)), 0, 100000);
    const marks: ReadMark[] = (Array.isArray(r.marks) ? r.marks : []).filter(m => m && typeof m === "object").slice(0, 400).map(m => { const k = m as Record<string, unknown>; return { id: id(k.id), page: clamp(Math.floor(num(k.page, 1)), 1, 100000), kind: k.kind === "highlight" ? "highlight" : "important", text: str(k.text, 2000), at: num(k.at, now) }; });
    return {
      id: id(r.id), kind: kinds.includes(r.kind as ReadKind) ? (r.kind as ReadKind) : "pdf", title: str(r.title, 200), author: str(r.author, 120), url: str(r.url, 2000), total,
      page: clamp(Math.floor(num(r.page, 1)), 1, Math.max(1, total || 100000)), furthest: clamp(Math.floor(num(r.furthest)), 0, total || 100000), status: statuses.includes(r.status as ReadStatus) ? (r.status as ReadStatus) : "reading",
      rating: clamp(Math.round(num(r.rating)), 0, 5), notes: str(r.notes, 20000), marks, hasFile: r.hasFile === true, fileName: str(r.fileName, 200),
      startedAt: ts(r.startedAt), finishedAt: ts(r.finishedAt), lastReadAt: ts(r.lastReadAt), createdAt: num(r.createdAt, now), updatedAt: num(r.updatedAt, now),
    };
  });
  const log: ReadLog[] = (Array.isArray(r0.log) ? r0.log : []).filter(x => x && typeof x === "object").slice(-400).map(x => { const k = x as Record<string, unknown>; return { day: /^\d{4}-\d{2}-\d{2}$/.test(String(k.day)) ? String(k.day) : "", pages: clamp(Math.floor(num(k.pages)), 0, 100000), mins: clamp(Math.floor(num(k.mins)), 0, 1440) }; }).filter(l => l.day);
  return { books, log };
}
