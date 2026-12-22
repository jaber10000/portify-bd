"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { type FavOpts, type Shape, type Source, SIZES, ICO_SIZES, SNIPPET, makeIco, manifest, render, toPng } from "@/lib/toolbox/favicon";
import { zipStore } from "@/lib/toolbox/zip";
import ToolShell from "./tool-shell";

function save(blob: Blob, name: string) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const FILE = (s: number) => (s === 180 ? "apple-touch-icon.png" : s === 192 || s === 512 ? `android-chrome-${s}x${s}.png` : `favicon-${s}x${s}.png`);
const LABEL: Record<number, string> = { 16: "Browser tab", 32: "Taskbar and retina tab", 48: "Windows and search", 180: "iPhone and iPad home screen", 192: "Android home screen", 512: "App stores and PWA" };

function Canvas({ c, size, label }: { c: HTMLCanvasElement | null; size: number; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const t = ref.current; if (!t || !c) return; t.width = c.width; t.height = c.height; const g = t.getContext("2d")!; g.clearRect(0, 0, t.width, t.height); g.drawImage(c, 0, 0); }, [c]);
  return <canvas ref={ref} role="img" aria-label={label} style={{ width: size, height: size, imageRendering: size < (c?.width ?? 0) ? "auto" : "pixelated", flex: "none" }} />;
}

