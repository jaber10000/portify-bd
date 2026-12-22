// Shared types and pure helpers for the Notes feature (student page, insights, admin pages, APIs).
// Dates are stored as timestamps (ms); day buckets use the viewer's local "YYYY-MM-DD" key.

export const NOTE_COLORS = ["yellow", "pink", "blue", "green", "purple"] as const;
export type NoteColor = (typeof NOTE_COLORS)[number];

// Inline hex values on purpose: the site's Tailwind theme maps most hues to brand blue.
export const NOTE_PALETTE: Record<NoteColor, { card: string; ink: string; dot: string; label: string }> = {
  yellow: { card: "#f3e98b", ink: "#4a4310", dot: "#ece27a", label: "Yellow" },
  pink: { card: "#f0aeb0", ink: "#5a2024", dot: "#ef8f95", label: "Pink" },
  blue: { card: "#7cb9e0", ink: "#12384f", dot: "#5fa6d6", label: "Blue" },
  green: { card: "#a9dfb4", ink: "#173f23", dot: "#7ccb8e", label: "Green" },
  purple: { card: "#c9bdf2", ink: "#2c2160", dot: "#ab9be8", label: "Purple" },
};
// Softer tints used by folder cards.
export const FOLDER_PALETTE: Record<NoteColor, { bg: string; icon: string }> = {
  blue: { bg: "#dff0fd", icon: "#9a9cf7" },
  pink: { bg: "#ffd9d9", icon: "#c4764f" },
  yellow: { bg: "#fdf9e1", icon: "#e8e07c" },
  green: { bg: "#dff5e4", icon: "#5fbf7a" },
  purple: { bg: "#ece6fb", icon: "#9d8bea" },
};

export type Note = {
  id: string;
  title: string;
  body: string;
  color: NoteColor;
  folderId: string | null;
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
  archived?: boolean;
  trashedAt?: number | null;
  private?: boolean; // hidden from admins (they only see that a note exists)
  deleted?: boolean; // tombstone so a permanent delete also reaches other devices
};
export type Folder = { id: string; name: string; color: NoteColor; createdAt: number; updatedAt: number; deleted?: boolean };
export type NotesData = { notes?: Note[]; folders?: Folder[] };

export const MAX_NOTES = 3000;
export const MAX_TITLE = 120;
export const MAX_BODY = 20000;

