"use client";
import { useEffect, useMemo, useState } from "react";
import ToolShell from "./tool-shell";

type Lib = { name: string; license: string; icons: Record<string, [string[], string]> };
const PAGE = 180;
const kebab = (s: string) => s;
const pascal = (s: string) => s.split("-").map(w => w[0].toUpperCase() + w.slice(1)).join("");

function save(blob: Blob, name: string) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
function svgOf(inner: string, o: { size: number; stroke: number; color: string }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${o.size}" height="${o.size}" viewBox="0 0 24 24" fill="none" stroke="${o.color}" stroke-width="${o.stroke}" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
}
const jsxOf = (name: string, inner: string, o: { size: number; stroke: number; color: string }) =>
  `export function ${pascal(name)}Icon(props) {\n  return (\n    <svg xmlns="http://www.w3.org/2000/svg" width={${o.size}} height={${o.size}} viewBox="0 0 24 24" fill="none" stroke="${o.color}" strokeWidth={${o.stroke}} strokeLinecap="round" strokeLinejoin="round" {...props}>\n      ${inner.replace(/<(\w+) ([^>]*?)\/>/g, (_m, t, a) => `<${t} ${a}/>`)}\n    </svg>\n  );\n}`;

export default function IconsTool({ isAdmin }: { userId: string; isAdmin: boolean }) {
  const [lib, setLib] = useState<Lib | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [sel, setSel] = useState<string>("");
  const [size, setSize] = useState(64);
  const [stroke, setStroke] = useState(2);
  const [color, setColor] = useState("#7c3aed");
  const [msg, setMsg] = useState("");
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    fetch("/vendor/icons/lucide.json").then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(setLib).catch(() => setError("The icon library could not be loaded. Check that public/vendor/icons/lucide.json was copied."));
    try { setRecent(JSON.parse(localStorage.getItem("portify-tb:icons:recent") || "[]")); } catch { /* none */ }
  }, []);
  useEffect(() => { setShown(PAGE); }, [q]);

  const list = useMemo(() => {
    if (!lib) return [] as string[];
    const words = q.toLowerCase().split(/\s+/).filter(Boolean), all = Object.keys(lib.icons);
    if (!words.length) return all;
    const scored: [string, number][] = [];
    for (const n of all) {
      const tags = lib.icons[n][0]; let score = 0, ok = true;
      for (const w of words) { const nm = n.replace(/-/g, " "); if (n === w) score += 100; else if (n.startsWith(w)) score += 60; else if (nm.includes(w)) score += 40; else if (tags.some(t => t.toLowerCase() === w)) score += 25; else if (tags.some(t => t.toLowerCase().includes(w))) score += 10; else { ok = false; break; } }
      if (ok) scored.push([n, score]);
    }
    return scored.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(s => s[0]);
  }, [lib, q]);

  const o = { size, stroke, color };
  const cur = lib && sel ? lib.icons[sel] : null;
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 1800); };
  const pick = (n: string) => { setSel(n); setRecent(r => { const next = [n, ...r.filter(x => x !== n)].slice(0, 12); try { localStorage.setItem("portify-tb:icons:recent", JSON.stringify(next)); } catch { /* ignore */ } return next; }); };
  const copy = async (text: string, label: string) => { try { await navigator.clipboard.writeText(text); flash(`Copied ${label}.`); } catch { flash("Copy is blocked here. Download the file instead."); } };
  async function png() {
    if (!cur) return;
    const url = URL.createObjectURL(new Blob([svgOf(cur[1], { ...o, size: 512 })], { type: "image/svg+xml" }));
    const img = new Image(); await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(); img.src = url; }).catch(() => {});
    const c = document.createElement("canvas"); c.width = c.height = Math.max(size, 64) * 2; c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    c.toBlob(b => { if (b) save(b, `${sel}.png`); }, "image/png");
  }

  return (
    <ToolShell tool="icons" isAdmin={isAdmin}>
      <div className="ic-layout">
        <div className="tb-card tb-stack">
          <input type="search" aria-label="Search icons" placeholder={lib ? `Search ${Object.keys(lib.icons).length.toLocaleString()} icons: arrow, user, cart, heart…` : "Loading icons…"} value={q} onChange={e => setQ(e.target.value)} />
          {error && <p className="tb-err">{error}</p>}
          {recent.length > 0 && !q && lib && <div className="tb-ops"><span className="tb-muted">Recent:</span>{recent.filter(n => lib.icons[n]).map(n => <button key={n} type="button" className="tb-chip" onClick={() => pick(n)}>{n}</button>)}</div>}
          <p className="tb-muted" aria-live="polite">{lib ? `${list.length.toLocaleString()} icon${list.length === 1 ? "" : "s"}` : ""}{lib && list.length === 0 ? ". Try a simpler word, like “user” or “file”." : ""}</p>
          <div className="ic-grid">
            {lib && list.slice(0, shown).map(n => (
              <button key={n} type="button" className={`ic-cell ${sel === n ? "is-on" : ""}`} onClick={() => pick(n)} title={n} aria-label={n} aria-pressed={sel === n}>
                <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: lib.icons[n][1] }} /><span>{n}</span>
              </button>
            ))}
          </div>
          {lib && shown < list.length && <div><button type="button" className="tb-btn is-ghost" onClick={() => setShown(s => s + PAGE * 2)}>Show more ({list.length - shown} left)</button></div>}
        </div>

        <div className="tb-card tb-stack ic-panel">
          {!cur ? <p className="tb-muted">Click an icon to preview it, change its size and colour, then copy or download the SVG.</p> : (
            <>
              <div className="ic-preview" aria-label={`Preview of ${sel}`} dangerouslySetInnerHTML={{ __html: svgOf(cur[1], o) }} />
              <div><b style={{ fontSize: 16 }}>{sel}</b>{cur[0].length > 0 && <div className="tb-tags" style={{ marginTop: 6 }}>{cur[0].slice(0, 8).map(t => <button key={t} type="button" className="tb-tag" onClick={() => setQ(t)}>{t}</button>)}</div>}</div>
              <label className="tb-field"><span>Size: {size}px</span><input type="range" min={16} max={256} step={4} value={size} onChange={e => setSize(+e.target.value)} /></label>
              <label className="tb-field"><span>Line thickness: {stroke}</span><input type="range" min={0.5} max={3} step={0.25} value={stroke} onChange={e => setStroke(+e.target.value)} /></label>
              <div className="tb-row"><label className="tb-row">Colour <input type="color" value={color} onChange={e => setColor(e.target.value)} aria-label="Icon colour" style={{ width: 54, height: 36, padding: 2 }} /></label><button type="button" className="tb-btn is-ghost is-sm" onClick={() => setColor("#000000")}>Black</button><button type="button" className="tb-btn is-ghost is-sm" onClick={() => setColor("#ffffff")}>White</button><button type="button" className="tb-btn is-ghost is-sm" onClick={() => setColor("currentColor")}>Inherit text colour</button></div>
              <div className="tb-row">
                <button type="button" className="tb-btn" onClick={() => save(new Blob([svgOf(cur[1], o)], { type: "image/svg+xml" }), `${kebab(sel)}.svg`)}>Download SVG</button>
                <button type="button" className="tb-btn is-ghost" onClick={() => copy(svgOf(cur[1], o), "SVG code")}>Copy SVG</button>
                <button type="button" className="tb-btn is-ghost" onClick={() => copy(jsxOf(sel, cur[1], o), "React component")}>Copy React</button>
                <button type="button" className="tb-btn is-ghost" onClick={png}>Download PNG</button>
              </div>
              {msg && <p className="tb-ok" role="status">{msg}</p>}
            </>
          )}
          <p className="tb-muted" style={{ fontSize: 12 }}>Icons are from the open-source Lucide library (ISC licence), free for personal and commercial use. The licence file is in public/vendor/icons.</p>
        </div>
      </div>
    </ToolShell>
  );
}
