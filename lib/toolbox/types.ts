export type SaveKind = "text" | "link" | "code" | "temp";
export type SaveItem = { id: string; kind: SaveKind; title: string; body: string; lang: string; tags: string[]; pinned: boolean; private: boolean; createdAt: number; updatedAt: number; expiresAt: number | null };
export type SaveData = { items: SaveItem[] };

export type RemCategory = "deadline" | "payment" | "class" | "assignment" | "interview" | "other";
export type RemRepeat = "none" | "daily" | "weekly" | "monthly";
export type RemPriority = "low" | "normal" | "high";
export type Reminder = { id: string; title: string; category: RemCategory; due: number; allDay: boolean; notes: string; amount: string; priority: RemPriority; repeat: RemRepeat; alertBefore: number; doneAt: number | null; createdAt: number; updatedAt: number };
export type RemData = { items: Reminder[] };

export const SAVE_KINDS: SaveKind[] = ["text", "link", "code", "temp"];
export const REM_CATEGORIES: RemCategory[] = ["deadline", "payment", "class", "assignment", "interview", "other"];

/* ---------- Typing speed test ---------- */
export type TypingRun = { id: string; at: number; wpm: number; raw: number; acc: number; mistakes: number; chars: number; secs: number; mode: string };
export type TypingData = { runs: TypingRun[] };

/* ---------- Personal Digital Vault (details stay on the device; only counts are synced) ---------- */
export type VaultCategory = "document" | "certificate" | "id" | "link" | "record";
export const VAULT_CATEGORIES: VaultCategory[] = ["document", "certificate", "id", "link", "record"];
export type VaultItem = { id: string; category: VaultCategory; title: string; details: string; url: string; tags: string[]; expires: number | null; fileName: string; fileSize: number; fileType: string; pinned: boolean; createdAt: number; updatedAt: number };
export type VaultData = { items: VaultItem[] };
export type VaultSummary = { total: number; files: number; expiring: number; counts: Record<VaultCategory, number> };

/* ---------- Reading tracker ---------- */
export type ReadKind = "pdf" | "article" | "course" | "other";
export type ReadStatus = "want" | "reading" | "finished";
export type ReadMark = { id: string; page: number; kind: "important" | "highlight"; text: string; at: number };
export type Book = {
  id: string; kind: ReadKind; title: string; author: string; url: string; total: number; page: number; furthest: number; status: ReadStatus; rating: number; notes: string;
  marks: ReadMark[]; hasFile: boolean; fileName: string; startedAt: number | null; finishedAt: number | null; lastReadAt: number | null; createdAt: number; updatedAt: number;
};
export type ReadLog = { day: string; pages: number; mins: number };
export type ReadingData = { books: Book[]; log: ReadLog[] };
