"use client";
import { useEffect, useRef, useState } from "react";
import { type Swatch, extract, nameOf, readable, toHex, toHsl } from "@/lib/toolbox/colors";
import ToolShell from "./tool-shell";

function save(blob: Blob, name: string) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const rgbStr = (c: [number, number, number]) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const hslStr = (c: [number, number, number]) => { const h = toHsl(c); return `hsl(${h[0]}, ${h[1]}%, ${h[2]}%)`; };

export default function ColorsTool({ isAdmin }: { userId: string; isAdmin: boolean }) {
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [k, setK] = useState(6);
  const [sw, setSw] = useState<Swatch[]>([]);
  const [picked, setPicked] = useState<Swatch | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const small = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const prev = useRef("");
  useEffect(() => () => { if (prev.current) URL.revokeObjectURL(prev.current); }, []);

  function take(list: FileList | null) {
    const f = list?.[0]; if (!f) return; setError(""); setPicked(null);
    if (!/^image\//.test(f.type)) { setError("Choose an image file: PNG, JPG, WebP, GIF or SVG."); return; }
    if (f.size > 20 * 1024 * 1024) { setError("That image is larger than 20 MB. Choose a smaller one."); return; }
    const u = URL.createObjectURL(f), i = new Image();
    i.onload = () => {
      if (prev.current) URL.revokeObjectURL(prev.current); prev.current = u;
      const sc = Math.min(1, 220 / Math.max(i.naturalWidth || 1, i.naturalHeight || 1)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round((i.naturalWidth || 220) * sc)); c.height = Math.max(1, Math.round((i.naturalHeight || 220) * sc));
      c.getContext("2d", { willReadFrequently: true })!.drawImage(i, 0, 0, c.width, c.height); small.current = c; setUrl(u); setName(f.name);
    };
    i.onerror = () => { URL.revokeObjectURL(u); setError("This image could not be opened."); };
    i.src = u;
  }
  useEffect(() => { const c = small.current; if (!c) return; const d = c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data; const r = extract(d, k); setSw(r); if (!r.length) setError("This image has no visible pixels."); }, [url, k]);

  function pickAt(e: React.MouseEvent<HTMLImageElement>) {
    const img = imgRef.current, c = small.current; if (!img || !c) return;
    const b = img.getBoundingClientRect(), x = Math.floor(((e.clientX - b.left) / b.width) * c.width), y = Math.floor(((e.clientY - b.top) / b.height) * c.height);
    const [r, g, bl, a] = c.getContext("2d", { willReadFrequently: true })!.getImageData(Math.max(0, Math.min(c.width - 1, x)), Math.max(0, Math.min(c.height - 1, y)), 1, 1).data;
    if (a < 128) return; const rgb: [number, number, number] = [r, g, bl]; setPicked({ rgb, hex: toHex(rgb), share: 0 });
  }
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 1800); };
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); flash(`Copied ${t.length > 40 ? "palette" : t}`); } catch { flash("Copy is blocked here."); } };

  const css = `:root {\n${sw.map((s, i) => `  --color-${i + 1}: ${s.hex};`).join("\n")}\n}`;
  const json = JSON.stringify(sw.map(s => ({ hex: s.hex, rgb: rgbStr(s.rgb), hsl: hslStr(s.rgb), share: Math.round(s.share * 1000) / 10 })), null, 2);
  const tw = `colors: {\n  palette: {\n${sw.map((s, i) => `    ${(i + 1) * 100}: "${s.hex}",`).join("\n")}\n  },\n}`;
  function png() {
    const w = 1200, h = 400, c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!; const bw = w / sw.length;
    sw.forEach((s, i) => { g.fillStyle = s.hex; g.fillRect(i * bw, 0, bw + 1, h); g.fillStyle = readable(s.rgb); g.font = "700 26px system-ui, sans-serif"; g.textAlign = "center"; g.fillText(s.hex, i * bw + bw / 2, h - 36); });
    c.toBlob(b => { if (b) save(b, "palette.png"); }, "image/png");
  }

  return (
    <ToolShell tool="colors" isAdmin={isAdmin}>
      <div className="tb-two">
        <div className="tb-card tb-stack">
          {!url ? (
            <div className={`tb-drop ${over ? "is-over" : ""}`} role="button" tabIndex={0} onClick={() => input.current?.click()} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.current?.click(); } }}
              onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}>
              <b>Add an image</b><span>PNG, JPG, WebP, GIF or SVG. It stays on your device.</span>
            </div>
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img ref={imgRef} src={url} alt={`Uploaded image ${name}. Click to pick a colour.`} onClick={pickAt} style={{ width: "100%", maxHeight: 440, objectFit: "contain", borderRadius: 14, border: "1px solid var(--line)", cursor: "crosshair", background: "var(--soft)" }} />
              <div className="tb-row"><span className="tb-muted" style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{name} · click the image to pick any colour</span><button type="button" className="tb-btn is-ghost is-sm" onClick={() => input.current?.click()}>Change image</button></div>
            </>
          )}
          <input ref={input} type="file" hidden accept="image/*" onChange={e => { take(e.target.files); e.target.value = ""; }} />
          <label className="tb-field" style={{ maxWidth: 320 }}><span>Number of colours: {k}</span><input type="range" min={3} max={12} value={k} onChange={e => setK(+e.target.value)} /></label>
          {error && <p className="tb-err" role="alert">{error}</p>}
          {picked && (
            <div className="tb-item"><div className="tb-row"><span style={{ width: 44, height: 44, borderRadius: 12, background: picked.hex, border: "1px solid var(--line)", flex: "none" }} /><div><b>{picked.hex}</b><div className="tb-muted">{rgbStr(picked.rgb)} · {hslStr(picked.rgb)}</div></div><div className="tb-acts"><button type="button" className="tb-btn is-sm" onClick={() => copy(picked.hex)}>Copy HEX</button><button type="button" className="tb-btn is-ghost is-sm" onClick={() => { if (!sw.some(s => s.hex === picked.hex)) setSw(l => [...l, { ...picked, share: 0 }]); }}>Add to palette</button></div></div></div>
          )}
        </div>

        <div className="tb-card tb-stack">
          <div className="tb-row"><h3 style={{ margin: 0 }}>Palette</h3>{msg && <span className="tb-ok" role="status">{msg}</span>}</div>
          {!sw.length ? <p className="tb-muted">The main colours will appear here, biggest share first.</p> : (
            <>
              <div style={{ display: "flex", height: 54, borderRadius: 14, overflow: "hidden", border: "1px solid var(--line)" }} aria-hidden>{sw.map(s => <div key={s.hex} style={{ background: s.hex, flexGrow: Math.max(s.share, 0.03) * 100, flexBasis: 0 }} />)}</div>
              <div className="cx-list">
                {sw.map(s => { const hsl = toHsl(s.rgb); return (
                  <div className="cx-row" key={s.hex}>
                    <button type="button" className="cx-chip" style={{ background: s.hex, color: readable(s.rgb) }} onClick={() => copy(s.hex)} aria-label={`Copy ${s.hex}`}>{s.hex}</button>
                    <div style={{ minWidth: 0 }}><b>{nameOf(hsl)}</b>{s.share > 0 && <span className="tb-muted"> · {Math.round(s.share * 100)}%</span>}<div className="tb-muted" style={{ fontSize: 12.5 }}>{rgbStr(s.rgb)} · {hslStr(s.rgb)}</div></div>
                    <div className="tb-acts"><button type="button" className="tb-btn is-ghost is-sm" onClick={() => copy(rgbStr(s.rgb))}>RGB</button><button type="button" className="tb-btn is-ghost is-sm" onClick={() => copy(hslStr(s.rgb))}>HSL</button></div>
                  </div>); })}
              </div>
              <div className="tb-label">Export</div>
              <div className="tb-row">
                <button type="button" className="tb-btn is-sm" onClick={() => copy(sw.map(s => s.hex).join(", "))}>Copy HEX list</button>
                <button type="button" className="tb-btn is-ghost is-sm" onClick={() => copy(css)}>Copy CSS variables</button>
                <button type="button" className="tb-btn is-ghost is-sm" onClick={() => copy(tw)}>Copy Tailwind</button>
                <button type="button" className="tb-btn is-ghost is-sm" onClick={() => save(new Blob([json], { type: "application/json" }), "palette.json")}>Download JSON</button>
                <button type="button" className="tb-btn is-ghost is-sm" onClick={() => save(new Blob([css], { type: "text/css" }), "palette.css")}>Download CSS</button>
                <button type="button" className="tb-btn is-ghost is-sm" onClick={png}>Download PNG</button>
              </div>
            </>
          )}
        </div>
      </div>
    </ToolShell>
  );
}
