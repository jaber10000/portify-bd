"use client";
import { useMemo, useRef, useState } from "react";
import { fmtSize } from "@/lib/toolbox/pdf-libs";
import { zipStore } from "@/lib/toolbox/zip";
import {
  type Cell, type Row, type Rule, type Sheet, type SortKey, OPS, cleanSheetName, colLabel, dedupe, detectDelimiter, decodeText, fileBase, filterRows, parseCsv,
  readWorkbook, safeFile, show, sid, sortRows, splitByColumn, splitEvery, stack, tidy, toCsv, typeCell, uniqueName, width, writeXlsx,
} from "@/lib/toolbox/sheets";
import ToolShell from "./tool-shell";

type Tab = "sheets" | "merge" | "split" | "dupes" | "sort" | "csv";
const TABS: { id: Tab; label: string }[] = [
  { id: "sheets", label: "Sheets" }, { id: "merge", label: "Merge" }, { id: "split", label: "Split" }, { id: "dupes", label: "Duplicates" }, { id: "sort", label: "Sort and filter" }, { id: "csv", label: "CSV to Excel" },
];
const MAX_BYTES = 25 * 1024 * 1024;

function save(blob: Blob, name: string) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const u8 = async (b: Blob) => new Uint8Array(await b.arrayBuffer());
const csvBlob = (rows: Row[], d = ",") => new Blob([toCsv(rows, d)], { type: "text/csv;charset=utf-8" });
const heads = (rows: Row[], header: boolean) => Array.from({ length: width(rows) }, (_, i) => `${colLabel(i)}${header && !isBlankName(rows[0]?.[i]) ? ` · ${show(rows[0][i])}` : ""}`);
const isBlankName = (c: Cell | undefined) => show(c).trim() === "";

function Drop({ accept, multiple, onFiles, label, hint }: { accept: string; multiple?: boolean; onFiles: (f: File[]) => void; label: string; hint?: string }) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const take = (list: FileList | null) => { const all = Array.from(list || []); if (all.length) onFiles(multiple ? all : all.slice(0, 1)); };
  return (
    <div className={`tb-drop ${over ? "is-over" : ""}`} role="button" tabIndex={0} onClick={() => input.current?.click()} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.current?.click(); } }}
      onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}>
      <b>{label}</b><span>{hint ?? "Drop files here or click to choose. Files stay on your device."}</span>
      <input ref={input} type="file" hidden accept={accept} multiple={multiple} onChange={e => { take(e.target.files); e.target.value = ""; }} />
    </div>
  );
}

