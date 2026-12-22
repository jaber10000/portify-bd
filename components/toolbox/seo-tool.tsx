"use client";
import { useEffect, useState } from "react";
import { loadPortfolios } from "@/lib/portfolio";
import type { Report, Status } from "@/lib/toolbox/seo";
import { LABEL, grade, groups, toHtml, toMarkdown } from "@/lib/toolbox/seo-report";
import ToolShell from "./tool-shell";

const COLOR: Record<Status, string> = { pass: "#059669", warn: "#d97706", fail: "#dc2626", info: "#64748b" };
const ICON: Record<Status, string> = { pass: "✓", warn: "!", fail: "✕", info: "i" };
function save(text: string, name: string, type: string) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

function Dial({ score }: { score: number }) {
  const c = score >= 75 ? "#059669" : score >= 50 ? "#d97706" : "#dc2626", R = 52, L = 2 * Math.PI * R;
  return (
    <svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label={`SEO score ${score} out of 100`}>
      <circle cx="66" cy="66" r={R} fill="none" stroke="var(--line)" strokeWidth="10" />
      <circle cx="66" cy="66" r={R} fill="none" stroke={c} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(score / 100) * L} ${L}`} transform="rotate(-90 66 66)" style={{ transition: "stroke-dasharray .8s ease" }} />
      <text x="66" y="68" textAnchor="middle" fontSize="34" fontWeight="800" fill="currentColor">{score}</text>
      <text x="66" y="88" textAnchor="middle" fontSize="11" fill="var(--fg-3)">out of 100</text>
    </svg>
  );
}

export default function SeoTool({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [r, setR] = useState<Report | null>(null);
  const [only, setOnly] = useState<"all" | "issues">("all");
  const [mine, setMine] = useState<{ name: string; url: string }[]>([]);

  useEffect(() => {
    try { const o = window.location.origin; if (!/localhost|127\.0\.0\.1/.test(o)) setMine(loadPortfolios(userId).filter(p => p.slug).map(p => ({ name: p.fullName || p.slug || "Portfolio", url: `${o}/p/${p.slug}` }))); } catch { /* none */ }
  }, [userId]);

  async function run(u = url) {
    if (!u.trim()) { setError("Enter a website address first."); return; }
    setBusy(true); setError(""); setR(null);
    try {
      const res = await fetch("/api/tools/seo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: u }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || `The check failed (${res.status}).`);
      setR(j.report);
    } catch (e) { setError(e instanceof Error ? e.message : "The check failed."); } finally { setBusy(false); }
  }
  const printIt = () => { if (!r) return; const w = window.open("", "_blank"); if (!w) { setError("Allow pop-ups to print, or download the HTML report instead."); return; } w.document.write(toHtml(r)); w.document.close(); w.focus(); setTimeout(() => w.print(), 300); };
  const name = r ? `seo-audit-${new URL(r.finalUrl).hostname.replace(/[^a-z0-9.-]/gi, "-")}` : "seo-audit";

  return (
    <ToolShell tool="seo" isAdmin={isAdmin}>
      <form className="tb-card tb-stack" onSubmit={e => { e.preventDefault(); run(); }}>
        <label className="tb-field"><span>Website address</span>
          <div className="tb-row" style={{ flexWrap: "nowrap" }}>
            <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://yourname.com" inputMode="url" autoCapitalize="off" spellCheck={false} aria-label="Website address" style={{ flex: 1 }} />
            <button type="submit" className="tb-btn" disabled={busy}>{busy ? "Checking…" : "Check SEO"}</button>
          </div>
        </label>
        {mine.length > 0 && <div className="tb-ops"><span className="tb-muted">Your portfolios:</span>{mine.map(m => <button key={m.url} type="button" className="tb-chip" onClick={() => { setUrl(m.url); run(m.url); }}>{m.name}</button>)}</div>}
        <p className="tb-muted">Works with any public page. Sites that run only on your own computer (localhost) cannot be reached from here.</p>
        {busy && <div className="tb-progress" role="status" aria-label="Checking"><i style={{ width: "65%" }} /></div>}
        {error && <p className="tb-err" role="alert">{error}</p>}
      </form>

      {r && (
        <div className="tb-stack" style={{ marginTop: 18 }}>
          <div className="tb-card" style={{ display: "flex", gap: 22, alignItems: "center", flexWrap: "wrap" }}>
            <Dial score={r.score} />
            <div style={{ flex: "1 1 260px", minWidth: 0 }}>
              <h2 style={{ margin: 0 }}>{grade(r.score)}</h2>
              <p className="tb-muted" style={{ wordBreak: "break-all", margin: "4px 0 10px" }}>{r.finalUrl}</p>
              <div className="tb-stats">
                <div className="tb-stat"><b style={{ color: COLOR.pass }}>{r.counts.pass}</b>passed</div>
                <div className="tb-stat"><b style={{ color: COLOR.warn }}>{r.counts.warn}</b>need work</div>
                <div className="tb-stat"><b style={{ color: COLOR.fail }}>{r.counts.fail}</b>problems</div>
                <div className="tb-stat"><b>{r.ms}<small> ms</small></b>response</div>
              </div>
            </div>
            <div className="tb-acts" style={{ marginLeft: 0 }}>
              <button type="button" className="tb-btn is-sm" onClick={() => save(toHtml(r), `${name}.html`, "text/html")}>Download report</button>
              <button type="button" className="tb-btn is-ghost is-sm" onClick={printIt}>Print or save PDF</button>
              <button type="button" className="tb-btn is-ghost is-sm" onClick={() => save(toMarkdown(r), `${name}.md`, "text/markdown")}>Markdown</button>
              <button type="button" className="tb-btn is-ghost is-sm" onClick={() => save(JSON.stringify(r, null, 2), `${name}.json`, "application/json")}>JSON</button>
            </div>
          </div>

          <div className="tb-tabs" role="tablist"><button type="button" role="tab" aria-selected={only === "all"} className={`tb-tab ${only === "all" ? "is-on" : ""}`} onClick={() => setOnly("all")}>All checks</button><button type="button" role="tab" aria-selected={only === "issues"} className={`tb-tab ${only === "issues" ? "is-on" : ""}`} onClick={() => setOnly("issues")}>Only what to fix ({r.counts.warn + r.counts.fail})</button></div>

          {groups(r).map(([g, list]) => {
            const shown = list.filter(c => only === "all" || c.status === "warn" || c.status === "fail"); if (!shown.length) return null;
            return (
              <div key={g} className="tb-card tb-stack">
                <h3 style={{ margin: 0 }}>{g}</h3>
                {shown.map(c => (
                  <div key={c.id} className="tb-row" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
                    <span aria-label={LABEL[c.status]} title={LABEL[c.status]} style={{ flex: "none", width: 24, height: 24, borderRadius: 99, background: COLOR[c.status], color: "#fff", display: "grid", placeItems: "center", fontSize: 12, fontWeight: 800 }}>{ICON[c.status]}</span>
                    <div style={{ minWidth: 0 }}><b>{c.label}</b> <span className="tb-muted">· {LABEL[c.status]}</span><div style={{ color: "var(--fg-2)", fontSize: 14, wordBreak: "break-word" }}>{c.detail}</div>{c.tip && c.status !== "pass" && <div className="tb-muted" style={{ marginTop: 2 }}>Fix: {c.tip}</div>}</div>
                  </div>
                ))}
              </div>
            );
          })}

          <div className="tb-two">
            <div className="tb-card tb-stack"><h3 style={{ margin: 0 }}>Heading structure</h3>
              {r.headings.length ? <div style={{ fontSize: 14 }}>{r.headings.map((h, i) => <div key={i} style={{ marginLeft: (h.level - 1) * 16, padding: "3px 0", borderLeft: "2px solid var(--line)", paddingLeft: 8 }}><code className="tb-code">H{h.level}</code> {h.text || <i className="tb-muted">(empty)</i>}</div>)}</div> : <p className="tb-muted">No headings found.</p>}
            </div>
            <div className="tb-card tb-stack"><h3 style={{ margin: 0 }}>Images ({r.imageTotal})</h3>
              {r.images.filter(i => i.alt === null).length ? <><p className="tb-muted">Missing alt text:</p>{r.images.filter(i => i.alt === null).slice(0, 25).map((i, k) => <div key={k} style={{ fontSize: 13, wordBreak: "break-all" }}>{i.src || "(no src)"}</div>)}</> : <p className="tb-muted">{r.imageTotal ? "Every image has an alt attribute." : "No images found in the page HTML."}</p>}
            </div>
          </div>
        </div>
      )}
    </ToolShell>
  );
}
