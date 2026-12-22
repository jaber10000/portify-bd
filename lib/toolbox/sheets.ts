/* eslint-disable @typescript-eslint/no-explicit-any */
/** Spreadsheet helpers for the Excel Toolkit. Everything here runs in the browser on plain arrays. */
export type Cell = string | number | boolean | Date | null;
export type Row = Cell[];
export type Sheet = { id: string; name: string; rows: Row[]; file?: string };

let seq = 0;
export const sid = () => `s${Date.now().toString(36)}${++seq}`;

/* ---------- ExcelJS loader ---------- */
let exPromise: Promise<any> | null = null;
export function loadExcelJs(): Promise<any> {
  if ((window as any).ExcelJS) return Promise.resolve((window as any).ExcelJS);
  exPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "/vendor/exceljs.min.js"; s.async = true;
    s.onload = () => resolve((window as any).ExcelJS);
    s.onerror = () => { exPromise = null; reject(new Error("Could not load the Excel engine. Check that public/vendor/exceljs.min.js was copied.")); };
    document.head.appendChild(s);
  });
  return exPromise;
}

/* ---------- names ---------- */
export const cleanSheetName = (n: string) => (n.replace(/[\\/?*[\]:]/g, " ").replace(/^'+|'+$/g, "").trim().slice(0, 31)) || "Sheet";
export function uniqueName(name: string, taken: string[]) {
  const set = new Set(taken.map(t => t.toLowerCase()));
  const base = cleanSheetName(name);
  if (!set.has(base.toLowerCase())) return base;
  for (let i = 2; i < 1000; i++) { const suffix = ` (${i})`; const c = base.slice(0, 31 - suffix.length) + suffix; if (!set.has(c.toLowerCase())) return c; }
  return base;
}
export const fileBase = (n: string) => n.replace(/\.[^.]+$/, "") || "file";
export const safeFile = (n: string) => n.replace(/[^\p{L}\p{N} ._-]+/gu, "_").trim().slice(0, 80) || "file";

export function colLabel(i: number) { let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
export const width = (rows: Row[]) => rows.reduce((m, r) => Math.max(m, r.length), 0);
export const isBlank = (c: Cell | undefined) => c === null || c === undefined || (typeof c === "string" && c.trim() === "");
export function show(c: Cell | undefined): string {
  if (c === null || c === undefined) return "";
  if (c instanceof Date) return Number.isNaN(c.getTime()) ? "" : (c.getUTCHours() + c.getUTCMinutes() + c.getUTCSeconds() === 0 ? c.toISOString().slice(0, 10) : c.toISOString().slice(0, 19).replace("T", " "));
  return String(c);
}

/** Make every row the same length and drop fully empty trailing rows. */
export function tidy(rows: Row[]): Row[] {
  let end = rows.length;
  while (end > 0 && rows[end - 1].every(isBlank)) end--;
  const w = width(rows.slice(0, end));
  return rows.slice(0, end).map(r => { const o = r.slice(0, w); while (o.length < w) o.push(null); return o; });
}

/* ---------- CSV ---------- */
export function detectDelimiter(text: string): string {
  const lines = text.split(/\r?\n/).slice(0, 10).filter(l => l.trim());
  let best = ",", score = -1;
  for (const d of [",", ";", "\t", "|"]) {
    const counts = lines.map(l => { let n = 0, q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === d && !q) n++; } return n; });
    if (!counts.length || counts[0] === 0) continue;
    const consistent = counts.filter(c => c === counts[0]).length;
    const s = consistent * 100 + counts[0];
    if (s > score) { score = s; best = d; }
  }
  return best;
}

export function parseCsv(text: string, delimiter: string): string[][] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows: string[][] = []; let row: string[] = [], cur = "", q = false, i = 0;
  const n = text.length;
  while (i < n) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i += 2; continue; } q = false; i++; continue; }
      cur += ch; i++; continue;
    }
    if (ch === '"' && cur === "") { q = true; i++; continue; }
    if (ch === delimiter) { row.push(cur); cur = ""; i++; continue; }
    if (ch === "\r" || ch === "\n") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); cur = ""; rows.push(row); row = []; i++; continue; }
    cur += ch; i++;
  }
  if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

