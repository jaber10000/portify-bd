import type { Check, Report, Status } from "./seo";

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const LABEL: Record<Status, string> = { pass: "Passed", warn: "Needs work", fail: "Problem", info: "Note" };
const COLOR: Record<Status, string> = { pass: "#059669", warn: "#d97706", fail: "#dc2626", info: "#64748b" };
export const groups = (r: Report) => { const m = new Map<string, Check[]>(); for (const c of r.checks) (m.get(c.group) ?? m.set(c.group, []).get(c.group)!).push(c); return [...m.entries()]; };
export const grade = (n: number) => (n >= 90 ? "Excellent" : n >= 75 ? "Good" : n >= 50 ? "Needs work" : "Poor");

export function toMarkdown(r: Report): string {
  const L = [`# SEO audit: ${r.finalUrl}`, "", `Score: **${r.score}/100** (${grade(r.score)}) · ${r.counts.pass} passed · ${r.counts.warn} need work · ${r.counts.fail} problems`, `Checked: ${new Date(r.fetchedAt).toLocaleString()}`, ""];
  for (const [g, list] of groups(r)) { L.push(`## ${g}`, ""); for (const c of list) { L.push(`- **${LABEL[c.status]}: ${c.label}.** ${c.detail}`); if (c.tip && c.status !== "pass") L.push(`  - Fix: ${c.tip}`); } L.push(""); }
  L.push("## Headings", ""); for (const h of r.headings) L.push(`${"  ".repeat(h.level - 1)}- H${h.level}: ${h.text || "(empty)"}`);
  const bad = r.images.filter(i => i.alt === null); if (bad.length) { L.push("", "## Images without alt", ""); bad.slice(0, 50).forEach(i => L.push(`- ${i.src || "(no src)"}`)); }
  return L.join("\n");
}

export function toHtml(r: Report): string {
  const rows = groups(r).map(([g, list]) => `<h2>${esc(g)}</h2>${list.map(c => `<div class="c"><span class="b" style="background:${COLOR[c.status]}">${LABEL[c.status]}</span><div><b>${esc(c.label)}</b><p>${esc(c.detail)}</p>${c.tip && c.status !== "pass" ? `<p class="t">Fix: ${esc(c.tip)}</p>` : ""}</div></div>`).join("")}`).join("");
  const hs = r.headings.map(h => `<div style="margin-left:${(h.level - 1) * 18}px"><code>H${h.level}</code> ${esc(h.text || "(empty)")}</div>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SEO audit: ${esc(r.finalUrl)}</title><style>
body{font:15px/1.55 system-ui,sans-serif;max-width:820px;margin:32px auto;padding:0 18px;color:#111827}h1{font-size:24px;margin:0 0 4px;word-break:break-all}h2{font-size:17px;margin:28px 0 8px;border-bottom:1px solid #e5e7eb;padding-bottom:6px}
.score{display:flex;gap:18px;align-items:center;margin:18px 0;padding:18px;border:1px solid #e5e7eb;border-radius:16px}.n{font-size:44px;font-weight:800;color:${r.score >= 75 ? "#059669" : r.score >= 50 ? "#d97706" : "#dc2626"}}
.c{display:flex;gap:12px;padding:8px 0;border-bottom:1px solid #f1f5f9}.c p{margin:2px 0;color:#475569}.c .t{color:#111827}.b{flex:none;height:fit-content;color:#fff;font-size:11px;font-weight:700;padding:3px 8px;border-radius:99px;min-width:78px;text-align:center}code{background:#f1f5f9;padding:1px 5px;border-radius:5px;font-size:12px}.m{color:#64748b;font-size:13px}
@media print{body{margin:0}}</style></head><body><h1>SEO audit</h1><div class="m">${esc(r.finalUrl)} · checked ${esc(new Date(r.fetchedAt).toLocaleString())}</div>
<div class="score"><div class="n">${r.score}</div><div><b>${grade(r.score)}</b><div class="m">${r.counts.pass} passed · ${r.counts.warn} need work · ${r.counts.fail} problems</div></div></div>${rows}<h2>Heading structure</h2>${hs || "<p>No headings found.</p>"}</body></html>`;
}
