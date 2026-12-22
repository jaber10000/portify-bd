"use client";
import Link from "next/link";
import BrandMark from "@/components/brand/brand-mark";
import { useEffect, useState } from "react";
import PageBack from "@/components/navigation/page-back";
import { TOOLS, toolById, type ToolId } from "@/lib/toolbox/config";
import { pingTool, type SyncState } from "./use-tool-state";

const SYNC: Record<SyncState, string> = { loading: "Loading…", saving: "Saving…", saved: "Saved to your account", device: "Saved on this device" };

/** Common frame for every toolbox page: back, title, tool switcher, and the admin on/off switch. */
export default function ToolShell({ tool, isAdmin, sync, children, actions }: { tool: ToolId; isAdmin: boolean; sync?: SyncState; children: React.ReactNode; actions?: React.ReactNode }) {
  const meta = toolById(tool);
  const [off, setOff] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/api/platform/config", { cache: "no-store" }).then(r => r.json()).then(c => { if (live && c?.toolbox?.[tool] === false) setOff(true); }).catch(() => {});
    pingTool(tool);
    return () => { live = false; };
  }, [tool]);
  const blocked = off && !isAdmin;
  return (
    <div className="tb-page">
      <div className="tb-wrap">
        <div className="tb-top">
          <PageBack fallback={isAdmin ? "/admin/toolbox" : "/toolbox"} label="Back" />
          <Link href="/" className="logo-home tb-logo" title="Portify BD home" aria-label="Portify BD home"><BrandMark size={22} /><span>Portify BD</span></Link>
          <nav className="tb-switch" aria-label="Toolbox tools">
            <Link href={isAdmin ? "/admin/toolbox" : "/toolbox"} className="tb-chip">All tools</Link>
            {TOOLS.map(t => <Link key={t.id} href={t.href} className={`tb-chip ${t.id === tool ? "is-on" : ""}`} aria-current={t.id === tool ? "page" : undefined}>{t.short}</Link>)}
          </nav>
        </div>
        <header className="tb-head">
          <span className="tb-ico" aria-hidden>{meta.icon}</span>
          <div><h1>{meta.title}</h1><p>{meta.desc}</p></div>
          <div className="tb-head-end">{sync && <span className={`tb-sync is-${sync}`}>{SYNC[sync]}</span>}{actions}</div>
        </header>
        {off && isAdmin && <div className="tb-note is-warn">This tool is turned off for users. You can still open it as an administrator. <Link href="/admin/toolbox">Manage tools</Link></div>}
        {blocked ? <div className="tb-card tb-empty"><h2>This tool is turned off</h2><p>An administrator has paused {meta.title} for now. Check back later or use another tool.</p><Link className="tb-btn" href="/toolbox">Back to all tools</Link></div> : children}
      </div>
    </div>
  );
}