/** Turn "12", "3.5", "-4" into numbers; keep "007" and long ids as text so nothing gets damaged. */
export function typeCell(v: string): Cell {
  const t = v.trim();
  if (t === "") return null;
  if (/^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(t)) return Number(t);
  return v;
}

export function decodeText(buf: ArrayBuffer): string {
  const u = new Uint8Array(buf);
  if (u[0] === 0xff && u[1] === 0xfe) return new TextDecoder("utf-16le").decode(u);
  if (u[0] === 0xfe && u[1] === 0xff) return new TextDecoder("utf-16be").decode(u);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(u); } catch { return new TextDecoder("windows-1252").decode(u); }
}

const csvCell = (c: Cell, d: string) => {
  let s = show(c);
  if (/^[=+\-@]/.test(s) && typeof c === "string") s = "'" + s; // keep spreadsheet apps from running pasted formulas
  return s.includes('"') || s.includes(d) || /[\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCsv = (rows: Row[], d = ",") => "\ufeff" + rows.map(r => r.map(c => csvCell(c, d)).join(d)).join("\r\n");

/* ---------- read and write workbooks ---------- */
function plain(v: any): Cell {
  if (v === null || v === undefined) return null;
  if (v instanceof Date || typeof v === "number" || typeof v === "boolean") return v;
  if (typeof v === "string") return v;
  if (typeof v === "object") {
    if ("result" in v) return plain(v.result);
    if ("richText" in v) return v.richText.map((t: any) => t.text).join("");
    if ("text" in v) return plain(v.text);
    if ("error" in v) return String(v.error);
    if ("formula" in v || "sharedFormula" in v) return null;
  }
  return String(v);
}

export async function readWorkbook(file: File): Promise<Sheet[]> {
  const buf = await file.arrayBuffer();
  if (/\.(csv|tsv|txt)$/i.test(file.name) || file.type === "text/csv") {
    const text = decodeText(buf);
    const rows = parseCsv(text, /\.tsv$/i.test(file.name) ? "\t" : detectDelimiter(text)).map(r => r.map(typeCell));
    return [{ id: sid(), name: cleanSheetName(fileBase(file.name)), rows: tidy(rows) }];
  }
  if (/\.xls$/i.test(file.name)) throw new Error(`${file.name} is an old .xls file. Open it in Excel, choose Save As, pick .xlsx, then add it again.`);
  const EJ = await loadExcelJs();
  const wb = new EJ.Workbook();
  try { await wb.xlsx.load(buf); } catch { throw new Error(`${file.name} could not be read. It may be damaged, password protected, or not an .xlsx file.`); }
  const out: Sheet[] = [];
  wb.eachSheet((ws: any) => {
    const rows: Row[] = [];
    ws.eachRow({ includeEmpty: true }, (row: any, n: number) => {
      const vals: Row = [];
      const count = Math.max(ws.columnCount || 0, row.cellCount || 0);
      for (let c = 1; c <= count; c++) vals.push(plain(row.getCell(c).value));
      rows[n - 1] = vals;
    });
    for (let i = 0; i < rows.length; i++) rows[i] ??= [];
    out.push({ id: sid(), name: cleanSheetName(ws.name), rows: tidy(rows) });
  });
  if (!out.length) throw new Error(`${file.name} has no sheets.`);
  return out;
}

export async function writeXlsx(sheets: { name: string; rows: Row[] }[], boldHeader = true): Promise<Blob> {
  const EJ = await loadExcelJs();
  const wb = new EJ.Workbook();
  wb.creator = "Portify";
  const taken: string[] = [];
  for (const s of sheets) {
    const name = uniqueName(s.name, taken); taken.push(name);
    const ws = wb.addWorksheet(name);
    s.rows.forEach(r => ws.addRow(r.map(c => (c === undefined ? null : c))));
    const w = width(s.rows);
    for (let c = 0; c < w; c++) {
      let max = 6;
      for (let r = 0; r < Math.min(s.rows.length, 300); r++) max = Math.max(max, Math.min(60, show(s.rows[r][c]).length + 2));
      ws.getColumn(c + 1).width = max;
    }
    if (boldHeader && s.rows.length) { ws.getRow(1).font = { bold: true }; ws.views = [{ state: "frozen", ySplit: 1 }]; }
  }
  if (!sheets.length) wb.addWorksheet("Sheet1");
  const data: ArrayBuffer = await wb.xlsx.writeBuffer();
  return new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/* ---------- operations ---------- */
const norm = (c: Cell, o: { trim: boolean; ignoreCase: boolean }) => {
  let s = c instanceof Date ? c.toISOString() : c === null || c === undefined ? "" : String(c);
  if (o.trim) s = s.trim().replace(/\s+/g, " ");
  if (o.ignoreCase) s = s.toLowerCase();
  return s;
};

export function dedupe(rows: Row[], o: { header: boolean; columns: number[] | null; trim: boolean; ignoreCase: boolean; keep: "first" | "last" }) {
  const head = o.header ? rows.slice(0, 1) : [], body = o.header ? rows.slice(1) : rows;
  const cols = o.columns && o.columns.length ? o.columns : null;
  const key = (r: Row) => (cols ?? r.map((_, i) => i)).map(i => norm(r[i], o)).join("\u0001");
  const seen = new Map<string, number>();
  body.forEach((r, i) => { const k = key(r); if (!seen.has(k) || o.keep === "last") seen.set(k, i); });
  const kept: Row[] = [], removed: Row[] = [];
  body.forEach((r, i) => (seen.get(key(r)) === i ? kept : removed).push(r));
  return { kept: [...head, ...kept], removed, removedCount: removed.length };
}

export type SortKey = { col: number; dir: "asc" | "desc" };
export function compareCells(a: Cell, b: Cell): number {
  const ba = isBlank(a), bb = isBlank(b);
  if (ba || bb) return ba === bb ? 0 : ba ? 1 : -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === "number") return -1;
  if (typeof b === "number") return 1;
  return show(a).localeCompare(show(b), undefined, { numeric: true, sensitivity: "base" });
}
export function sortRows(rows: Row[], header: boolean, keys: SortKey[]): Row[] {
  const head = header ? rows.slice(0, 1) : [], body = (header ? rows.slice(1) : rows).map((r, i) => ({ r, i }));
  body.sort((x, y) => {
    for (const k of keys) {
      const a = x.r[k.col] ?? null, b = y.r[k.col] ?? null;
      const blank = isBlank(a) || isBlank(b);
      const c = compareCells(a, b);
      if (c) return blank ? c : k.dir === "asc" ? c : -c; // blanks stay last either way
    }
    return x.i - y.i;
  });
  return [...head, ...body.map(b => b.r)];
}

export type Op = "contains" | "notcontains" | "equals" | "notequals" | "starts" | "gt" | "gte" | "lt" | "lte" | "empty" | "filled";
export const OPS: { id: Op; label: string; needsValue: boolean }[] = [
  { id: "contains", label: "contains", needsValue: true }, { id: "notcontains", label: "does not contain", needsValue: true },
  { id: "equals", label: "is equal to", needsValue: true }, { id: "notequals", label: "is not equal to", needsValue: true },
  { id: "starts", label: "starts with", needsValue: true },
  { id: "gt", label: "is greater than", needsValue: true }, { id: "gte", label: "is at least", needsValue: true },
  { id: "lt", label: "is less than", needsValue: true }, { id: "lte", label: "is at most", needsValue: true },
  { id: "empty", label: "is empty", needsValue: false }, { id: "filled", label: "is not empty", needsValue: false },
];
export type Rule = { col: number; op: Op; value: string };
export function matchRule(c: Cell, r: Rule): boolean {
  const s = show(c).trim().toLowerCase(), v = r.value.trim().toLowerCase();
  switch (r.op) {
    case "empty": return s === "";
    case "filled": return s !== "";
    case "contains": return s.includes(v);
    case "notcontains": return !s.includes(v);
    case "starts": return s.startsWith(v);
    case "equals": return s === v || (s !== "" && v !== "" && Number(s) === Number(v));
    case "notequals": return !(s === v || (s !== "" && v !== "" && Number(s) === Number(v)));
    default: {
      const a = typeof c === "number" ? c : c instanceof Date ? c.getTime() : Number(s);
      const b = Number(v);
      if (s === "" || v === "" || Number.isNaN(a) || Number.isNaN(b)) {
        const da = c instanceof Date ? c.getTime() : Date.parse(s), db = Date.parse(v);
        if (Number.isNaN(da) || Number.isNaN(db)) return false;
        return r.op === "gt" ? da > db : r.op === "gte" ? da >= db : r.op === "lt" ? da < db : da <= db;
      }
      return r.op === "gt" ? a > b : r.op === "gte" ? a >= b : r.op === "lt" ? a < b : a <= b;
    }
  }
}
export function filterRows(rows: Row[], header: boolean, rules: Rule[], mode: "all" | "any"): Row[] {
  const live = rules.filter(r => r.col >= 0);
  if (!live.length) return rows;
  const head = header ? rows.slice(0, 1) : [], body = header ? rows.slice(1) : rows;
  const test = (row: Row) => (mode === "all" ? live.every(r => matchRule(row[r.col] ?? null, r)) : live.some(r => matchRule(row[r.col] ?? null, r)));
  return [...head, ...body.filter(test)];
}

export function splitEvery(rows: Row[], header: boolean, n: number): Row[][] {
  const head = header ? rows.slice(0, 1) : [], body = header ? rows.slice(1) : rows, out: Row[][] = [];
  for (let i = 0; i < body.length; i += n) out.push([...head, ...body.slice(i, i + n)]);
  return out;
}
export function splitByColumn(rows: Row[], header: boolean, col: number): { key: string; rows: Row[] }[] {
  const head = header ? rows.slice(0, 1) : [], body = header ? rows.slice(1) : rows, map = new Map<string, Row[]>();
  for (const r of body) { const k = show(r[col]).trim() || "(blank)"; (map.get(k) ?? map.set(k, []).get(k)!).push(r); }
  return [...map.entries()].map(([key, rs]) => ({ key, rows: [...head, ...rs] }));
}

/** Stack sheets on top of each other, lining columns up by header name when asked. */
export function stack(parts: { source: string; rows: Row[] }[], byHeader: boolean, addSource: boolean): Row[] {
  if (!parts.length) return [];
  if (!byHeader) {
    const w = Math.max(...parts.map(p => width(p.rows)));
    const out: Row[] = [];
    parts.forEach((p, i) => p.rows.forEach((r, j) => { if (i > 0 && j === 0 && sameHead(parts[0].rows[0], r)) return; out.push([...r, ...Array(Math.max(0, w - r.length)).fill(null), ...(addSource ? [j === 0 && i === 0 ? "Source" : p.source] : [])]); }));
    return out;
  }
  const heads: string[] = [], index = new Map<string, number>();
  parts.forEach(p => (p.rows[0] || []).forEach(h => { const k = show(h).trim().toLowerCase(); if (k && !index.has(k)) { index.set(k, heads.length); heads.push(show(h).trim()); } }));
  const out: Row[] = [[...heads, ...(addSource ? ["Source"] : [])]];
  for (const p of parts) {
    const map = (p.rows[0] || []).map(h => index.get(show(h).trim().toLowerCase()) ?? -1);
    for (const r of p.rows.slice(1)) { const o: Row = Array(heads.length).fill(null); r.forEach((c, i) => { if (map[i] >= 0) o[map[i]] = c; }); out.push(addSource ? [...o, p.source] : o); }
  }
  return out;
}
const sameHead = (a: Row | undefined, b: Row) => !!a && a.length === b.length && a.every((c, i) => show(c) === show(b[i]));