function Preview({ rows, header, limit = 60, mark }: { rows: Row[]; header: boolean; limit?: number; mark?: (r: Row, i: number) => boolean }) {
  const w = width(rows);
  if (!rows.length || !w) return <p className="tb-muted">This sheet is empty.</p>;
  const body = rows.slice(header ? 1 : 0, (header ? 1 : 0) + limit);
  return (
    <div>
      <div className="tb-scroll" style={{ maxHeight: 340, overflow: "auto", border: "1px solid var(--line)", borderRadius: 12 }}>
        <table className="tb-table">
          <thead><tr><th style={{ width: 44 }}>#</th>{Array.from({ length: w }, (_, c) => <th key={c}>{header ? show(rows[0][c]) || colLabel(c) : colLabel(c)}</th>)}</tr></thead>
          <tbody>{body.map((r, i) => <tr key={i} style={mark?.(r, i) ? { background: "color-mix(in srgb,#f59e0b 14%,transparent)" } : undefined}><td className="tb-muted">{i + 1 + (header ? 1 : 0)}</td>{Array.from({ length: w }, (_, c) => <td key={c}>{show(r[c])}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p className="tb-muted" style={{ marginTop: 6 }}>{rows.length.toLocaleString()} rows × {w} columns{rows.length > body.length + (header ? 1 : 0) ? `. Showing the first ${body.length}.` : "."}</p>
    </div>
  );
}

type Ctx = {
  sheets: Sheet[]; active: Sheet | undefined; setActiveId: (id: string) => void; busy: boolean; setBusy: (b: boolean) => void;
  fail: (e: unknown) => void; ok: (m: string) => void; addSheets: (l: Sheet[]) => void; named: (n: string, extra?: Sheet[]) => string;
  patch: (id: string, rows: Row[]) => void; load: (f: File[]) => Promise<void>; fileName: string; setFileName: (s: string) => void;
  setSheets: React.Dispatch<React.SetStateAction<Sheet[]>>; setError: (s: string) => void; setDone: (s: string) => void; setTab: (t: Tab) => void;
};

function SheetPicker({ c, label = "Sheet" }: { c: Ctx; label?: string }) {
  const { sheets, active, setActiveId } = c;
  return (
  <label className="tb-field" style={{ maxWidth: 320 }}><span>{label}</span>
    <select value={active?.id ?? ""} onChange={e => setActiveId(e.target.value)}>{sheets.map(s => <option key={s.id} value={s.id}>{s.name} ({s.rows.length} rows)</option>)}</select>
  </label>
);
}
function Empty({ c }: { c: Ctx }) {
  return (
  <div className="tb-card tb-empty"><h2>No sheet yet</h2><p>Add an Excel or CSV file in the Sheets tab first.</p><button type="button" className="tb-btn" onClick={() => c.setTab("sheets")}>Go to Sheets</button></div>
  );
}

/* ---------- Sheets ---------- */
function SheetsTab({ c }: { c: Ctx }) {
  const { sheets, active, setActiveId, busy, setBusy, fail, ok, addSheets, named, patch, load, fileName, setFileName, setSheets, setError, setDone, setTab } = c;
  const move = (i: number, d: number) => setSheets(p => { const n = [...p], j = i + d; if (j < 0 || j >= n.length) return p; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const rename = (id: string, v: string) => setSheets(p => p.map(s => (s.id === id ? { ...s, name: v.slice(0, 31) } : s)));
  const fixName = (id: string) => setSheets(p => p.map(s => (s.id === id ? { ...s, name: uniqueName(s.name, p.filter(x => x.id !== id).map(x => x.name)) } : s)));
  const dup = (s: Sheet) => addSheets([{ id: sid(), name: named(`${s.name} copy`), rows: s.rows.map(r => [...r]), file: s.file }]);
  const exportXlsx = async () => { setBusy(true); try { save(await writeXlsx(sheets.map(s => ({ name: s.name, rows: s.rows }))), `${safeFile(fileName)}.xlsx`); ok(`Saved ${safeFile(fileName)}.xlsx with ${sheets.length} sheet${sheets.length === 1 ? "" : "s"}.`); } catch (e) { fail(e); } finally { setBusy(false); } };
  const exportCsvZip = async () => { const files = sheets.map(s => ({ name: `${safeFile(s.name)}.csv`, data: new TextEncoder().encode(toCsv(s.rows)) })); save(zipStore(files), `${safeFile(fileName)}-csv.zip`); ok("Saved every sheet as CSV in a ZIP."); };
  return (
    <div className="tb-stack">
      <div className="tb-card tb-stack">
        <Drop accept=".xlsx,.xlsm,.csv,.tsv,.txt" multiple onFiles={load} label="Add Excel (.xlsx) or CSV files" hint="Every sheet in the file is added to your workspace. Files stay on your device." />
        <p className="tb-muted">Old .xls files are not supported. Open them in Excel and save as .xlsx first.</p>
      </div>
      {sheets.length > 0 && (
        <div className="tb-card tb-stack">
          <div className="tb-row"><h3 style={{ margin: 0 }}>Sheets in your workspace</h3><div className="tb-acts"><button type="button" className="tb-btn is-ghost is-sm" onClick={() => addSheets([{ id: sid(), name: named("New sheet"), rows: [] }])}>Add empty sheet</button></div></div>
          <div className="tb-files">
            {sheets.map((s, i) => (
              <div className="tb-file" key={s.id} style={s.id === active?.id ? { borderColor: "var(--color-brand-500)" } : undefined}>
                <input aria-label={`Name of sheet ${i + 1}`} value={s.name} onChange={e => rename(s.id, e.target.value)} onBlur={() => fixName(s.id)} style={{ minWidth: 120, flex: "1 1 140px" }} />
                <span className="tb-muted">{s.rows.length} × {width(s.rows)}{s.file ? ` · ${s.file}` : ""}</span>
                <button type="button" className="tb-btn is-ghost is-sm" onClick={() => setActiveId(s.id)}>{s.id === active?.id ? "Previewing" : "Preview"}</button>
                <button type="button" className="tb-btn is-ghost is-sm" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button type="button" className="tb-btn is-ghost is-sm" aria-label="Move down" disabled={i === sheets.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button type="button" className="tb-btn is-ghost is-sm" onClick={() => dup(s)}>Duplicate</button>
                <button type="button" className="tb-btn is-danger is-sm" onClick={() => { setSheets(p => p.filter(x => x.id !== s.id)); setActiveId(""); }}>Delete</button>
              </div>
            ))}
          </div>
          {active && <Preview rows={active.rows} header />}
          <div className="tb-row">
            <label className="tb-field" style={{ maxWidth: 260 }}><span>File name</span><input value={fileName} onChange={e => setFileName(e.target.value)} /></label>
            <button type="button" className="tb-btn" disabled={busy} onClick={exportXlsx}>Download .xlsx</button>
            {active && <button type="button" className="tb-btn is-ghost" onClick={() => { save(csvBlob(active.rows), `${safeFile(active.name)}.csv`); ok(`Saved ${active.name} as CSV.`); }}>Selected sheet as CSV</button>}
            {sheets.length > 1 && <button type="button" className="tb-btn is-ghost" onClick={exportCsvZip}>All sheets as CSV (ZIP)</button>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Merge ---------- */
function MergeTab({ c }: { c: Ctx }) {
  const { sheets, active, setActiveId, busy, setBusy, fail, ok, addSheets, named, patch, load, fileName, setFileName, setSheets, setError, setDone, setTab } = c;
  const [picked, setPicked] = useState<string[]>([]);
  const [mode, setMode] = useState<"stack" | "book">("stack");
  const [byHeader, setByHeader] = useState(true);
  const [src, setSrc] = useState(true);
  const [name, setName] = useState("Merged");
  const chosen = sheets.filter(s => picked.includes(s.id));
  const run = async () => {
    try {
      if (chosen.length < 2) throw new Error("Pick at least two sheets to merge.");
      if (mode === "book") { save(await writeXlsx(chosen.map(s => ({ name: s.name, rows: s.rows }))), `${safeFile(fileName)}-merged.xlsx`); ok(`Saved a workbook with ${chosen.length} sheets.`); return; }
      const rows = tidy(stack(chosen.map(s => ({ source: s.name, rows: s.rows })), byHeader, src));
      const sh = { id: sid(), name: named(name || "Merged"), rows };
      addSheets([sh]); ok(`Created "${sh.name}" with ${Math.max(0, rows.length - 1)} data rows. Open the Sheets tab to download it.`);
    } catch (e) { fail(e); }
  };
  return (
    <div className="tb-stack">
      <div className="tb-card tb-stack">
        <Drop accept=".xlsx,.xlsm,.csv,.tsv,.txt" multiple onFiles={async f => { await load(f); }} label="Add the files you want to merge" />
        {sheets.length === 0 ? <p className="tb-muted">Add two or more files, then pick the sheets to combine.</p> : (
          <>
            <div className="tb-label">Sheets to merge</div>
            <div className="tb-files">{sheets.map(s => (
              <label className="tb-file" key={s.id} style={{ cursor: "pointer" }}>
                <input type="checkbox" checked={picked.includes(s.id)} onChange={e => setPicked(p => (e.target.checked ? [...p, s.id] : p.filter(x => x !== s.id)))} />
                <b>{s.name}</b><span className="tb-muted">{s.rows.length} rows{s.file ? ` · ${s.file}` : ""}</span>
              </label>))}
            </div>
            <div className="tb-row"><button type="button" className="tb-btn is-ghost is-sm" onClick={() => setPicked(sheets.map(s => s.id))}>Select all</button><button type="button" className="tb-btn is-ghost is-sm" onClick={() => setPicked([])}>Clear</button></div>
            <div className="tb-tabs" role="tablist">{([["stack", "Stack rows into one sheet"], ["book", "Keep sheets, make one workbook"]] as const).map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={mode === id} className={`tb-tab ${mode === id ? "is-on" : ""}`} onClick={() => setMode(id)}>{l}</button>)}</div>
            {mode === "stack" && (
              <div className="tb-stack">
                <label className="tb-field" style={{ maxWidth: 260 }}><span>New sheet name</span><input value={name} onChange={e => setName(e.target.value)} /></label>
                <label className="tb-row"><input type="checkbox" checked={byHeader} onChange={e => setByHeader(e.target.checked)} /> Match columns by header name (first row is the header)</label>
                <label className="tb-row"><input type="checkbox" checked={src} onChange={e => setSrc(e.target.checked)} /> Add a “Source” column with the sheet name</label>
              </div>
            )}
            <div><button type="button" className="tb-btn" disabled={busy} onClick={run}>{mode === "stack" ? "Merge into one sheet" : "Download merged workbook"}</button></div>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- Split ---------- */
function SplitTab({ c }: { c: Ctx }) {
  const { sheets, active, setActiveId, busy, setBusy, fail, ok, addSheets, named, patch, load, fileName, setFileName, setSheets, setError, setDone, setTab } = c;
  const [mode, setMode] = useState<"every" | "col" | "sheets">("every");
  const [n, setN] = useState(100);
  const [col, setCol] = useState(0);
  const [header, setHeader] = useState(true);
  const [fmt, setFmt] = useState<"xlsx" | "csv">("xlsx");
  const [out, setOut] = useState<"zip" | "sheets">("zip");
  if (!active) return <Empty c={c} />;
  const parts = (): { name: string; rows: Row[] }[] => {
    if (mode === "sheets") return sheets.map(s => ({ name: s.name, rows: s.rows }));
    if (mode === "every") { if (!(n >= 1)) throw new Error("Rows per file must be 1 or more."); return splitEvery(active.rows, header, Math.floor(n)).map((rows, i) => ({ name: `${active.name} part ${i + 1}`, rows })); }
    return splitByColumn(active.rows, header, col).map(p => ({ name: `${active.name} ${p.key}`, rows: p.rows }));
  };
  const run = async () => {
    setBusy(true);
    try {
      const list = parts();
      if (!list.length || (mode !== "sheets" && list.every(p => p.rows.length <= (header ? 1 : 0)))) throw new Error("There are no data rows to split.");
      if (list.length > 500) throw new Error(`That would make ${list.length} files. Pick a larger number or a different column.`);
      if (out === "sheets" && mode !== "sheets") {
        const taken = sheets.map(s => s.name), made: Sheet[] = [];
        for (const p of list) { const nm = uniqueName(p.name, [...taken, ...made.map(m => m.name)]); made.push({ id: sid(), name: nm, rows: p.rows }); }
        addSheets(made); ok(`Added ${made.length} new sheets. Open the Sheets tab to download them.`); return;
      }
      const files: { name: string; data: Uint8Array }[] = [], used = new Set<string>();
      for (const p of list) {
        let base = safeFile(p.name), k = 2; while (used.has(base.toLowerCase())) base = `${safeFile(p.name)} ${k++}`; used.add(base.toLowerCase());
        files.push(fmt === "xlsx" ? { name: `${base}.xlsx`, data: await u8(await writeXlsx([{ name: p.name, rows: p.rows }])) } : { name: `${base}.csv`, data: new TextEncoder().encode(toCsv(p.rows)) });
      }
      save(zipStore(files), `${safeFile(active.name)}-split.zip`); ok(`Saved ${files.length} files in a ZIP.`);
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <div className="tb-card tb-stack">
      <div className="tb-tabs" role="tablist">{([["every", "Every N rows"], ["col", "By column value"], ["sheets", "One file per sheet"]] as const).map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={mode === id} className={`tb-tab ${mode === id ? "is-on" : ""}`} onClick={() => setMode(id)}>{l}</button>)}</div>
      {mode !== "sheets" && <SheetPicker c={c} />}
      {mode !== "sheets" && <label className="tb-row"><input type="checkbox" checked={header} onChange={e => setHeader(e.target.checked)} /> First row is a header (repeat it in every part)</label>}
      {mode === "every" && <label className="tb-field" style={{ maxWidth: 220 }}><span>Rows per file</span><input type="number" min={1} value={n} onChange={e => setN(+e.target.value)} /></label>}
      {mode === "col" && <label className="tb-field" style={{ maxWidth: 320 }}><span>Split by this column</span><select value={col} onChange={e => setCol(+e.target.value)}>{heads(active.rows, header).map((h, i) => <option key={i} value={i}>{h}</option>)}</select></label>}
      {mode !== "sheets" && <div className="tb-row">
        <label className="tb-field"><span>Output</span><select value={out} onChange={e => setOut(e.target.value as "zip" | "sheets")}><option value="zip">Separate files in a ZIP</option><option value="sheets">New sheets in this workspace</option></select></label>
        {out === "zip" && <label className="tb-field"><span>File type</span><select value={fmt} onChange={e => setFmt(e.target.value as "xlsx" | "csv")}><option value="xlsx">Excel (.xlsx)</option><option value="csv">CSV</option></select></label>}
      </div>}
      {mode === "sheets" && <div className="tb-row"><label className="tb-field"><span>File type</span><select value={fmt} onChange={e => setFmt(e.target.value as "xlsx" | "csv")}><option value="xlsx">Excel (.xlsx)</option><option value="csv">CSV</option></select></label></div>}
      <div><button type="button" className="tb-btn" disabled={busy} onClick={run}>{busy ? "Working…" : "Split and download"}</button></div>
    </div>
  );
}

/* ---------- Duplicates ---------- */
function DupesTab({ c }: { c: Ctx }) {
  const { sheets, active, setActiveId, busy, setBusy, fail, ok, addSheets, named, patch, load, fileName, setFileName, setSheets, setError, setDone, setTab } = c;
  const [header, setHeader] = useState(true);
  const [cols, setCols] = useState<number[]>([]);
  const [trim, setTrim] = useState(true);
  const [ic, setIc] = useState(true);
  const [keep, setKeep] = useState<"first" | "last">("first");
  const res = useMemo(() => (active ? dedupe(active.rows, { header, columns: cols, trim, ignoreCase: ic, keep }) : null), [cols, header, trim, ic, keep]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!active || !res) return <Empty c={c} />;
  const hs = heads(active.rows, header);
  return (
    <div className="tb-card tb-stack">
      <SheetPicker c={c} />
      <label className="tb-row"><input type="checkbox" checked={header} onChange={e => setHeader(e.target.checked)} /> First row is a header</label>
      <div><div className="tb-label">Compare these columns {cols.length === 0 && <span className="tb-muted">(none picked means the whole row)</span>}</div>
        <div className="tb-ops" style={{ marginTop: 6 }}>{hs.map((h, i) => <label key={i} className={`tb-chip ${cols.includes(i) ? "is-on" : ""}`} style={{ cursor: "pointer" }}><input type="checkbox" hidden checked={cols.includes(i)} onChange={e => setCols(p => (e.target.checked ? [...p, i] : p.filter(x => x !== i)))} />{h}</label>)}</div>
      </div>
      <div className="tb-row">
        <label className="tb-row"><input type="checkbox" checked={trim} onChange={e => setTrim(e.target.checked)} /> Ignore extra spaces</label>
        <label className="tb-row"><input type="checkbox" checked={ic} onChange={e => setIc(e.target.checked)} /> Ignore capital letters</label>
        <label className="tb-field" style={{ maxWidth: 220 }}><span>Keep</span><select value={keep} onChange={e => setKeep(e.target.value as "first" | "last")}><option value="first">First copy</option><option value="last">Last copy</option></select></label>
      </div>
      <div className="tb-stats"><div className="tb-stat"><b>{res.kept.length - (header ? 1 : 0)}</b>rows kept</div><div className="tb-stat"><b>{res.removedCount}</b>duplicates found</div></div>
      {res.removedCount > 0 && <><div className="tb-label">Duplicates that will be removed</div><Preview rows={res.removed} header={false} limit={30} /></>}
      <div className="tb-row">
        <button type="button" className="tb-btn" disabled={!res.removedCount} onClick={() => { patch(active.id, res.kept); ok(`Removed ${res.removedCount} duplicate row${res.removedCount === 1 ? "" : "s"} from ${active.name}.`); }}>Remove from this sheet</button>
        <button type="button" className="tb-btn is-ghost" onClick={() => { addSheets([{ id: sid(), name: named(`${active.name} clean`), rows: res.kept }]); ok("Saved a clean copy as a new sheet."); }}>Save clean copy as new sheet</button>
        <button type="button" className="tb-btn is-ghost" disabled={!res.removedCount} onClick={() => { addSheets([{ id: sid(), name: named(`${active.name} duplicates`), rows: [...(header ? [active.rows[0]] : []), ...res.removed] }]); ok("Saved the duplicates on a new sheet."); }}>Put duplicates on a new sheet</button>
      </div>
    </div>
  );
}

/* ---------- Sort and filter ---------- */
function SortTab({ c }: { c: Ctx }) {
  const { sheets, active, setActiveId, busy, setBusy, fail, ok, addSheets, named, patch, load, fileName, setFileName, setSheets, setError, setDone, setTab } = c;
  const [header, setHeader] = useState(true);
  const [keys, setKeys] = useState<SortKey[]>([{ col: 0, dir: "asc" }]);
  const [useSort, setUseSort] = useState(false);
  const [rules, setRules] = useState<Rule[]>([]);
  const [mode, setMode] = useState<"all" | "any">("all");
  const result = useMemo(() => {
    if (!active) return [];
    let r = filterRows(active.rows, header, rules, mode);
    if (useSort) r = sortRows(r, header, keys);
    return r;
  }, [active, header, keys, rules, mode, useSort]);
  if (!active) return <Empty c={c} />;
  const hs = heads(active.rows, header);
  const colSel = (v: number, on: (n: number) => void, label: string) => <select aria-label={label} value={v} onChange={e => on(+e.target.value)}>{hs.map((h, i) => <option key={i} value={i}>{h}</option>)}</select>;
  return (
    <div className="tb-card tb-stack">
      <SheetPicker c={c} />
      <label className="tb-row"><input type="checkbox" checked={header} onChange={e => setHeader(e.target.checked)} /> First row is a header</label>
      <div className="tb-stack">
        <label className="tb-row"><input type="checkbox" checked={useSort} onChange={e => setUseSort(e.target.checked)} /> <b>Sort</b></label>
        {useSort && keys.map((k, i) => (
          <div className="tb-row" key={i}>{i === 0 ? "Sort by" : "Then by"}{colSel(k.col, n => setKeys(p => p.map((x, j) => (j === i ? { ...x, col: n } : x))), "Sort column")}
            <select aria-label="Direction" value={k.dir} onChange={e => setKeys(p => p.map((x, j) => (j === i ? { ...x, dir: e.target.value as "asc" | "desc" } : x)))}><option value="asc">A to Z, small to large</option><option value="desc">Z to A, large to small</option></select>
            {keys.length > 1 && <button type="button" className="tb-btn is-ghost is-sm" onClick={() => setKeys(p => p.filter((_, j) => j !== i))}>Remove</button>}
          </div>))}
        {useSort && keys.length < 3 && <div><button type="button" className="tb-btn is-ghost is-sm" onClick={() => setKeys(p => [...p, { col: 0, dir: "asc" }])}>Add another sort</button></div>}
      </div>
      <div className="tb-stack">
        <div className="tb-row"><b>Filter</b>{rules.length > 1 && <select aria-label="Match" value={mode} onChange={e => setMode(e.target.value as "all" | "any")}><option value="all">Match all rules</option><option value="any">Match any rule</option></select>}</div>
        {rules.map((r, i) => (
          <div className="tb-row" key={i}>
            {colSel(r.col, n => setRules(p => p.map((x, j) => (j === i ? { ...x, col: n } : x))), "Filter column")}
            <select aria-label="Condition" value={r.op} onChange={e => setRules(p => p.map((x, j) => (j === i ? { ...x, op: e.target.value as Rule["op"] } : x)))}>{OPS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
            {OPS.find(o => o.id === r.op)?.needsValue && <input aria-label="Value" value={r.value} placeholder="Value" onChange={e => setRules(p => p.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />}
            <button type="button" className="tb-btn is-ghost is-sm" onClick={() => setRules(p => p.filter((_, j) => j !== i))}>Remove</button>
          </div>))}
        <div><button type="button" className="tb-btn is-ghost is-sm" onClick={() => setRules(p => [...p, { col: 0, op: "contains", value: "" }])}>Add filter rule</button></div>
      </div>
      <Preview rows={result} header={header} />
      <div className="tb-row">
        <button type="button" className="tb-btn" onClick={() => { patch(active.id, result); ok("Applied to this sheet."); }}>Replace this sheet</button>
        <button type="button" className="tb-btn is-ghost" onClick={() => { addSheets([{ id: sid(), name: named(`${active.name} result`), rows: result }]); ok("Saved as a new sheet."); }}>Save as new sheet</button>
        <button type="button" className="tb-btn is-ghost" onClick={async () => { save(await writeXlsx([{ name: active.name, rows: result }]), `${safeFile(active.name)}-result.xlsx`); ok("Downloaded the result."); }}>Download .xlsx</button>
        <button type="button" className="tb-btn is-ghost" onClick={() => { save(csvBlob(result), `${safeFile(active.name)}-result.csv`); ok("Downloaded the result."); }}>Download .csv</button>
      </div>
    </div>
  );
}

/* ---------- CSV to Excel ---------- */
function CsvTab({ c }: { c: Ctx }) {
  const { sheets, active, setActiveId, busy, setBusy, fail, ok, addSheets, named, patch, load, fileName, setFileName, setSheets, setError, setDone, setTab } = c;
  const [items, setItems] = useState<{ id: string; name: string; text: string; size: number }[]>([]);
  const [delim, setDelim] = useState("auto");
  const [numbers, setNumbers] = useState(true);
  const [one, setOne] = useState(true);
  const parsed = useMemo(() => items.map(it => { const d = delim === "auto" ? detectDelimiter(it.text) : delim === "tab" ? "\t" : delim; const raw = parseCsv(it.text, d); return { it, d, rows: tidy(raw.map(r => r.map(c => (numbers ? typeCell(c) : c === "" ? null : c)))) }; }), [items, delim, numbers]);
  const add = async (files: File[]) => {
    try { const list: { id: string; name: string; text: string; size: number }[] = []; for (const f of files) { if (f.size > MAX_BYTES) throw new Error(`${f.name} is too large (${fmtSize(f.size)}).`); list.push({ id: sid(), name: f.name, text: decodeText(await f.arrayBuffer()), size: f.size }); } setItems(p => [...p, ...list]); setError(""); setDone(""); } catch (e) { fail(e); }
  };
  const toBook = async () => {
    setBusy(true);
    try {
      if (one || parsed.length === 1) { save(await writeXlsx(parsed.map(p => ({ name: fileBase(p.it.name), rows: p.rows }))), `${safeFile(parsed.length === 1 ? fileBase(parsed[0].it.name) : "converted")}.xlsx`); ok("Converted to Excel."); }
      else { const files = []; for (const p of parsed) files.push({ name: `${safeFile(fileBase(p.it.name))}.xlsx`, data: await u8(await writeXlsx([{ name: fileBase(p.it.name), rows: p.rows }])) }); save(zipStore(files), "converted-csv.zip"); ok(`Converted ${files.length} files.`); }
    } catch (e) { fail(e); } finally { setBusy(false); }
  };
  return (
    <div className="tb-card tb-stack">
      <Drop accept=".csv,.tsv,.txt" multiple onFiles={add} label="Add CSV files" />
      {parsed.length > 0 && (
        <>
          <div className="tb-row">
            <label className="tb-field" style={{ maxWidth: 220 }}><span>Separator</span><select value={delim} onChange={e => setDelim(e.target.value)}><option value="auto">Detect automatically</option><option value=",">Comma ,</option><option value=";">Semicolon ;</option><option value="tab">Tab</option><option value="|">Pipe |</option></select></label>
            <label className="tb-row"><input type="checkbox" checked={numbers} onChange={e => setNumbers(e.target.checked)} /> Turn number-like text into numbers (keeps 007 and long IDs as text)</label>
            {parsed.length > 1 && <label className="tb-row"><input type="checkbox" checked={one} onChange={e => setOne(e.target.checked)} /> Put all files in one workbook</label>}
          </div>
          {parsed.map(p => (
            <div key={p.it.id} className="tb-stack">
              <div className="tb-row"><b>{p.it.name}</b><span className="tb-muted">{fmtSize(p.it.size)} · separator “{p.d === "\t" ? "tab" : p.d}”</span><button type="button" className="tb-btn is-danger is-sm" style={{ marginLeft: "auto" }} onClick={() => setItems(x => x.filter(y => y.id !== p.it.id))}>Remove</button></div>
              <Preview rows={p.rows} header limit={8} />
            </div>))}
          <div className="tb-row">
            <button type="button" className="tb-btn" disabled={busy} onClick={toBook}>Convert and download .xlsx</button>
            <button type="button" className="tb-btn is-ghost" onClick={() => { addSheets(parsed.map(p => ({ id: sid(), name: named(fileBase(p.it.name), []), rows: p.rows, file: p.it.name }))); ok("Added to your workspace. Open the Sheets tab to edit or merge them."); }}>Add to workspace</button>
          </div>
        </>
      )}
    </div>
  );
}


export default function ExcelTool({ isAdmin }: { userId: string; isAdmin: boolean }) {
  const [tab, setTab] = useState<Tab>("sheets");
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [activeId, setActiveId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [fileName, setFileName] = useState("workbook");
  const active = sheets.find(s => s.id === activeId) ?? sheets[0];

  const fail = (e: unknown) => { setDone(""); setError(e instanceof Error ? e.message : "Something went wrong."); setBusy(false); };
  const ok = (m: string) => { setError(""); setDone(m); };
  const addSheets = (list: Sheet[]) => { setSheets(p => [...p, ...list]); if (list[0]) setActiveId(list[0].id); };
  const named = (name: string, extra: Sheet[] = []) => uniqueName(name, [...sheets, ...extra].map(s => s.name));
  const patch = (id: string, rows: Row[]) => setSheets(p => p.map(s => (s.id === id ? { ...s, rows } : s)));

  async function load(files: File[]) {
    setBusy(true); setError(""); setDone("");
    try {
      const added: Sheet[] = [];
      for (const f of files) {
        if (f.size > MAX_BYTES) throw new Error(`${f.name} is ${fmtSize(f.size)}. The limit here is ${fmtSize(MAX_BYTES)}.`);
        for (const s of await readWorkbook(f)) added.push({ ...s, file: f.name, name: uniqueName(s.name, [...sheets, ...added].map(x => x.name)) });
      }
      addSheets(added); if (files.length === 1 && sheets.length === 0) setFileName(safeFile(fileBase(files[0].name)));
      ok(`Added ${added.length} sheet${added.length === 1 ? "" : "s"} from ${files.length} file${files.length === 1 ? "" : "s"}.`);
    } catch (e) { fail(e); } finally { setBusy(false); }
  }

  const c: Ctx = { sheets, active, setActiveId, busy, setBusy, fail, ok, addSheets, named, patch, load, fileName, setFileName, setSheets, setError, setDone, setTab };
  return (
    <ToolShell tool="excel" isAdmin={isAdmin}>
      <div className="tb-tabs" role="tablist" aria-label="Excel tools" style={{ marginBottom: 18 }}>
        {TABS.map(t => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`tb-tab ${tab === t.id ? "is-on" : ""}`} onClick={() => { setTab(t.id); setError(""); setDone(""); }}>{t.label}{t.id === "sheets" && sheets.length ? ` (${sheets.length})` : ""}</button>)}
      </div>
      <div className="tb-stack">
        {busy && <div className="tb-progress" aria-label="Working"><i style={{ width: "60%" }} /></div>}
        {error && <p className="tb-err" role="alert">{error}</p>}{!error && done && <p className="tb-ok" role="status">{done}</p>}
        {tab === "sheets" && <SheetsTab c={c} />}
        {tab === "merge" && <MergeTab c={c} />}
        {tab === "split" && <SplitTab c={c} />}
        {tab === "dupes" && <DupesTab c={c} />}
        {tab === "sort" && <SortTab c={c} />}
        {tab === "csv" && <CsvTab c={c} />}
      </div>
    </ToolShell>
  );
}