export default function FaviconTool({ isAdmin }: { userId: string; isAdmin: boolean }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState("");
  const [mode, setMode] = useState<"image" | "text">("image");
  const [text, setText] = useState("P");
  const [color, setColor] = useState("#ffffff");
  const [shape, setShape] = useState<Shape>("rounded");
  const [padding, setPadding] = useState(8);
  const [bgOn, setBgOn] = useState(false);
  const [bg, setBg] = useState("#7c3aed");
  const [fit, setFit] = useState<"contain" | "cover">("contain");
  const [site, setSite] = useState("My Portfolio");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const urlRef = useRef("");
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  const useBg = bgOn || mode === "text";
  const opts: FavOpts = { shape, padding, bg: useBg ? bg : null, fit };
  const source: Source | null = mode === "text" ? { kind: "text", text, color } : img ? { kind: "image", img } : null;
  const canvases = useMemo(() => (source ? Object.fromEntries(SIZES.map(s => [s, render(source, s, opts)])) as Record<number, HTMLCanvasElement> : null), [img, mode, text, color, shape, padding, bgOn, bg, fit]); // eslint-disable-line react-hooks/exhaustive-deps

  function take(list: FileList | null) {
    const f = list?.[0]; if (!f) return; setError(""); setMsg("");
    if (!/^image\//.test(f.type) && !/\.(png|jpe?g|webp|gif|svg|bmp|avif)$/i.test(f.name)) { setError("Choose an image file: PNG, JPG, SVG, WebP or GIF."); return; }
    if (f.size > 15 * 1024 * 1024) { setError("That image is larger than 15 MB. Choose a smaller one."); return; }
    const u = URL.createObjectURL(f), i = new Image();
    i.onload = () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); urlRef.current = u; if (!i.naturalWidth) { setError("This image has no size. If it is an SVG, add width and height to it."); return; } setImg(i); setFileName(f.name); setMode("image"); };
    i.onerror = () => { URL.revokeObjectURL(u); setError("This image could not be opened."); };
    i.src = u;
  }

  async function files() {
    if (!canvases) return [];
    const out: { name: string; data: Uint8Array }[] = [];
    const pngs: Record<number, Uint8Array> = {};
    for (const s of SIZES) pngs[s] = await toPng(canvases[s]);
    out.push({ name: "favicon.ico", data: new Uint8Array(await makeIco(ICO_SIZES.map(s => ({ size: s, png: pngs[s] }))).arrayBuffer()) });
    for (const s of SIZES) if (s !== 48) out.push({ name: FILE(s), data: pngs[s] });
    out.push({ name: "site.webmanifest", data: new TextEncoder().encode(manifest(site || "My site", mode === "text" ? bg : bgOn ? bg : "#7c3aed")) });
    out.push({ name: "head-snippet.html", data: new TextEncoder().encode(SNIPPET + "\n") });
    return out;
  }
  const zip = async () => { try { save(zipStore(await files()), "favicons.zip"); setMsg("Saved favicons.zip. Put all the files in the root of your website, then paste head-snippet.html into your page head."); } catch (e) { setError(e instanceof Error ? e.message : "Could not create the ZIP."); } };
  const one = async (s: number) => { if (!canvases) return; save(new Blob([(await toPng(canvases[s])) as BlobPart], { type: "image/png" }), FILE(s)); };
  const ico = async () => { if (!canvases) return; save(makeIco(await Promise.all(ICO_SIZES.map(async s => ({ size: s, png: await toPng(canvases[s]) })))), "favicon.ico"); };

  return (
    <ToolShell tool="favicon" isAdmin={isAdmin}>
      <div className="tb-two">
        <div className="tb-card tb-stack">
          <div className="tb-tabs" role="tablist"><button type="button" role="tab" aria-selected={mode === "image"} className={`tb-tab ${mode === "image" ? "is-on" : ""}`} onClick={() => setMode("image")}>From a logo or image</button><button type="button" role="tab" aria-selected={mode === "text"} className={`tb-tab ${mode === "text" ? "is-on" : ""}`} onClick={() => setMode("text")}>From letters</button></div>
          {mode === "image" ? (
            <div className={`tb-drop ${over ? "is-over" : ""}`} role="button" tabIndex={0} onClick={() => input.current?.click()} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.current?.click(); } }}
              onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}>
              <b>{fileName || "Add your logo"}</b><span>{fileName ? "Click to choose a different image." : "PNG, JPG, SVG or WebP. A square image at least 512 pixels wide works best. It stays on your device."}</span>
              <input ref={input} type="file" hidden accept="image/*" onChange={e => { take(e.target.files); e.target.value = ""; }} />
            </div>
          ) : (
            <div className="tb-row">
              <label className="tb-field"><span>Letters (1 or 2)</span><input value={text} maxLength={2} onChange={e => setText(e.target.value)} /></label>
              <label className="tb-field" style={{ maxWidth: 140 }}><span>Letter colour</span><input type="color" value={color} onChange={e => setColor(e.target.value)} style={{ height: 42, padding: 4 }} /></label>
            </div>
          )}
          <div className="tb-row">
            <label className="tb-field"><span>Shape</span><select value={shape} onChange={e => setShape(e.target.value as Shape)}><option value="square">Square</option><option value="rounded">Rounded square</option><option value="circle">Circle</option></select></label>
            {mode === "image" && <label className="tb-field"><span>Image fit</span><select value={fit} onChange={e => setFit(e.target.value as "contain" | "cover")}><option value="contain">Show the whole image</option><option value="cover">Fill and crop</option></select></label>}
          </div>
          <label className="tb-field"><span>Space around the image: {padding}%</span><input type="range" min={0} max={30} value={padding} onChange={e => setPadding(+e.target.value)} /></label>
          <div className="tb-row">
            {mode === "image" && <label className="tb-row"><input type="checkbox" checked={bgOn} onChange={e => setBgOn(e.target.checked)} /> Add a background colour</label>}
            {useBg && <label className="tb-row">Background <input type="color" value={bg} onChange={e => setBg(e.target.value)} aria-label="Background colour" style={{ width: 54, height: 36, padding: 2 }} /></label>}
          </div>
          <label className="tb-field"><span>Site name (for the manifest file)</span><input value={site} onChange={e => setSite(e.target.value)} /></label>
          {error && <p className="tb-err" role="alert">{error}</p>}
          {msg && <p className="tb-ok" role="status">{msg}</p>}
          <div className="tb-row"><button type="button" className="tb-btn" disabled={!canvases} onClick={zip}>Download ZIP</button><button type="button" className="tb-btn is-ghost" disabled={!canvases} onClick={ico}>favicon.ico only</button></div>
        </div>

        <div className="tb-stack">
          <div className="tb-card tb-stack">
            <h3 style={{ margin: 0 }}>Browser preview</h3>
            {!canvases ? <p className="tb-muted">{mode === "image" ? "Add a logo to see how it looks in a browser tab." : "Type your letters."}</p> : (
              <>
                {(["#e8eaed", "#35363a"] as const).map((bgc, i) => (
                  <div key={bgc} style={{ background: bgc, borderRadius: 12, padding: "10px 10px 0" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, width: "min(240px,100%)", padding: "8px 12px", borderRadius: "10px 10px 0 0", background: i ? "#202124" : "#fff", color: i ? "#e8eaed" : "#202124", fontSize: 12.5 }}>
                      <Canvas c={canvases[32]} size={16} label="Favicon in a browser tab" /><span style={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{site || "My site"}</span><span aria-hidden>×</span>
                    </div>
                  </div>
                ))}
                <div className="tb-row" style={{ gap: 18, alignItems: "flex-end" }}>
                  <div style={{ textAlign: "center" }}><Canvas c={canvases[180]} size={64} label="Home screen icon" /><div className="tb-muted">Home screen</div></div>
                  <div style={{ textAlign: "center" }}><Canvas c={canvases[48]} size={32} label="Bookmark icon" /><div className="tb-muted">Bookmark</div></div>
                  <div style={{ textAlign: "center" }}><Canvas c={canvases[16]} size={16} label="Smallest size" /><div className="tb-muted">Actual 16 px</div></div>
                </div>
              </>
            )}
          </div>
          {canvases && (
            <div className="tb-card tb-stack">
              <h3 style={{ margin: 0 }}>Files</h3>
              <div className="tb-files">
                <div className="tb-file"><b>favicon.ico</b><span className="tb-muted">16, 32 and 48 px in one file</span><button type="button" className="tb-btn is-ghost is-sm" style={{ marginLeft: "auto" }} onClick={ico}>Download</button></div>
                {SIZES.filter(s => s !== 48).map(s => <div className="tb-file" key={s}><Canvas c={canvases[s]} size={Math.min(s, 32)} /><b>{FILE(s)}</b><span className="tb-muted">{s}×{s} · {LABEL[s]}</span><button type="button" className="tb-btn is-ghost is-sm" style={{ marginLeft: "auto" }} onClick={() => one(s)}>Download</button></div>)}
              </div>
              <div className="tb-label">Add this to the head of your page</div>
              <pre className="tb-code" style={{ whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{SNIPPET}</pre>
              <div><button type="button" className="tb-btn is-ghost is-sm" onClick={async () => { try { await navigator.clipboard.writeText(SNIPPET); setMsg("Copied the snippet."); } catch { setError("Copy is blocked here. Select the text and copy it."); } }}>Copy snippet</button></div>
            </div>
          )}
        </div>
      </div>
    </ToolShell>
  );
}
