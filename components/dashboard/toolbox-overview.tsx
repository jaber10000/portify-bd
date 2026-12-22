"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Ring } from "@/components/ui/charts";
import { TOOLS, type ToolId } from "@/lib/toolbox/config";
import type { Summary } from "@/lib/toolbox/summary";

type Row = { id: ToolId; uses: number; lastUsed: string | null; summary: Summary | null };
const sum = <K extends Summary["kind"]>(rows: Row[], id: ToolId, kind: K) => { const s = rows.find(r => r.id === id)?.summary; return s && s.kind === kind ? (s as Extract<Summary, { kind: K }>) : null; };
const ago = (iso: string | null) => { if (!iso) return "Not used yet"; const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000); return m < 1 ? "Just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };

function Spark({ data, label }: { data: number[]; label: string }) {
  if (data.length < 2) return <div className="to-empty">No trend yet</div>;
  const max = Math.max(...data, 1), W = 160, H = 44, st = W / (data.length - 1);
  return <svg viewBox={`0 0 ${W} ${H}`} className="to-spark" role="img" aria-label={label}><polyline points={data.map((v, i) => `${(i * st).toFixed(1)},${(H - 4 - (v / max) * (H - 8)).toFixed(1)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" /></svg>;
}
function Led({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(...values, 1);
  return <div className="to-led" role="img" aria-label={label}>{values.map((v, i) => <i key={i} style={{ height: `${Math.max(8, (v / max) * 100)}%`, opacity: v ? 1 : 0.25 }} />)}</div>;
}

export default function ToolboxOverview() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { let live = true; fetch("/api/user/toolbox/overview", { cache: "no-store" }).then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(j => { if (live) setRows(j.tools); }).catch(() => { if (live) setFailed(true); }); return () => { live = false; }; }, []);
  if (failed) return null;
  const read = rows && sum(rows, "reading", "reading"), typing = rows && sum(rows, "typing", "typing"), vault = rows && sum(rows, "vault", "vault"), rem = rows && sum(rows, "reminders", "reminders"), box = rows && sum(rows, "savebox", "savebox");
  const used = rows ? rows.filter(r => r.uses > 0) : [], visits = rows ? rows.reduce((a, r) => a + r.uses, 0) : 0;
  const unused = rows ? rows.filter(r => r.uses === 0).slice(0, 4) : [];

  return (
    <section data-reveal className="to-wrap" aria-labelledby="to-title">
      <div className="to-head"><div><h2 id="to-title">Toolbox activity</h2><p>Everything you do in Smart Toolbox, tracked in one place.</p></div><Link href="/toolbox" className="to-link">Open toolbox</Link></div>
      {!rows ? <p className="to-muted">Loading your activity…</p> : (
        <>
          <div className="to-kpis">
            <div className="to-kpi"><b>{used.length}<small>/{TOOLS.length}</small></b><span>tools used</span></div>
            <div className="to-kpi"><b>{visits}</b><span>total visits</span></div>
            <div className="to-kpi"><b>{read?.pages ?? 0}</b><span>pages read</span></div>
            <div className="to-kpi"><b>{typing?.best ?? 0}<small> WPM</small></b><span>best typing speed</span></div>
            <div className="to-kpi"><b>{(vault?.total ?? 0) + (box?.items ?? 0)}</b><span>saved items</span></div>
            <div className="to-kpi"><b style={rem?.overdue ? { color: "#ef4444" } : undefined}>{rem?.open ?? 0}</b><span>open reminders{rem?.overdue ? `, ${rem.overdue} late` : ""}</span></div>
          </div>
          <div className="to-grid">
            <Link href="/toolbox/reading" className="to-card">
              <div className="to-top"><span>Reading Tracker</span><em>{ago(rows.find(r => r.id === "reading")?.lastUsed ?? null)}</em></div>
              {read && read.books ? (
                <div className="to-body"><div style={{ width: 92, flex: "none" }}><Ring value={read.percent} label="Average reading progress" /></div>
                  <div className="to-lines"><div><b>{read.books}</b> items · <b>{read.reading}</b> reading · <b>{read.finished}</b> finished</div><div><b>{read.week}</b> pages this week · <b>{read.streak}</b> day streak</div><div><b>{read.marks}</b> marks saved</div><Led values={read.trend} label="Pages per day for 14 days" /></div></div>
              ) : <p className="to-muted">Upload a PDF book and track every page you read.</p>}
            </Link>
            <Link href="/toolbox/typing" className="to-card">
              <div className="to-top"><span>Typing Speed</span><em>{ago(rows.find(r => r.id === "typing")?.lastUsed ?? null)}</em></div>
              {typing && typing.tests ? (
                <div className="to-body"><div className="to-big"><b>{typing.last}</b><span>last WPM</span></div><div className="to-lines"><div>Best <b>{typing.best}</b> · average <b>{typing.avg}</b> WPM</div><div>Accuracy <b>{typing.acc}%</b> · <b>{typing.tests}</b> tests</div><Spark data={typing.trend} label="Typing speed trend" /></div></div>
              ) : <p className="to-muted">Take a 60 second test to set your first score.</p>}
            </Link>
            <Link href="/toolbox/vault" className="to-card">
              <div className="to-top"><span>Digital Vault</span><em>{ago(rows.find(r => r.id === "vault")?.lastUsed ?? null)}</em></div>
              {vault && vault.total ? (
                <div className="to-body"><div className="to-big"><b>{vault.total}</b><span>items</span></div><div className="to-lines"><div><b>{vault.files}</b> files attached</div><div style={vault.expiring ? { color: "#f59e0b" } : undefined}><b>{vault.expiring}</b> expiring within 30 days</div><Led values={Object.values(vault.counts)} label="Items per category" /></div></div>
              ) : <p className="to-muted">Keep certificates, IDs and documents organised and private.</p>}
            </Link>
            <Link href="/toolbox/reminders" className="to-card">
              <div className="to-top"><span>Reminders and Save Box</span><em>{ago(rows.find(r => r.id === "reminders")?.lastUsed ?? null)}</em></div>
              {rem && rem.items || box && box.items ? (
                <div className="to-body"><div className="to-big"><b>{rem?.today ?? 0}</b><span>due today</span></div><div className="to-lines"><div><b>{rem?.open ?? 0}</b> open · <b style={rem?.overdue ? { color: "#ef4444" } : undefined}>{rem?.overdue ?? 0}</b> overdue</div><div><b>{box?.items ?? 0}</b> saved notes and links ({box?.pinned ?? 0} pinned)</div></div></div>
              ) : <p className="to-muted">Never miss a deadline, payment or interview.</p>}
            </Link>
          </div>
          <div className="to-chips"><span className="to-muted">Your tools:</span>{rows.map(r => { const t = TOOLS.find(x => x.id === r.id)!; return <Link key={r.id} href={t.href} className={`to-chip ${r.uses ? "is-on" : ""}`} title={r.uses ? `${r.uses} visit${r.uses === 1 ? "" : "s"}` : "Not used yet"}>{t.short}{r.uses ? <b>{r.uses}</b> : null}</Link>; })}</div>
          {unused.length > 0 && <p className="to-muted">Try next: {unused.map((t, i) => <span key={t.id}>{i ? ", " : ""}<Link href={TOOLS.find(x => x.id === t.id)!.href} className="to-link">{TOOLS.find(x => x.id === t.id)!.title}</Link></span>)}</p>}
        </>
      )}
    </section>
  );
}