const pad = (n: number) => String(n).padStart(2, "0");
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isDayKey = (v: unknown): v is string => typeof v === "string" && DAY_RE.test(v);
export const localKey = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const keyOfMs = (ms: number) => localKey(new Date(ms));
const utc = (k: string) => { const [y, m, d] = k.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const toKey = (ms: number) => { const d = new Date(ms); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
export const addDays = (k: string, n: number) => toKey(utc(k) + n * 86400000);
export const diffDays = (a: string, b: string) => Math.round((utc(a) - utc(b)) / 86400000);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const shortDate = (k: string) => `${MONTHS[Number(k.slice(5, 7)) - 1]} ${Number(k.slice(8, 10))}`;

export const isColor = (v: unknown): v is NoteColor => typeof v === "string" && (NOTE_COLORS as readonly string[]).includes(v);
export const wordCount = (s: string) => { const t = s.trim(); return t ? t.split(/\s+/).length : 0; };

const finite = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);

// Notes come from the browser, so everything is cleaned before it is stored or counted.
export function cleanData(raw: unknown): { notes: Note[]; folders: Folder[] } {
  const src = (raw && typeof raw === "object" ? raw : {}) as NotesData;
  const notes: Note[] = [];
  for (const n of (Array.isArray(src.notes) ? src.notes : []).slice(0, MAX_NOTES)) {
    if (!n || typeof n !== "object" || typeof n.id !== "string" || !n.id || n.id.length > 80) continue;
    const updatedAt = finite(n.updatedAt);
    if (!updatedAt) continue;
    if (n.deleted) { notes.push({ id: n.id, title: "", body: "", color: "yellow", folderId: null, createdAt: finite(n.createdAt) || updatedAt, updatedAt, deleted: true }); continue; }
    notes.push({
      id: n.id,
      title: String(n.title ?? "").slice(0, MAX_TITLE),
      body: String(n.body ?? "").slice(0, MAX_BODY),
      color: isColor(n.color) ? n.color : "yellow",
      folderId: typeof n.folderId === "string" && n.folderId ? n.folderId.slice(0, 80) : null,
      createdAt: finite(n.createdAt) || updatedAt,
      updatedAt,
      pinned: !!n.pinned,
      archived: !!n.archived,
      trashedAt: finite(n.trashedAt) || null,
      private: !!n.private,
    });
  }
  const folders: Folder[] = [];
  for (const f of (Array.isArray(src.folders) ? src.folders : []).slice(0, 300)) {
    if (!f || typeof f !== "object" || typeof f.id !== "string" || !f.id || f.id.length > 80) continue;
    const updatedAt = finite(f.updatedAt);
    if (!updatedAt) continue;
    folders.push({ id: f.id, name: String(f.name ?? "").slice(0, 60) || "Untitled folder", color: isColor(f.color) ? f.color : "blue", createdAt: finite(f.createdAt) || updatedAt, updatedAt, deleted: !!f.deleted });
  }
  return { notes, folders };
}

// Per-item "newest wins" merge so two devices never overwrite each other's different notes.
export function mergeData(a: NotesData | null | undefined, b: NotesData | null | undefined): { notes: Note[]; folders: Folder[] } {
  const A = cleanData(a), B = cleanData(b);
  const pick = <T extends { id: string; updatedAt: number }>(x: T[], y: T[]) => {
    const map = new Map<string, T>();
    for (const item of [...x, ...y]) { const cur = map.get(item.id); if (!cur || item.updatedAt > cur.updatedAt) map.set(item.id, item); }
    return Array.from(map.values());
  };
  return { notes: pick(A.notes, B.notes), folders: pick(A.folders, B.folders) };
}

// What the admin may see: private notes are reduced to a placeholder on the server.
export function redactForAdmin(data: NotesData | null | undefined): { notes: Note[]; folders: Folder[] } {
  const c = cleanData(data);
  return {
    folders: c.folders.filter(f => !f.deleted),
    notes: c.notes.filter(n => !n.deleted).map(n => (n.private ? { ...n, title: "Private note", body: "", folderId: null } : n)),
  };
}

export const liveNotes = (d: NotesData | null | undefined) => cleanData(d).notes.filter(n => !n.deleted && !n.trashedAt);

export type NoteSummary = {
  total: number; archived: number; trashed: number; folders: number; privateCount: number;
  words: number; today: number; week: number; month: number; streak: number; lastActive: string; lastActiveMs: number;
};

export function summarize(data: NotesData | null | undefined, today: string): NoteSummary {
  const c = cleanData(data);
  const all = c.notes.filter(n => !n.deleted);
  const live = all.filter(n => !n.trashedAt);
  const created = (n: Note) => keyOfMs(n.createdAt);
  const touched = (n: Note) => keyOfMs(n.updatedAt);
  const days = new Set<string>();
  for (const n of live) { days.add(created(n)); days.add(touched(n)); }
  let streak = 0, k = days.has(today) ? today : addDays(today, -1);
  while (days.has(k) && streak < 3650) { streak++; k = addDays(k, -1); }
  const from7 = addDays(today, -6), from30 = addDays(today, -29);
  const last = live.reduce((m, n) => Math.max(m, n.updatedAt), 0);
  return {
    total: live.length,
    archived: live.filter(n => n.archived).length,
    trashed: all.filter(n => n.trashedAt).length,
    folders: c.folders.filter(f => !f.deleted).length,
    privateCount: live.filter(n => n.private).length,
    words: live.reduce((s, n) => s + wordCount(n.body), 0),
    today: live.filter(n => created(n) === today).length,
    week: live.filter(n => created(n) >= from7).length,
    month: live.filter(n => created(n) >= from30).length,
    streak,
    lastActive: last ? keyOfMs(last) : "",
    lastActiveMs: last,
  };
}

export type NoteInsights = ReturnType<typeof computeInsights>;

export function computeInsights(data: NotesData | null | undefined, today: string) {
  const c = cleanData(data);
  const live = c.notes.filter(n => !n.deleted && !n.trashedAt);
  const folderName = new Map(c.folders.filter(f => !f.deleted).map(f => [f.id, f.name]));
  const s = summarize(data, today);

  // notes created per day for the last 14 days
  const perDay = Array.from({ length: 14 }, (_, i) => {
    const key = addDays(today, i - 13);
    return { key, label: shortDate(key), count: live.filter(n => keyOfMs(n.createdAt) === key).length };
  });
  // edits (any note touched) per day, shows "studying with notes" activity
  const edits = Array.from({ length: 14 }, (_, i) => {
    const key = addDays(today, i - 13);
    return live.filter(n => keyOfMs(n.updatedAt) === key).length;
  });

  const byColor = NOTE_COLORS.map(color => ({ color, count: live.filter(n => n.color === color).length })).filter(x => x.count > 0);
  const folderCounts = new Map<string, number>();
  for (const n of live) { const name = n.folderId && folderName.has(n.folderId) ? folderName.get(n.folderId)! : "No folder"; folderCounts.set(name, (folderCounts.get(name) || 0) + 1); }
  const byFolder = Array.from(folderCounts, ([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 8);

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(today, i - 6);
    const active = live.some(n => keyOfMs(n.createdAt) === key || keyOfMs(n.updatedAt) === key);
    return { key, active, isToday: key === today, label: ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"][new Date(utc(key)).getUTCDay()] };
  });
  const activeDays = new Set<string>();
  for (const n of live) { activeDays.add(keyOfMs(n.createdAt)); activeDays.add(keyOfMs(n.updatedAt)); }

  return {
    ...s,
    avgWords: live.length ? Math.round(s.words / live.length) : 0,
    activeDays: activeDays.size,
    perDay, edits, byColor, byFolder, weekDays,
    longest: live.slice().sort((a, b) => wordCount(b.body) - wordCount(a.body))[0] || null,
  };
}

export function plainPreview(body: string, max = 180) {
  const t = body.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max).trimEnd()}…` : t;
}
