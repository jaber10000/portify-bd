"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { encodeQr, qrCanvas, qrSvg, type Ecc, type QrCode } from "@/lib/toolbox/qr";
import { loadPortfolios } from "@/lib/portfolio";
import ToolShell from "./tool-shell";

type Kind = "portfolio" | "cv" | "social" | "whatsapp" | "wifi" | "email" | "phone" | "text";
const KINDS: { id: Kind; label: string; hint: string }[] = [
  { id: "portfolio", label: "Portfolio", hint: "Link to your site" },
  { id: "cv", label: "CV", hint: "Link to your PDF" },
  { id: "social", label: "Social", hint: "Profile on a network" },
  { id: "whatsapp", label: "WhatsApp", hint: "Open a chat" },
  { id: "wifi", label: "Wi-Fi", hint: "Join a network" },
  { id: "email", label: "Email", hint: "Start an email" },
  { id: "phone", label: "Phone", hint: "Call a number" },
  { id: "text", label: "Text", hint: "Any text" },
];
const NETWORKS: Record<string, { label: string; base: string }> = {
  github: { label: "GitHub", base: "https://github.com/" }, linkedin: { label: "LinkedIn", base: "https://www.linkedin.com/in/" },
  facebook: { label: "Facebook", base: "https://facebook.com/" }, instagram: { label: "Instagram", base: "https://instagram.com/" },
  x: { label: "X", base: "https://x.com/" }, behance: { label: "Behance", base: "https://www.behance.net/" }, dribbble: { label: "Dribbble", base: "https://dribbble.com/" },
  youtube: { label: "YouTube", base: "https://youtube.com/@" }, telegram: { label: "Telegram", base: "https://t.me/" },
};
const httpsUrl = (v: string) => { const t = v.trim(); if (!t) return ""; return /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`; };
const wifiEsc = (v: string) => v.replace(/([\\;,":])/g, "\\$1");

function lum(hex: string) { const n = parseInt(hex.slice(1), 16), f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); }
const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

export default function QrTool({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const [kind, setKind] = useState<Kind>("portfolio");
  const [url, setUrl] = useState(""), [network, setNetwork] = useState("github"), [handle, setHandle] = useState("");
  const [phone, setPhone] = useState(""), [wa, setWa] = useState("");
  const [ssid, setSsid] = useState(""), [pass, setPass] = useState(""), [sec, setSec] = useState("WPA"), [hidden, setHidden] = useState(false);
  const [to, setTo] = useState(""), [subject, setSubject] = useState(""), [body, setBody] = useState(""), [free, setFree] = useState("");
  const [utm, setUtm] = useState(false), [utmSource, setUtmSource] = useState("qr"), [utmMedium, setUtmMedium] = useState("offline"), [utmCampaign, setUtmCampaign] = useState("");
  const [ecc, setEcc] = useState<Ecc>("M"), [size, setSize] = useState(768), [border, setBorder] = useState(2), [dots, setDots] = useState<"square" | "round">("square");
  const [dark, setDark] = useState("#111827"), [light, setLight] = useState("#ffffff"), [clear, setClear] = useState(false);
  const [mine, setMine] = useState<{ name: string; url: string }[]>([]);
  const [msg, setMsg] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    try {
      const o = window.location.origin;
      setMine(loadPortfolios(userId).filter(p => p.slug).map(p => ({ name: p.fullName || p.slug || "Portfolio", url: `${o}/p/${p.slug}` })));
    } catch { /* no portfolios */ }
  }, [userId]);

  const content = useMemo(() => {
    let out = "";
    if (kind === "portfolio" || kind === "cv") out = httpsUrl(url);
    else if (kind === "social") { const h = handle.trim(); out = /^https?:\/\//i.test(h) ? h : h ? NETWORKS[network].base + h.replace(/^@/, "") : ""; }
    else if (kind === "whatsapp") { const d = wa.replace(/[^\d]/g, ""); out = d ? `https://wa.me/${d}${body ? `?text=${encodeURIComponent(body)}` : ""}` : ""; }
    else if (kind === "wifi") out = ssid ? `WIFI:T:${sec === "nopass" ? "nopass" : sec};S:${wifiEsc(ssid)};${sec === "nopass" ? "" : `P:${wifiEsc(pass)};`}${hidden ? "H:true;" : ""};` : "";
    else if (kind === "email") out = to ? `mailto:${to.trim()}${subject || body ? `?${[subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`].filter(Boolean).join("&")}` : ""}` : "";
    else if (kind === "phone") out = phone.trim() ? `tel:${phone.replace(/[^\d+]/g, "")}` : "";
    else out = free;
    if (utm && /^https?:\/\//i.test(out)) { try { const u = new URL(out); if (utmSource) u.searchParams.set("utm_source", utmSource); if (utmMedium) u.searchParams.set("utm_medium", utmMedium); if (utmCampaign) u.searchParams.set("utm_campaign", utmCampaign); out = u.toString(); } catch { /* keep as typed */ } }
    return out;
  }, [kind, url, network, handle, wa, body, ssid, pass, sec, hidden, to, subject, phone, free, utm, utmSource, utmMedium, utmCampaign]);

  const result = useMemo<{ qr: QrCode | null; error: string }>(() => {
    if (!content) return { qr: null, error: "" };
    try { return { qr: encodeQr(content, ecc), error: "" }; } catch (e) { return { qr: null, error: e instanceof Error ? e.message : "Could not make a QR code." }; }
  }, [content, ecc]);
  const style = { dark, light, border, dots, transparent: clear };
  useEffect(() => { if (result.qr && canvas.current) qrCanvas(result.qr, canvas.current, 320, style); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [result.qr, dark, light, border, dots, clear]);

  const ratio = contrast(dark, light), weak = ratio < 3.5 || lum(dark) > lum(light);
  const flash = (t: string) => { setMsg(t); window.setTimeout(() => setMsg(""), 2200); };
  function save(blob: Blob, name: string) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); }
  function png() {
    if (!result.qr) return; const c = document.createElement("canvas"); qrCanvas(result.qr, c, size, style);
    c.toBlob(b => { if (b) { save(b, "qr-code.png"); flash("PNG downloaded"); } }, "image/png");
  }
  function svg() { if (!result.qr) return; save(new Blob([qrSvg(result.qr, size, style)], { type: "image/svg+xml" }), "qr-code.svg"); flash("SVG downloaded"); }
  async function copyImg() {
    if (!result.qr) return; const c = document.createElement("canvas"); qrCanvas(result.qr, c, size, style);
    try { const b: Blob = await new Promise((res, rej) => c.toBlob(x => (x ? res(x) : rej()), "image/png")); await navigator.clipboard.write([new ClipboardItem({ "image/png": b })]); flash("Image copied"); } catch { flash("Copy is not allowed here. Use Download PNG."); }
  }
  async function copyText() { try { await navigator.clipboard.writeText(content); flash("Link copied"); } catch { flash("Copy is not allowed here."); } }

  return (
    <ToolShell tool="qr" isAdmin={isAdmin}>
      <div className="tb-two">
        <div className="tb-stack">
          <div className="tb-card">
            <h2>What should the QR code open?</h2>
            <div className="tb-presets" role="radiogroup" aria-label="QR type">
              {KINDS.map(k => <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} className={`tb-preset ${kind === k.id ? "is-on" : ""}`} onClick={() => setKind(k.id)}>{k.label}<small>{k.hint}</small></button>)}
            </div>
            <div className="tb-stack" style={{ marginTop: 16 }}>
              {(kind === "portfolio" || kind === "cv") && <>
                <label className="tb-field"><span>{kind === "cv" ? "Link to your CV (PDF or page)" : "Portfolio link"}</span><input type="text" inputMode="url" value={url} onChange={e => setUrl(e.target.value)} placeholder={kind === "cv" ? "drive.google.com/…/my-cv.pdf" : "yourname.com"} /></label>
                {kind === "portfolio" && mine.length > 0 && <div className="tb-row">{mine.map(m => <button key={m.url} type="button" className="tb-btn is-ghost is-sm" onClick={() => setUrl(m.url)}>Use {m.name}</button>)}</div>}
              </>}
              {kind === "social" && <div className="tb-row">
                <label className="tb-field" style={{ maxWidth: 170 }}><span>Network</span><select value={network} onChange={e => setNetwork(e.target.value)}>{Object.entries(NETWORKS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
                <label className="tb-field"><span>Username or full link</span><input type="text" value={handle} onChange={e => setHandle(e.target.value)} placeholder="yourname" /></label>
              </div>}
              {kind === "whatsapp" && <>
                <label className="tb-field"><span>Phone number with country code</span><input type="text" inputMode="tel" value={wa} onChange={e => setWa(e.target.value)} placeholder="8801XXXXXXXXX" /></label>
                <label className="tb-field"><span>First message (optional)</span><input type="text" value={body} onChange={e => setBody(e.target.value)} placeholder="Hi! I saw your portfolio." /></label>
              </>}
              {kind === "wifi" && <>
                <label className="tb-field"><span>Network name</span><input type="text" value={ssid} onChange={e => setSsid(e.target.value)} /></label>
                <div className="tb-row">
                  <label className="tb-field"><span>Security</span><select value={sec} onChange={e => setSec(e.target.value)}><option value="WPA">WPA / WPA2 / WPA3</option><option value="WEP">WEP</option><option value="nopass">No password</option></select></label>
                  {sec !== "nopass" && <label className="tb-field"><span>Password</span><input type="text" value={pass} onChange={e => setPass(e.target.value)} /></label>}
                </div>
                <label className="tb-row" style={{ fontSize: 13 }}><input type="checkbox" checked={hidden} onChange={e => setHidden(e.target.checked)} /> Hidden network</label>
              </>}
              {kind === "email" && <>
                <label className="tb-field"><span>Send to</span><input type="email" value={to} onChange={e => setTo(e.target.value)} placeholder="hello@example.com" /></label>
                <label className="tb-field"><span>Subject (optional)</span><input type="text" value={subject} onChange={e => setSubject(e.target.value)} /></label>
                <label className="tb-field"><span>Message (optional)</span><textarea value={body} onChange={e => setBody(e.target.value)} /></label>
              </>}
              {kind === "phone" && <label className="tb-field"><span>Phone number</span><input type="text" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+8801XXXXXXXXX" /></label>}
              {kind === "text" && <label className="tb-field"><span>Text</span><textarea value={free} onChange={e => setFree(e.target.value)} placeholder="Anything you want people to read when they scan" /></label>}
              {(kind === "portfolio" || kind === "cv" || kind === "social") && <>
                <label className="tb-row" style={{ fontSize: 13 }}><input type="checkbox" checked={utm} onChange={e => setUtm(e.target.checked)} /> Add campaign tags to see scans in analytics</label>
                {utm && <div className="tb-row">
                  <label className="tb-field"><span>Source</span><input type="text" value={utmSource} onChange={e => setUtmSource(e.target.value)} /></label>
                  <label className="tb-field"><span>Medium</span><input type="text" value={utmMedium} onChange={e => setUtmMedium(e.target.value)} /></label>
                  <label className="tb-field"><span>Campaign</span><input type="text" value={utmCampaign} onChange={e => setUtmCampaign(e.target.value)} placeholder="business-card" /></label>
                </div>}
              </>}
            </div>
          </div>
          <div className="tb-card">
            <h2>Look</h2>
            <div className="tb-stack">
              <div className="tb-row">
                <label className="tb-field"><span>QR colour</span><input type="color" value={dark} onChange={e => setDark(e.target.value)} /></label>
                <label className="tb-field"><span>Background</span><input type="color" value={light} onChange={e => setLight(e.target.value)} disabled={clear} /></label>
                <label className="tb-field"><span>Shape</span><select value={dots} onChange={e => setDots(e.target.value as "square" | "round")}><option value="square">Squares</option><option value="round">Dots</option></select></label>
                <label className="tb-field"><span>Error correction</span><select value={ecc} onChange={e => setEcc(e.target.value as Ecc)}><option value="L">Low (smallest)</option><option value="M">Medium</option><option value="Q">Quartile</option><option value="H">High (most reliable)</option></select></label>
              </div>
              <div className="tb-row">
                <label className="tb-field"><span>Download size: {size}px</span><input type="range" min={256} max={2048} step={64} value={size} onChange={e => setSize(+e.target.value)} /></label>
                <label className="tb-field"><span>Quiet border: {border}</span><input type="range" min={1} max={8} value={border} onChange={e => setBorder(+e.target.value)} /></label>
              </div>
              <label className="tb-row" style={{ fontSize: 13 }}><input type="checkbox" checked={clear} onChange={e => setClear(e.target.checked)} /> Transparent background (PNG and SVG)</label>
              {weak && !clear && <p className="tb-err">Low contrast. Use a dark QR colour on a light background so phones can scan it.</p>}
            </div>
          </div>
        </div>
        <div className="tb-card" style={{ position: "sticky", top: 16 }}>
          <h2>Your QR code</h2>
          <div className="tb-qr-stage">
            {result.qr ? <canvas ref={canvas} width={320} height={320} aria-label="QR code preview" /> : <p className="tb-muted" style={{ textAlign: "center", maxWidth: 240 }}>{result.error || "Fill in the details on the left and your QR code appears here."}</p>}
          </div>
          {result.error && <p className="tb-err" style={{ marginTop: 10 }}>{result.error}</p>}
          {result.qr && <p className="tb-muted" style={{ marginTop: 10, wordBreak: "break-all" }}>{content.length > 140 ? `${content.slice(0, 140)}…` : content}</p>}
          <div className="tb-row" style={{ marginTop: 14 }}>
            <button type="button" className="tb-btn" disabled={!result.qr} onClick={png}>Download PNG</button>
            <button type="button" className="tb-btn is-ghost" disabled={!result.qr} onClick={svg}>Download SVG</button>
            <button type="button" className="tb-btn is-ghost" disabled={!result.qr} onClick={copyImg}>Copy image</button>
            <button type="button" className="tb-btn is-ghost" disabled={!content} onClick={copyText}>Copy link</button>
          </div>
          <p className="tb-ok" role="status" style={{ minHeight: 20, marginTop: 8 }}>{msg}</p>
          <p className="tb-muted">Made in your browser. Nothing you type here is sent to a server. Test the code with your phone before you print it.</p>
        </div>
      </div>
    </ToolShell>
  );
}
