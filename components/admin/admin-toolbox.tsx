"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { TOOLS, toolById, type ToolId } from "@/lib/toolbox/config";
import { CAT_LABEL, bucketOf, fmtDue } from "@/lib/toolbox/reminders";
import type { Reminder, SaveItem } from "@/lib/toolbox/types";

type Stat = { id: ToolId; enabled: boolean; users: number; uses: number; items: number; overdue: number; lastUsed: string | null };
type UserRow = { typingBest: number; books: number; vaultItems: number; id: string; name: string; email: string; tools: ToolId[]; uses: number; saved: number; reminders: number; open: number; overdue: number; lastUsed: string | null };
type Reader = { id: string; name: string; email: string; books: number; finished: number; reading: number; pages: number; percent: number; week: number; streak: number; lastReadAt: number | null };
type Typist = { id: string; name: string; email: string; tests: number; best: number; avg: number; acc: number };
type Overview = { stats: Stat[]; users: UserRow[]; totals: { users: number; uses: number; saved: number; reminders: number }; readers: Reader[]; typists: Typist[]; rd: { readers: number; books: number; finished: number; pages: number; avgPercent: number }; ty: { typists: number; tests: number; avgBest: number; top: number } };
type RBook = { id: string; title: string; author: string; kind: string; status: string; percent: number; page: number; total: number; furthest: number; rating: number; marks: number; lastReadAt: number | null; startedAt: number | null; finishedAt: number | null };
type TRun = { id: string; at: number; wpm: number; acc: number; mistakes: number; mode: string };
type Detail = { id: string; name: string; email: string; save: (SaveItem & { redacted: boolean })[]; reminders: Reminder[]; usage: { tool: string; uses: number; lastUsed: string | null }[]; reading?: RBook[]; typing?: TRun[]; vault?: { total: number; files: number; expiring: number; counts: Record<string, number> } };
const agoT = (t: number | null) => (t ? ago(new Date(t).toISOString()) : "Never");
const ago = (iso: string | null) => { if (!iso) return "Never"; const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000); return m < 1 ? "Just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };

export default function AdminToolbox() {
  const [d, setD] = useState<Overview | null>(null), [error, setError] = useState(""), [setup, setSetup] = useState(false), [q, setQ] = useState(""), [busy, setBusy] = useState<string>(""), [detail, setDetail] = useState<Detail | null>(null), [dtab, setDtab] = useState<"save" | "rem" | "read" | "type" | "vault" | "use">("save"), [dErr, setDErr] = useState("");

  const load = useCallback(() => {
    fetch("/api/admin/toolbox", { cache: "no-store" }).then(async r => { const j = await r.json(); if (!r.ok) { setSetup(!!j.setup); throw new Error(j.error); } setD(j); setError(""); }).catch(e => setError(e.message || "Could not load toolbox data"));
  }, []);
  useEffect(load, [load]);

  async function toggle(s: Stat) {
    setBusy(s.id);
    try {
      const r = await fetch("/api/admin/toolbox", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tool: s.id, enabled: !s.enabled }) });
      if (!r.ok) throw new Error((await r.json()).error || "Could not update");
      setD(v => (v ? { ...v, stats: v.stats.map(x => (x.id === s.id ? { ...x, enabled: !s.enabled } : x)) } : v));
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update"); } finally { setBusy(""); }
  }
  async function open(u: { id: string; name: string; email: string }, tab0?: "read" | "type") {
    setDetail(null); setDErr(""); setDtab(tab0 || "save");
    try { const r = await fetch(`/api/admin/toolbox?user=${u.id}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw new Error(j.error); setDetail(j); } catch (e) { setDErr(e instanceof Error ? e.message : "Could not load"); setDetail({ id: u.id, name: u.name, email: u.email, save: [], reminders: [], usage: [] }); }
  }
  const users = useMemo(() => { const s = q.trim().toLowerCase(); return (d?.users || []).filter(u => !s || u.name.toLowerCase().includes(s) || u.email.toLowerCase().includes(s)); }, [d, q]);

  if (error && !d) return <div className="tb-card"><p className="tb-err">{error}</p>{setup && <p className="tb-muted" style={{ marginTop: 8 }}>The usage table is not installed yet. Run <b>supabase/toolbox.sql</b> in the Supabase SQL Editor, then reload. The tools themselves keep working on each user&apos;s device meanwhile.</p>}</div>;
  if (!d) return <div className="tb-card"><p className="tb-muted">Loading toolbox…</p></div>;

  return (
    <div className="tb-page" style={{ padding: 0, minHeight: 0, background: "transparent" }}>
      {error && <p className="tb-err" style={{ marginBottom: 12 }}>{error}</p>}
      <div className="tb-stats" style={{ marginBottom: 18 }}>
        {([["Users of toolbox", d.totals.users], ["Tool visits", d.totals.uses], ["Saved items", d.totals.saved], ["Reminders", d.totals.reminders], ["Books tracked", d.rd.books], ["Typing tests", d.ty.tests]] as const).map(([l, v]) => <div className="tb-stat" key={l}><b>{v.toLocaleString()}</b><span>{l}</span></div>)}
      </div>

      <div className="tb-card" style={{ marginBottom: 18 }}>
        <div className="tb-row" style={{ marginBottom: 12 }}><h2 style={{ margin: 0 }}>Tools</h2><span className="tb-muted">Switch a tool off to hide it from users. Administrators can always open it.</span><Link href="/toolbox" className="tb-btn is-ghost is-sm" style={{ marginLeft: "auto" }}>Open toolbox</Link></div>
        <div className="tb-scroll"><table className="tb-table">
          <thead><tr><th>Tool</th><th>Available to users</th><th>Users</th><th>Visits</th><th>Items</th><th>Overdue</th><th>Last used</th><th /></tr></thead>
          <tbody>{d.stats.map(s => { const t = toolById(s.id); return (
            <tr key={s.id}>
              <td><b>{t.title}</b></td>
              <td><span className="tb-row"><button type="button" role="switch" aria-checked={s.enabled} aria-label={`${t.title} available to users`} className="tb-switchbtn" disabled={busy === s.id} onClick={() => toggle(s)} /><span>{s.enabled ? "On" : "Off"}</span></span></td>
              <td>{s.users}</td><td>{s.uses}</td><td>{t.cloud ? s.items : "—"}</td><td>{s.id === "reminders" ? s.overdue : "—"}</td><td>{ago(s.lastUsed)}</td>
              <td><Link href={t.href} className="tb-btn is-ghost is-sm">Open</Link></td>
            </tr>); })}</tbody>
        </table></div>
        <p className="tb-muted" style={{ marginTop: 10 }}>QR, PDF, Excel, OCR, Favicon, Icons, Colours and Writing run only in the user&apos;s browser. Only visit counts are recorded for them, never what was typed or the files used.</p>
      </div>

      <div className="tb-card" style={{ marginBottom: 18 }}>
        <div className="tb-row" style={{ marginBottom: 12 }}><h2 style={{ margin: 0 }}>Reading tracker</h2><span className="tb-muted">Progress per reader. Notes, highlights and PDF files are never shown here.</span></div>
        <div className="tb-stats" style={{ marginBottom: 12 }}>{([["Readers", d.rd.readers], ["Books", d.rd.books], ["Finished", d.rd.finished], ["Pages read", d.rd.pages], ["Average progress", `${d.rd.avgPercent}%`]] as const).map(([l, v]) => <div className="tb-stat" key={l}><b>{typeof v === "number" ? v.toLocaleString() : v}</b><span>{l}</span></div>)}</div>
        {d.readers.length === 0 ? <p className="tb-muted">Nobody has added a book yet.</p> : <div className="tb-scroll"><table className="tb-table">
          <thead><tr><th>Reader</th><th>Books</th><th>Reading</th><th>Finished</th><th>Pages</th><th>Average progress</th><th>This week</th><th>Streak</th><th>Last read</th><th /></tr></thead>
          <tbody>{d.readers.map(r => <tr key={r.id}><td><b>{r.name || "User"}</b><div className="tb-muted">{r.email}</div></td><td>{r.books}</td><td>{r.reading}</td><td>{r.finished}</td><td>{r.pages}</td><td style={{ minWidth: 130 }}><div className="tb-progress"><i style={{ width: `${Math.max(3, r.percent)}%` }} /></div><span className="tb-muted">{r.percent}%</span></td><td>{r.week} pages</td><td>{r.streak} d</td><td>{agoT(r.lastReadAt)}</td><td><button type="button" className="tb-btn is-ghost is-sm" onClick={() => open(r, "read")}>Books</button></td></tr>)}</tbody>
        </table></div>}
      </div>

      <div className="tb-card" style={{ marginBottom: 18 }}>
        <div className="tb-row" style={{ marginBottom: 12 }}><h2 style={{ margin: 0 }}>Typing speed</h2><span className="tb-muted">{d.ty.typists} people · average best {d.ty.avgBest} WPM · top {d.ty.top} WPM</span></div>
        {d.typists.length === 0 ? <p className="tb-muted">Nobody has taken a typing test yet.</p> : <div className="tb-scroll"><table className="tb-table">
          <thead><tr><th>#</th><th>User</th><th>Best WPM</th><th>Average WPM</th><th>Accuracy</th><th>Tests</th><th /></tr></thead>
          <tbody>{d.typists.slice(0, 15).map((t, i) => <tr key={t.id}><td>{i + 1}</td><td><b>{t.name || "User"}</b><div className="tb-muted">{t.email}</div></td><td><b>{t.best}</b></td><td>{t.avg}</td><td>{t.acc}%</td><td>{t.tests}</td><td><button type="button" className="tb-btn is-ghost is-sm" onClick={() => open(t, "type")}>History</button></td></tr>)}</tbody>
        </table></div>}
      </div>

      <div className="tb-card">
        <div className="tb-row" style={{ marginBottom: 12 }}><h2 style={{ margin: 0 }}>Users</h2><input type="search" aria-label="Search users" placeholder="Search name or email" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 260, marginLeft: "auto" }} /></div>
        <div className="tb-scroll"><table className="tb-table">
          <thead><tr><th>User</th><th>Tools used</th><th>Visits</th><th>Saved items</th><th>Books</th><th>Best WPM</th><th>Vault</th><th>Reminders</th><th>Overdue</th><th>Last used</th><th /></tr></thead>
          <tbody>
            {users.map(u => <tr key={u.id}><td><b>{u.name || "User"}</b><div className="tb-muted">{u.email}</div></td><td>{u.tools.length ? u.tools.map(t => toolById(t).short).join(", ") : "—"}</td><td>{u.uses}</td><td>{u.saved}</td><td>{u.books || "—"}</td><td>{u.typingBest || "—"}</td><td>{u.vaultItems || "—"}</td><td>{u.open} open / {u.reminders}</td><td style={u.overdue ? { color: "#dc2626", fontWeight: 800 } : undefined}>{u.overdue}</td><td>{ago(u.lastUsed)}</td><td><button type="button" className="tb-btn is-ghost is-sm" onClick={() => open(u)}>View</button></td></tr>)}
            {users.length === 0 && <tr><td colSpan={11} className="tb-muted" style={{ textAlign: "center", padding: 28 }}>{d.users.length ? "No users match your search." : "Nobody has used the toolbox yet."}</td></tr>}
          </tbody>
        </table></div>
      </div>

      {detail && (
        <div className="tb-modal-bg" role="dialog" aria-modal="true" aria-label="User toolbox data" onMouseDown={e => { if (e.target === e.currentTarget) setDetail(null); }}>
          <div className="tb-modal tb-stack" style={{ width: "min(760px,100%)" }}>
            <div className="tb-row"><div><h2 style={{ margin: 0 }}>{detail.name || "User"}</h2><span className="tb-muted">{detail.email}</span></div><button type="button" className="tb-btn is-ghost is-sm" style={{ marginLeft: "auto" }} onClick={() => setDetail(null)}>Close</button></div>
            {dErr && <p className="tb-err">{dErr}</p>}
            <div className="tb-tabs" role="tablist">{([["save", `Save box (${detail.save.length})`], ["rem", `Reminders (${detail.reminders.length})`], ["read", `Reading (${detail.reading?.length ?? 0})`], ["type", `Typing (${detail.typing?.length ?? 0})`], ["vault", "Vault"], ["use", "Usage"]] as const).map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={dtab === id} className={`tb-tab ${dtab === id ? "is-on" : ""}`} onClick={() => setDtab(id)}>{l}</button>)}</div>
            {dtab === "save" && (detail.save.length === 0 ? <p className="tb-muted">No saved items.</p> : <div className="tb-list">{detail.save.map(i => <div className="tb-item" key={i.id}><div className="tb-item-top"><span className="tb-pill">{i.kind}</span><h3>{i.title || "Untitled"}</h3>{i.redacted && <span className="tb-pill">Private</span>}</div>{i.redacted ? <p className="tb-muted">The user marked this item private. Its content is hidden.</p> : i.kind === "code" ? <pre className="tb-code">{i.body}</pre> : <p className="tb-text">{i.body}</p>}{i.tags.length > 0 && <div className="tb-tags">{i.tags.map(t => <span className="tb-tag" key={t}>#{t}</span>)}</div>}</div>)}</div>)}
            {dtab === "rem" && (detail.reminders.length === 0 ? <p className="tb-muted">No reminders.</p> : <div className="tb-list">{[...detail.reminders].sort((a, b) => a.due - b.due).map(r => { const late = bucketOf(r) === "overdue"; return <div className="tb-item" key={r.id}><div className="tb-item-top"><span className="tb-pill">{CAT_LABEL[r.category]}</span><h3>{r.title}</h3>{r.doneAt && <span className="tb-pill">Done</span>}</div><span className={`tb-due ${late ? "is-late" : ""}`}>{fmtDue(r)}{late && " · overdue"}</span></div>; })}</div>)}
            {dtab === "read" && (!detail.reading?.length ? <p className="tb-muted">No books or reading items.</p> : <div className="tb-list">{detail.reading.map(b => <div className="tb-item" key={b.id}><div className="tb-item-top"><span className="tb-pill">{b.kind.toUpperCase()}</span><h3>{b.title}</h3><span className="tb-pill">{b.status}</span></div><div className="tb-progress"><i style={{ width: `${Math.max(b.percent ? 3 : 0, b.percent)}%` }} /></div><span className="tb-muted">{b.percent}%{b.total ? ` · page ${b.page} of ${b.total}` : ""}{b.author ? ` · ${b.author}` : ""} · {b.marks} mark{b.marks === 1 ? "" : "s"}{b.rating ? ` · ${b.rating}★` : ""} · last read {agoT(b.lastReadAt)}</span></div>)}</div>)}
            {dtab === "type" && (!detail.typing?.length ? <p className="tb-muted">No typing tests.</p> : <table className="tb-table"><thead><tr><th>When</th><th>WPM</th><th>Accuracy</th><th>Mistakes</th><th>Test</th></tr></thead><tbody>{detail.typing.map(t => <tr key={t.id}><td>{new Date(t.at).toLocaleString()}</td><td><b>{t.wpm}</b></td><td>{t.acc}%</td><td>{t.mistakes}</td><td>{t.mode}</td></tr>)}</tbody></table>)}
            {dtab === "vault" && (!detail.vault?.total ? <p className="tb-muted">The vault is empty or not used.</p> : <div><p className="tb-muted" style={{ marginBottom: 8 }}>Vault contents are private and stay on the user&apos;s device. Only counts are shown.</p><div className="tb-stats"><div className="tb-stat"><b>{detail.vault.total}</b>items</div><div className="tb-stat"><b>{detail.vault.files}</b>files</div><div className="tb-stat"><b>{detail.vault.expiring}</b>expiring soon</div>{Object.entries(detail.vault.counts).map(([k, v]) => <div className="tb-stat" key={k}><b>{v}</b>{k}</div>)}</div></div>)}
            {dtab === "use" && (detail.usage.length === 0 ? <p className="tb-muted">No visits recorded.</p> : <table className="tb-table"><thead><tr><th>Tool</th><th>Visits</th><th>Last used</th></tr></thead><tbody>{detail.usage.map(u => <tr key={u.tool}><td>{TOOLS.find(t => t.id === u.tool)?.title || u.tool}</td><td>{u.uses}</td><td>{ago(u.lastUsed)}</td></tr>)}</tbody></table>)}
          </div>
        </div>
      )}
    </div>
  );
}
