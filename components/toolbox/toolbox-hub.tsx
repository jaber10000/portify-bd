"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import PageBack from "@/components/navigation/page-back";
import { GROUPS, TOOLS } from "@/lib/toolbox/config";

export default function ToolboxHub({ isAdmin }: { userId: string; isAdmin: boolean }) {
  const [off, setOff] = useState<Record<string, boolean>>({});
  useEffect(() => { let live = true; fetch("/api/platform/config", { cache: "no-store" }).then(r => r.json()).then(c => { if (live && c?.toolbox) setOff(c.toolbox); }).catch(() => {}); return () => { live = false; }; }, []);
  return (
    <div className="tb-page"><div className="tb-wrap">
      <div className="tb-top"><PageBack fallback={isAdmin ? "/admin" : "/dashboard"} label="Back" />{isAdmin && <Link href="/admin/toolbox" className="tb-chip" style={{ marginLeft: "auto" }}>Manage tools (admin)</Link>}</div>
      <div className="tb-hero"><div><h1>Smart Toolbox</h1><p>Small tools for the daily work of a student or job seeker. QR codes, PDFs, spreadsheets, scanned text, website checks and reminders, all in one place.</p></div></div>
      {GROUPS.map(g => (
        <section key={g.id} style={{ marginTop: 28 }} aria-label={g.title}>
          <div style={{ marginBottom: 12 }}><h2 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>{g.title}</h2><p className="tb-muted" style={{ margin: "2px 0 0" }}>{g.note}</p></div>
      <div className="tb-grid">
        {TOOLS.filter(t => t.group === g.id).map(t => {
          const paused = off[t.id] === false;
          return (
            <div key={t.id} className={`tb-card tb-tool ${paused && !isAdmin ? "is-off" : ""}`}>
              <div className="tb-row"><span className="tb-ico" style={{ width: 44, height: 44, fontSize: 20, borderRadius: 13 }} aria-hidden>{t.icon}</span>{paused && <span className="tb-pill" style={{ marginLeft: "auto" }}>Turned off</span>}</div>
              <h3>{t.title}</h3><p>{t.desc}</p>
              <ul>{t.points.map(p => <li key={p}>{p}</li>)}</ul>
              {paused && !isAdmin ? <span className="tb-muted">An administrator has paused this tool.</span> : <Link className="tb-btn" href={t.href}>Open tool</Link>}
            </div>
          );
        })}
      </div>
        </section>
      ))}
    </div></div>
  );
}
