"use client";
import { useEffect, useRef, useState } from "react";
import { fmtSize } from "@/lib/toolbox/pdf-libs";
import { DEVICES, type DeviceId } from "@/lib/toolbox/shot-devices";
import { zipStore } from "@/lib/toolbox/zip";
import ToolShell from "./tool-shell";

type PageItem = { url: string; label: string; on: boolean };
type Shot = { id: string; url: string; label: string; state: "wait" | "busy" | "done" | "error"; blobUrl?: string; size?: number; w?: number; h?: number; error?: string; pick: boolean; name?: string };
let seq = 0;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "page";
function save(blobUrl: string, name: string) { const a = document.createElement("a"); a.href = blobUrl; a.download = name; a.click(); }
const norm = (u: string) => (/^[a-z][a-z0-9+.-]*:\/\//i.test(u.trim()) ? u.trim() : `https://${u.trim()}`);

export default function ShotTool({ isAdmin }: { userId: string; isAdmin: boolean }) {
  const [url, setUrl] = useState("");
  const [device, setDevice] = useState<DeviceId>("desktop");
  const [full, setFull] = useState(true);
  const [fmt, setFmt] = useState<"png" | "jpeg">("png");
  const [pages, setPages] = useState<PageItem[]>([]);
  const [more, setMore] = useState(false);
  const [extra, setExtra] = useState("");
  const [finding, setFinding] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [shots, setShots] = useState<Shot[]>([]);
  const [view, setView] = useState<Shot | null>(null);
  const [notice, setNotice] = useState("");
  const stop = useRef(false);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach(u => URL.revokeObjectURL(u)), []);

  async function api(path: string, body: unknown) {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.error || `Request failed (${res.status}).`); }
    return res;
  }

  async function find() {
    if (!url.trim()) { setError("Enter a website address first."); return; }
    setFinding(true); setError(""); setPages([]); setShots([]); setNotice("");
    try {
      const j = await (await api("/api/tools/discover", { url: norm(url) })).json();
      setPages((j.pages as { url: string; label: string }[]).map((p, i) => ({ ...p, on: i === 0 }))); setMore(!!j.more);
    } catch (e) { setError(e instanceof Error ? e.message : "The pages could not be listed."); } finally { setFinding(false); }
  }

  async function capture(list: { id: string; url: string }[]) {
    setRunning(true); stop.current = false; setError("");
    for (const item of list) {
      if (stop.current) { setShots(p => p.map(s => (s.state === "wait" ? { ...s, state: "error", error: "Stopped." } : s))); break; }
      setShots(p => p.map(s => (s.id === item.id ? { ...s, state: "busy", error: undefined } : s)));
      try {
        const res = await api("/api/tools/screenshot", { url: item.url, device, fullPage: full, format: fmt });
        const blob = await res.blob(), bu = URL.createObjectURL(blob); urls.current.push(bu);
        const dim = await new Promise<{ w: number; h: number }>(r => { const i = new Image(); i.onload = () => r({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => r({ w: 0, h: 0 }); i.src = bu; });
        if (res.headers.get("x-shot-via") === "service") setNotice("These screenshots were taken by an external screenshot service because no browser is installed on this server.");
        setShots(p => p.map(s => (s.id === item.id ? { ...s, state: "done", blobUrl: bu, size: blob.size, ...dim } : s)));
      } catch (e) { setShots(p => p.map(s => (s.id === item.id ? { ...s, state: "error", error: e instanceof Error ? e.message : "Failed." } : s))); }
    }
    setRunning(false);
  }

  function start() {
    let chosen = pages.filter(p => p.on).map(p => ({ url: p.url, label: p.label }));
    if (extra.trim()) chosen.push({ url: norm(extra), label: "Extra page" });
    if (!pages.length && url.trim()) chosen = [{ url: norm(url), label: "Page" }];
    if (!chosen.length) { setError("Pick at least one page."); return; }
    const host = (() => { try { return new URL(chosen[0].url).hostname.replace(/^www\./, ""); } catch { return "site"; } })();
    const made: Shot[] = chosen.map(c => { const id = `sh${++seq}`; return { id, url: c.url, label: c.label, state: "wait", pick: true, name: `${slug(host)}-${slug(c.label)}-${device}-${id.slice(2)}.${fmt === "jpeg" ? "jpg" : "png"}` }; });
    setShots(made); capture(made.map(m => ({ id: m.id, url: m.url })));
  }

  const done = shots.filter(s => s.state === "done");
  const picked = done.filter(s => s.pick);
  async function zip(list: Shot[]) {
    const files = await Promise.all(list.map(async s => ({ name: s.name!, data: new Uint8Array(await (await fetch(s.blobUrl!)).arrayBuffer()) })));
    const a = document.createElement("a"); const u = URL.createObjectURL(zipStore(files)); a.href = u; a.download = "website-screenshots.zip"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 3000);
  }

  return (
    <ToolShell tool="screenshot" isAdmin={isAdmin}>
      <form className="tb-card tb-stack" onSubmit={e => { e.preventDefault(); find(); }}>
        <label className="tb-field"><span>Website address</span>
          <div className="tb-row" style={{ flexWrap: "nowrap" }}>
            <input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://yourname.com" inputMode="url" autoCapitalize="off" spellCheck={false} aria-label="Website address" style={{ flex: 1 }} />
            <button type="submit" className="tb-btn" disabled={finding || running}>{finding ? "Finding pages…" : "Find pages"}</button>
          </div>
        </label>
        <div className="tb-row">
          <label className="tb-field"><span>Screen size</span><select value={device} onChange={e => setDevice(e.target.value as DeviceId)} disabled={running}>{DEVICES.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select></label>
          <label className="tb-field"><span>Image type</span><select value={fmt} onChange={e => setFmt(e.target.value as "png" | "jpeg")} disabled={running}><option value="png">PNG (sharp)</option><option value="jpeg">JPG (smaller)</option></select></label>
          <label className="tb-field"><span>Capture</span><select value={full ? "full" : "first"} onChange={e => setFull(e.target.value === "full")} disabled={running}><option value="full">Whole page (scrolls to the bottom)</option><option value="first">First screen only</option></select></label>
        </div>
        {error && <p className="tb-err" role="alert">{error}</p>}
        <p className="tb-muted">Find pages lists the main pages of the site. Choose the ones you want, then take the screenshots. Public sites only. Very long pages are cut at 12,000 pixels.</p>
      </form>

      {pages.length > 0 && (
        <div className="tb-card tb-stack" style={{ marginTop: 18 }}>
          <div className="tb-row"><h3 style={{ margin: 0 }}>Pages found ({pages.length})</h3>
            <div className="tb-acts"><button type="button" className="tb-btn is-ghost is-sm" onClick={() => setPages(p => p.map(x => ({ ...x, on: true })))}>Select all</button><button type="button" className="tb-btn is-ghost is-sm" onClick={() => setPages(p => p.map(x => ({ ...x, on: false })))}>Clear</button></div></div>
          <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fill,minmax(240px,1fr))" }}>
            {pages.map((p, i) => (
              <label className="tb-pickrow" key={p.url}><input type="checkbox" checked={p.on} onChange={e => setPages(l => l.map((x, j) => (j === i ? { ...x, on: e.target.checked } : x)))} /><span><b>{p.label || "Page"}</b><small>{p.url.replace(/^https?:\/\//, "")}</small></span></label>
            ))}
          </div>
          {more && <p className="tb-muted">This site has more pages. The first 12 are listed. Add any other page below.</p>}
          <label className="tb-field" style={{ maxWidth: 520 }}><span>Add another page from this site (optional)</span><input value={extra} onChange={e => setExtra(e.target.value)} placeholder="https://yourname.com/contact" spellCheck={false} /></label>
        </div>
      )}

      <div className="tb-row" style={{ margin: "18px 0" }}>
        <button type="button" className="tb-btn" disabled={running || finding || (!pages.length && !url.trim())} onClick={start}>{running ? "Taking screenshots…" : pages.length ? `Take ${pages.filter(p => p.on).length + (extra.trim() ? 1 : 0)} screenshot${pages.filter(p => p.on).length + (extra.trim() ? 1 : 0) === 1 ? "" : "s"}` : "Screenshot this page only"}</button>
        {running && <button type="button" className="tb-btn is-ghost" onClick={() => { stop.current = true; }}>Stop</button>}
      </div>
      {notice && <div className="tb-note">{notice}</div>}

      {shots.length > 0 && (
        <div className="tb-stack">
          <div className="tb-row"><h3 style={{ margin: 0 }}>Your screenshots</h3>
            {done.length > 0 && <div className="tb-acts">
              <button type="button" className="tb-btn is-sm" disabled={!picked.length} onClick={() => zip(picked)}>Download selected ({picked.length})</button>
              <button type="button" className="tb-btn is-ghost is-sm" onClick={() => zip(done)}>Download all (ZIP)</button>
            </div>}
          </div>
          <div className="tb-shots" aria-live="polite">
            {shots.map(s => (
              <div className="tb-shot" key={s.id}>
                <div className={`tb-shot-img ${s.state === "busy" ? "is-busy" : ""}`}>
                  {s.state === "done" && s.blobUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.blobUrl} alt={`Screenshot of ${s.label}`} onClick={() => setView(s)} /> : s.state === "error" ? <span className="tb-err">{s.error}</span> : <span>{s.state === "busy" ? "Capturing…" : "Waiting…"}</span>}
                </div>
                <div><b>{s.label}</b><br /><small>{s.url.replace(/^https?:\/\//, "")}</small></div>
                {s.state === "done" && <div className="tb-muted">{s.w} × {s.h} px · {fmtSize(s.size || 0)}</div>}
                <div className="tb-row">
                  {s.state === "done" && <><label className="tb-row" style={{ gap: 6 }}><input type="checkbox" checked={s.pick} onChange={e => setShots(p => p.map(x => (x.id === s.id ? { ...x, pick: e.target.checked } : x)))} aria-label={`Select ${s.label}`} /> Select</label>
                    <button type="button" className="tb-btn is-sm" style={{ marginLeft: "auto" }} onClick={() => save(s.blobUrl!, s.name!)}>Download</button></>}
                  {s.state === "error" && !running && <button type="button" className="tb-btn is-ghost is-sm" onClick={() => capture([{ id: s.id, url: s.url }])}>Try again</button>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {view && (
        <div className="tb-modal-bg" role="dialog" aria-modal="true" aria-label={`Screenshot of ${view.label}`} onMouseDown={e => { if (e.target === e.currentTarget) setView(null); }} onKeyDown={e => { if (e.key === "Escape") setView(null); }}>
          <div className="tb-viewer">
            <div className="tb-row" style={{ marginBottom: 10 }}><b>{view.label}</b><span className="tb-muted">{view.w} × {view.h} px</span>
              <div className="tb-acts"><button type="button" className="tb-btn is-sm" onClick={() => save(view.blobUrl!, view.name!)}>Download</button><button type="button" className="tb-btn is-ghost is-sm" autoFocus onClick={() => setView(null)}>Close</button></div></div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={view.blobUrl} alt={`Full screenshot of ${view.label}`} />
          </div>
        </div>
      )}
    </ToolShell>
  );
}
