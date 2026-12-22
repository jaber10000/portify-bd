"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import Link from "next/link";
import SiteView, { type EditApi } from "./site";
import { SITE_CSS } from "./site-css";
import { SiteStyles, TemplateThumb } from "./template-gallery";
import { DESIGNS, applyDesign, designOf, resolveDesign, sampleSite } from "./designs";
import {
  ACCENTS, FONTS, ITEM_FIELDS, KINDS, KIND_HINT, KIND_ICON, LABELS, SOCIAL_LABEL, VARIANTS, blankItem, fontsHref, itemsFromBody, makeSection, normalizeSite, slug, uid,
  type Item, type Kind, type Section, type Site, type Socials,
} from "./model";

const KEY = (u: string) => `portifyWebsitePortfolioDraft:v3:${u}`;
const KEY_V2 = (u: string) => `portifyWebsitePortfolioDraft:v2:${u}`;
const PUB = (u: string) => `portifyWebsitePublished:${u}`;
type Snap = { site: Site; sel: string | null };

/** Shrinks big photos so the draft fits in browser storage. */
async function readImage(file: File, max = 1600): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  if (file.size > 12 * 1024 * 1024) throw new Error("Please choose an image under 12 MB.");
  const url = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Could not read the file.")); r.readAsDataURL(file); });
  if (file.type === "image/svg+xml" || file.type === "image/gif") return url;
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Could not open the image.")); i.src = url; });
  const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/webp", 0.84);
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div className="wb-opts">{options.map(([v, l]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}</div>;
}
function F({ label, children }: { label: string; children: React.ReactNode }) { return <label className="wb-field">{label}{children}</label>; }
function Img({ value, onChange, onError, label = "Upload image" }: { value?: string; onChange: (v: string | undefined) => void; onError: (m: string) => void; label?: string }) {
  return (
    <div className="wb-field">
      {value && <img className="wb-thumbimg" src={value} alt="" />}
      <label className="wb-up">{value ? "Replace image" : label}<input type="file" accept="image/*" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { onChange(await readImage(f)); } catch (x) { onError((x as Error).message); } }} /></label>
      {value && <button type="button" className="wb-btn" onClick={() => onChange(undefined)}>Remove image</button>}
    </div>
  );
}

export default function WebsitePortfolioBuilder({ userId }: { userId: string }) {
  const [site, setSite] = useState<Site>(() => sampleSite("classic"));
  const [ready, setReady] = useState(false);
  const [start, setStart] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [left, setLeft] = useState<"layers" | "add" | "designs">("layers");
  const [right, setRight] = useState<"content" | "style" | "site">("content");
  const [device, setDevice] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [preview, setPreview] = useState(false);
  const [saved, setSaved] = useState(true);
  const [toast, setToast] = useState("");
  const [drag, setDrag] = useState<{ from: string | null; over: string | null }>({ from: null, over: null });
  const [inspector, setInspector] = useState(false);
  const stage = useRef<HTMLDivElement>(null); const [avail, setAvail] = useState(1000);
  useEffect(() => { const el = stage.current; if (!el) return; const fit = () => setAvail(el.clientWidth - 44); fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect(); }, [ready, preview]);
  const past = useRef<Snap[]>([]); const future = useRef<Snap[]>([]); const lastKey = useRef(""); const lastAt = useRef(0); const [, bump] = useState(0);
  const siteRef = useRef(site); siteRef.current = site; const selRef = useRef(sel); selRef.current = sel;
  const say = useCallback((m: string) => { setToast(m); window.setTimeout(() => setToast(t => (t === m ? "" : t)), 2600); }, []);

  /* load */
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("template"); const wanted = resolveDesign(q);
    let loaded: Site | null = null;
    try { const raw = localStorage.getItem(KEY(userId)) || localStorage.getItem(KEY_V2(userId)); if (raw) loaded = normalizeSite(JSON.parse(raw)); } catch { /* ignore broken draft */ }
    let next = loaded, sayMsg = "";
    if (wanted) { if (loaded) { next = applyDesign(loaded, wanted); sayMsg = `${designOf(wanted).name} design applied to your content.`; } else next = sampleSite(wanted); }
    else if (!loaded) setStart(true);
    if (next) { setSite(next); setSel(next.sections[0]?.id ?? null); }
    else setSel(siteRef.current.sections[0]?.id ?? null);
    if (sayMsg) say(sayMsg);
    setReady(true);
  }, [userId, say]);
  /* autosave */
  useEffect(() => {
    if (!ready || start) return; setSaved(false);
    const t = window.setTimeout(() => { try { localStorage.setItem(KEY(userId), JSON.stringify(site)); setSaved(true); } catch { setSaved(false); say("Browser storage is full. Remove a large image or export a backup."); } }, 500);
    return () => window.clearTimeout(t);
  }, [site, ready, start, userId, say]);

  /* history */
  const commit = useCallback((next: Site, key = "") => {
    const now = Date.now();
    if (!(key && key === lastKey.current && now - lastAt.current < 900)) { past.current.push({ site: siteRef.current, sel: selRef.current }); if (past.current.length > 60) past.current.shift(); }
    lastKey.current = key; lastAt.current = now; future.current = []; setSite(next); bump(n => n + 1);
  }, []);
  const undo = useCallback(() => { const p = past.current.pop(); if (!p) return; future.current.push({ site: siteRef.current, sel: selRef.current }); setSite(p.site); setSel(p.sel); lastKey.current = ""; bump(n => n + 1); }, []);
  const redo = useCallback(() => { const n = future.current.pop(); if (!n) return; past.current.push({ site: siteRef.current, sel: selRef.current }); setSite(n.site); setSel(n.sel); lastKey.current = ""; bump(x => x + 1); }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement; if (el.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(el.tagName)) return;
      if (!(e.metaKey || e.ctrlKey)) return; const key = e.key.toLowerCase();
      if (key === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (key === "y") { e.preventDefault(); redo(); } else if (key === "s") { e.preventDefault(); try { localStorage.setItem(KEY(userId), JSON.stringify(siteRef.current)); say("Saved"); } catch { /* handled by autosave */ } }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [undo, redo, userId, say]);

  /* editing helpers */
  const patchSite = useCallback((p: Partial<Site>, key = "") => commit({ ...siteRef.current, ...p }, key || `site:${Object.keys(p).join()}`), [commit]);
  const patchSection = useCallback((id: string, p: Partial<Section>, key = "") => commit({ ...siteRef.current, sections: siteRef.current.sections.map(s => s.id === id ? { ...s, ...p } : s) }, key || `${id}:${Object.keys(p).join()}`), [commit]);
  const patchItem = useCallback((sid: string, iid: string, p: Partial<Item>) => commit({ ...siteRef.current, sections: siteRef.current.sections.map(s => s.id === sid ? { ...s, items: s.items.map(i => i.id === iid ? { ...i, ...p } : i) } : s) }, `${iid}:${Object.keys(p).join()}`), [commit]);
  const section = site.sections.find(s => s.id === sel) || null;
  const idx = section ? site.sections.findIndex(s => s.id === section.id) : -1;
  function move(id: string, dir: -1 | 1) { const a = [...site.sections]; const i = a.findIndex(s => s.id === id), j = i + dir; if (i < 0 || j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; commit({ ...site, sections: a }); }
  function reorder(from: string, to: string) { if (from === to) return; const a = [...site.sections]; const i = a.findIndex(s => s.id === from), j = a.findIndex(s => s.id === to); if (i < 0 || j < 0) return; const [x] = a.splice(i, 1); a.splice(j, 0, x); commit({ ...site, sections: a }); }
  function dup(id: string) { const i = site.sections.findIndex(s => s.id === id); if (i < 0) return; const o = site.sections[i]; const c = { ...o, id: uid(o.kind), title: `${o.title} (copy)`, items: o.items.map(x => ({ ...x, id: uid("it") })) }; const a = [...site.sections]; a.splice(i + 1, 0, c); commit({ ...site, sections: a }); setSel(c.id); }
  function remove(id: string) { const a = site.sections.filter(s => s.id !== id); commit({ ...site, sections: a }); if (sel === id) setSel(a[Math.min(idx, a.length - 1)]?.id ?? null); say("Section removed. Press Ctrl+Z to undo."); }
  function add(kind: Kind) {
    const starter: Partial<Record<Kind, Partial<Section>>> = {
      projects: { items: [blankItem({ title: "Project name", subtitle: "Your role", text: "What you built and the result." })] }, skills: { items: ["Skill one", "Skill two", "Skill three"].map(t => blankItem({ title: t })) },
      experience: { items: [blankItem({ title: "Your role", subtitle: "Company", meta: "2024 – Now", text: "What you did here." })] }, education: { items: [blankItem({ title: "Your degree", subtitle: "School", meta: "2020 – 2024" })] },
      services: { items: [blankItem({ title: "Service name", text: "What the client gets.", meta: "From $100" })] }, testimonials: { items: [blankItem({ text: "A kind sentence about working with you.", title: "Client name", subtitle: "Role, company" })] },
      stats: { items: [blankItem({ title: "10+", text: "Projects" }), blankItem({ title: "5", text: "Years" }), blankItem({ title: "99%", text: "Happy clients" })] }, gallery: { items: [blankItem({ title: "Caption" }), blankItem({ title: "Caption" }), blankItem({ title: "Caption" })] },
      about: { body: "Tell people who you are and what you care about." }, cta: { body: "One clear sentence inviting people to act." }, contact: { body: "The best way to reach me is email.", variant: "form" }, hero: { body: "A sentence about what you do." },
    };
    const s = makeSection(kind, starter[kind]); const a = [...site.sections]; a.splice(idx >= 0 ? idx + 1 : a.length, 0, s); commit({ ...site, sections: a }); setSel(s.id); setRight("content"); say(`${LABELS[kind]} added`);
  }
  const addItem = (s: Section) => patchSection(s.id, { items: [...s.items, blankItem()] }, `add:${s.items.length}`);
  const moveItem = (s: Section, i: number, d: -1 | 1) => { const a = [...s.items]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; patchSection(s.id, { items: a }, `mv:${i}:${j}`); };
  const dropImage = useCallback(async (sid: string, file: File) => { try { patchSection(sid, { image: await readImage(file), imageSide: siteRef.current.sections.find(s => s.id === sid)?.imageSide === "none" ? "right" : undefined } as Partial<Section>); setSel(sid); } catch (x) { say((x as Error).message); } }, [patchSection, say]);
  const ed: EditApi = useMemo(() => ({ selected: sel, select: id => { setSel(id); setRight("content"); }, section: (id, p) => patchSection(id, p), item: patchItem, site: p => patchSite(p), dropImage }), [sel, patchSection, patchItem, patchSite, dropImage]);

  /* design switching */
  function chooseDesign(id: string, withSample: boolean) {
    if (withSample && !confirm("Replace all your content with this design's sample content?")) return;
    const next = withSample ? sampleSite(id) : applyDesign(site, id); commit(next); setSel(next.sections[0]?.id ?? null); setStart(false); say(withSample ? "Sample content loaded" : `${designOf(id).name} design applied`);
  }

  /* fonts for canvas */
  const fonts = useMemo(() => [site.font], [site.font]);

  /* export */
  function buildHtml(): string {
    const host = document.createElement("div"); host.style.cssText = "position:fixed;left:-99999px;top:0;width:1200px"; document.body.appendChild(host);
    const root = createRoot(host); flushSync(() => root.render(<SiteView site={site} />)); const markup = host.innerHTML; root.unmount(); host.remove();
    const title = site.seoTitle || `${site.name} — ${site.role}`; const desc = site.seoDescription || site.sections.find(s => s.kind === "hero")?.body || site.role; const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta name="theme-color" content="${esc(site.accent)}"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="${fontsHref(site.font)}"><style>html{scroll-behavior:smooth}body{margin:0}${SITE_CSS}</style></head><body>${markup}</body></html>`;
  }
  function download(name: string, data: string, type: string) { const url = URL.createObjectURL(new Blob([data], { type })); const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url); }
  const exportHtml = () => { download(`${slug(site.name)}-portfolio.html`, buildHtml(), "text/html;charset=utf-8"); say("Website downloaded. Upload it to any host to publish."); };
  const exportJson = () => { download(`${slug(site.name)}-portfolio-backup.json`, JSON.stringify(site, null, 2), "application/json"); say("Backup downloaded"); };
  function importJson(file?: File) { if (!file) return; const r = new FileReader(); r.onload = () => { try { const n = normalizeSite(JSON.parse(String(r.result))); if (!n) throw new Error("bad"); commit(n); setSel(n.sections[0]?.id ?? null); say("Backup restored"); } catch { say("That file is not a portfolio backup."); } }; r.readAsText(file); }
  function publish() { try { localStorage.setItem(PUB(userId), JSON.stringify({ ...site, publishedAt: new Date().toISOString() })); say("Publish-ready copy saved. Download the HTML to put it online."); } catch { say("Could not save a publish copy: storage is full."); } }

  const frame = device === "mobile" ? 390 : device === "tablet" ? 780 : 1240;
  const zoom = Math.max(0.4, Math.min(1, avail / frame));
  const sectionTitle = (s: Section) => s.kind === "hero" ? (s.title || "Hero").slice(0, 28) : (s.title || LABELS[s.kind]);

  /* ───────── inspector pieces ───────── */
  const content = section && (() => {
    const s = section, spec = ITEM_FIELDS[s.kind];
    return <>
      <p className="wb-label">Text</p>
      <F label={s.kind === "hero" ? "Headline" : "Title"}><input value={s.title} onChange={e => patchSection(s.id, { title: e.target.value })} /></F>
      {s.kind !== "hero" && <F label="Small label above title (optional)"><input value={s.eyebrow} onChange={e => patchSection(s.id, { eyebrow: e.target.value })} /></F>}
      {s.kind !== "stats" && <F label={s.kind === "hero" ? "Intro sentence" : "Intro text"}><textarea value={s.body} onChange={e => patchSection(s.id, { body: e.target.value })} /></F>}
      {(s.kind === "hero" || s.kind === "cta") && <><F label="Button text"><input value={s.ctaLabel} onChange={e => patchSection(s.id, { ctaLabel: e.target.value })} /></F><F label="Button link (blank = email you)"><input value={s.ctaLink} placeholder="https://" onChange={e => patchSection(s.id, { ctaLink: e.target.value })} /></F></>}
      <p className="wb-label">Navigation</p>
      <label className="wb-row" style={{ marginBottom: 10, fontSize: 12, fontWeight: 700 }}><input type="checkbox" checked={s.showInNav} onChange={e => patchSection(s.id, { showInNav: e.target.checked })} /> Show in the top menu</label>
      {s.showInNav && <F label="Menu label"><input value={s.nav} onChange={e => patchSection(s.id, { nav: e.target.value })} /></F>}
      {(s.kind === "hero" || s.kind === "about") && <>
        <p className="wb-label">Photo</p>
        <Img value={s.image} onChange={v => patchSection(s.id, { image: v, imageSide: v && s.imageSide === "none" ? "right" : s.imageSide })} onError={say} label={s.kind === "hero" ? "Upload a hero photo" : "Upload a photo"} />
        {s.image && <>
          {s.kind === "about" && <F label="Photo position"><Seg value={s.imageSide} onChange={v => patchSection(s.id, { imageSide: v })} options={[["left", "Left"], ["right", "Right"], ["top", "Above"], ["none", "Hide"]]} /></F>}
          <F label="Fit"><Seg value={s.imageFit} onChange={v => patchSection(s.id, { imageFit: v })} options={[["cover", "Fill"], ["contain", "Whole image"]]} /></F>
          <F label={`Zoom ${s.imageZoom.toFixed(2)}×`}><input type="range" min={1} max={3} step={0.05} value={s.imageZoom} onChange={e => patchSection(s.id, { imageZoom: Number(e.target.value) })} /></F>
          <F label={`Focus left–right ${s.imageX}%`}><input type="range" min={0} max={100} value={s.imageX} onChange={e => patchSection(s.id, { imageX: Number(e.target.value) })} /></F>
          <F label={`Focus up–down ${s.imageY}%`}><input type="range" min={0} max={100} value={s.imageY} onChange={e => patchSection(s.id, { imageY: Number(e.target.value) })} /></F>
          {s.kind === "about" && <><F label={`Height ${s.imageHeight}px`}><input type="range" min={160} max={640} step={10} value={s.imageHeight} onChange={e => patchSection(s.id, { imageHeight: Number(e.target.value) })} /></F><F label="Shape"><Seg value={s.imageShape} onChange={v => patchSection(s.id, { imageShape: v })} options={[["soft", "Rounded"], ["circle", "Circle"], ["square", "Square"]]} /></F></>}
        </>}
        {s.kind === "hero" && <p style={{ fontSize: 11, color: "var(--fg-3)" }}>No hero photo? Your profile photo from the Site tab is used.</p>}
      </>}
      {spec && <>
        <p className="wb-label">{LABELS[s.kind]} ({s.items.length})</p>
        {s.kind === "skills" && <F label="Quick add (comma separated)"><input placeholder="Figma, React, Branding" onKeyDown={e => { if (e.key === "Enter") { const v = e.currentTarget.value; e.currentTarget.value = ""; const n = itemsFromBody("skills", v); if (n.length) patchSection(s.id, { items: [...s.items, ...n] }); } }} /></F>}
        {s.items.map((it, i) => (
          <details className="wb-item" key={it.id} open={s.items.length <= 3 && i === 0}>
            <summary><span>{it.title || it.text.slice(0, 30) || `${spec.noun} ${i + 1}`}</span>
              <button type="button" className="wb-mini" aria-label="Move up" disabled={i === 0} onClick={e => { e.preventDefault(); moveItem(s, i, -1); }}>↑</button>
              <button type="button" className="wb-mini" aria-label="Move down" disabled={i === s.items.length - 1} onClick={e => { e.preventDefault(); moveItem(s, i, 1); }}>↓</button>
              <button type="button" className="wb-mini danger" aria-label="Delete" onClick={e => { e.preventDefault(); patchSection(s.id, { items: s.items.filter(x => x.id !== it.id) }); }}>✕</button></summary>
            <div>{spec.fields.map(f => f.kind === "image"
              ? <Img key={f.key} value={it.image} label={f.label} onChange={v => patchItem(s.id, it.id, { image: v })} onError={say} />
              : <F key={f.key} label={f.label}>{f.kind === "area" ? <textarea value={String(it[f.key] || "")} onChange={e => patchItem(s.id, it.id, { [f.key]: e.target.value })} /> : <input value={String(it[f.key] || "")} placeholder={f.kind === "link" ? "https://" : ""} onChange={e => patchItem(s.id, it.id, { [f.key]: e.target.value })} />}</F>)}</div>
          </details>))}
        <button type="button" className="wb-btn" style={{ width: "100%", justifyContent: "center" }} onClick={() => addItem(s)}>＋ Add {spec.noun}</button>
      </>}
      {s.kind === "contact" && <p style={{ marginTop: 14, fontSize: 12, color: "var(--fg-3)" }}>Email, phone, location and social links come from the <button type="button" style={{ fontWeight: 800, color: "var(--color-brand-600)" }} onClick={() => setRight("site")}>Site tab</button>.</p>}
    </>;
  })();

  const style = section && (() => {
    const s = section, v = VARIANTS[s.kind];
    return <>
      {v.length > 1 && <><p className="wb-label">Layout</p><Seg value={s.variant} onChange={x => patchSection(s.id, { variant: x })} options={v.map(o => [o.id, o.label] as [string, string])} /></>}
      <p className="wb-label">Alignment</p><Seg value={s.align} onChange={x => patchSection(s.id, { align: x })} options={[["left", "Left"], ["center", "Center"], ["right", "Right"]]} />
      <p className="wb-label">Background</p>
      <Seg value={s.tone} onChange={x => patchSection(s.id, { tone: x })} options={[["default", "Page"], ["alt", "Soft"], ["accent", "Accent"], ["dark", "Dark"], ["custom", "Custom"]]} />
      {s.tone === "custom" && <div className="wb-row" style={{ marginTop: 12 }}><F label="Background"><input type="color" value={s.background} onChange={e => patchSection(s.id, { background: e.target.value })} /></F><F label="Text"><input type="color" value={s.textColor} onChange={e => patchSection(s.id, { textColor: e.target.value })} /></F></div>}
      <p className="wb-label">Spacing</p><Seg value={s.space} onChange={x => patchSection(s.id, { space: x })} options={[["compact", "Tight"], ["normal", "Normal"], ["airy", "Roomy"]]} />
      <p className="wb-label">Visibility</p>
      <label className="wb-row" style={{ fontSize: 12, fontWeight: 700 }}><input type="checkbox" checked={s.visible} onChange={e => patchSection(s.id, { visible: e.target.checked })} /> Show this section on the website</label>
    </>;
  })();

  const siteTab = <>
    <p className="wb-label">You</p>
    <Img value={site.avatar} onChange={v => patchSite({ avatar: v })} onError={say} label="Upload your profile photo" />
    <F label="Name"><input value={site.name} onChange={e => patchSite({ name: e.target.value })} /></F>
    <F label="What you do"><input value={site.role} onChange={e => patchSite({ role: e.target.value })} /></F>
    <F label="Email (used for buttons and the form)"><input type="email" value={site.email} onChange={e => patchSite({ email: e.target.value })} /></F>
    <div className="wb-row"><F label="Phone"><input value={site.phone} onChange={e => patchSite({ phone: e.target.value })} /></F><F label="Location"><input value={site.location} onChange={e => patchSite({ location: e.target.value })} /></F></div>
    <p className="wb-label">Look</p>
    <F label="Design"><button type="button" className="wb-btn" onClick={() => setLeft("designs")}>{designOf(site.template).name} · change design</button></F>
    <F label="Accent colour"><div className="wb-sw">{ACCENTS.map(c => <button key={c} type="button" aria-label={c} aria-pressed={site.accent === c} style={{ background: c }} onClick={() => patchSite({ accent: c })} />)}<input type="color" aria-label="Custom colour" value={site.accent} onChange={e => patchSite({ accent: e.target.value })} /></div></F>
    <F label="Fonts"><select value={site.font} onChange={e => patchSite({ font: e.target.value })}>{Object.entries(FONTS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}</select></F>
    <F label="Light or dark"><Seg value={site.mode} onChange={v => patchSite({ mode: v })} options={[["light", "Light"], ["dark", "Dark"]]} /></F>
    <F label="Corners"><Seg value={site.radius} onChange={v => patchSite({ radius: v })} options={[["sharp", "Sharp"], ["soft", "Soft"], ["round", "Round"]]} /></F>
    <F label="Spacing"><Seg value={site.density} onChange={v => patchSite({ density: v })} options={[["compact", "Compact"], ["cozy", "Cozy"], ["airy", "Airy"]]} /></F>
    <F label="Content width"><Seg value={site.width} onChange={v => patchSite({ width: v })} options={[["narrow", "Narrow"], ["normal", "Normal"], ["wide", "Wide"]]} /></F>
    <label className="wb-row" style={{ fontSize: 12, fontWeight: 700, marginBottom: 12 }}><input type="checkbox" checked={site.animations} onChange={e => patchSite({ animations: e.target.checked })} /> Fade-in animation on the published site</label>
    <p className="wb-label">Links</p>
    {(Object.keys(site.socials) as (keyof Socials)[]).map(k => <F key={k} label={SOCIAL_LABEL[k]}><input value={site.socials[k]} placeholder={k === "website" ? "yoursite.com" : "username or full link"} onChange={e => patchSite({ socials: { ...site.socials, [k]: e.target.value } }, `soc:${k}`)} /></F>)}
    <p className="wb-label">Search and footer</p>
    <F label="Page title"><input value={site.seoTitle} placeholder={`${site.name} — ${site.role}`} onChange={e => patchSite({ seoTitle: e.target.value })} /></F>
    <F label="Search description"><textarea value={site.seoDescription} placeholder="One sentence people see in search results" onChange={e => patchSite({ seoDescription: e.target.value })} /></F>
    <F label="Footer text"><input value={site.footer} placeholder={`© ${new Date().getFullYear()} ${site.name}`} onChange={e => patchSite({ footer: e.target.value })} /></F>
    <p className="wb-label">Backup</p>
    <div className="wb-row" style={{ flexWrap: "wrap" }}><button type="button" className="wb-btn" onClick={exportJson}>Download backup</button><label className="wb-btn" style={{ cursor: "pointer" }}>Restore backup<input type="file" accept="application/json" hidden onChange={e => { importJson(e.target.files?.[0]); e.target.value = ""; }} /></label></div>
  </>;

  if (!ready) return <div className="wb" style={{ display: "grid", placeItems: "center" }}><p style={{ color: "var(--fg-3)" }}>Loading your website…</p></div>;

  if (preview) return (
    <div className="wb">
      <SiteStyles fonts={fonts} />
      <div className="wb-top"><div className="wb-name"><b>Preview</b><small>How visitors will see your site</small></div>
        <div className="wb-seg">{(["desktop", "tablet", "mobile"] as const).map(d => <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)}>{d}</button>)}</div>
        <button type="button" className="wb-btn dark" onClick={() => setPreview(false)}>← Back to editor</button></div>
      <div className="wb-stage" ref={stage}><div className="wb-canvas" style={{ width: frame, maxWidth: "none", zoom, margin: "0 auto" }}><SiteView site={site} top={0} /></div></div>
    </div>
  );

  return (
    <div className="wb">
      <SiteStyles fonts={fonts} />
      <div className="wb-top">
        <Link href="/dashboard" className="wb-btn" aria-label="Back to dashboard">←</Link>
        <div className="wb-name"><b>{site.name || "Untitled website"}</b><small>{designOf(site.template).name} design · {saved ? "All changes saved" : "Saving…"}</small></div>
        <button type="button" className="wb-btn" onClick={undo} disabled={!past.current.length} title="Undo (Ctrl+Z)">↶</button>
        <button type="button" className="wb-btn" onClick={redo} disabled={!future.current.length} title="Redo (Ctrl+Y)">↷</button>
        <div className="wb-seg">{(["desktop", "tablet", "mobile"] as const).map(d => <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)}>{d}</button>)}</div>
        <button type="button" className="wb-btn wb-narrow" onClick={() => setInspector(v => !v)}>Settings</button>
        <button type="button" className="wb-btn" onClick={() => setPreview(true)}>Preview</button>
        <button type="button" className="wb-btn dark" onClick={exportHtml}>Download website</button>
        <button type="button" className="wb-btn brand" onClick={publish}>Publish</button>
      </div>
      <div className="wb-body">
        <aside className="wb-left" aria-label="Sections and designs">
          <div className="wb-tabs" role="tablist">{([["layers", "Sections"], ["add", "Add"], ["designs", "Designs"]] as const).map(([id, l]) => <button key={id} type="button" aria-pressed={left === id} onClick={() => setLeft(id)}>{l}</button>)}</div>
          <div className="wb-pad">
            {left === "layers" && <>
              <p className="wb-label">Page order · drag to reorder</p>
              {site.sections.map((s, i) => (
                <div key={s.id} className="wb-sec" draggable aria-current={sel === s.id} data-hidden={!s.visible} data-over={drag.over === s.id && drag.from !== s.id}
                  onClick={() => { setSel(s.id); setRight("content"); document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "center" }); }}
                  onDragStart={e => { setDrag({ from: s.id, over: null }); e.dataTransfer.setData("text/plain", s.id); }} onDragOver={e => { e.preventDefault(); setDrag(d => ({ ...d, over: s.id })); }} onDrop={e => { e.preventDefault(); if (drag.from) reorder(drag.from, s.id); setDrag({ from: null, over: null }); }} onDragEnd={() => setDrag({ from: null, over: null })}>
                  <i>{KIND_ICON[s.kind]}</i><span>{sectionTitle(s)}</span>
                  <button type="button" className="wb-mini" aria-label="Move up" disabled={i === 0} onClick={e => { e.stopPropagation(); move(s.id, -1); }}>↑</button>
                  <button type="button" className="wb-mini" aria-label="Move down" disabled={i === site.sections.length - 1} onClick={e => { e.stopPropagation(); move(s.id, 1); }}>↓</button>
                </div>))}
              <button type="button" className="wb-btn" style={{ width: "100%", justifyContent: "center", marginTop: 10 }} onClick={() => setLeft("add")}>＋ Add a section</button>
            </>}
            {left === "add" && <><p className="wb-label">Add after the selected section</p><div className="wb-add">{KINDS.map(k => <button key={k} type="button" onClick={() => add(k)}><i>{KIND_ICON[k]}</i><b>{LABELS[k]}</b><small>{KIND_HINT[k]}</small></button>)}</div></>}
            {left === "designs" && <>
              <p className="wb-label">Switch design · your content stays</p>
              {DESIGNS.map(d => (
                <div className="wb-dcard" key={d.id} aria-current={site.template === d.id}>
                  <TemplateThumb id={d.id} ratio={0.62} />
                  <h4>{d.name} <span style={{ fontWeight: 600, color: "var(--fg-3)" }}>· {d.type}</span></h4><p>{d.blurb}</p>
                  <div className="wb-opts"><button type="button" onClick={() => chooseDesign(d.id, false)}>Use design</button><button type="button" onClick={() => chooseDesign(d.id, true)}>With sample</button></div>
                </div>))}
            </>}
          </div>
        </aside>
        <div className="wb-stage" ref={stage}>
          {section && <div className="wb-selbar" role="toolbar" aria-label="Selected section"><span>{KIND_ICON[section.kind]} {sectionTitle(section)}</span>
            <button type="button" className="wb-mini" aria-label="Move up" title="Move up" disabled={idx === 0} onClick={() => move(section.id, -1)}>↑</button>
            <button type="button" className="wb-mini" aria-label="Move down" title="Move down" disabled={idx === site.sections.length - 1} onClick={() => move(section.id, 1)}>↓</button>
            <button type="button" className="wb-mini" aria-label="Duplicate" title="Duplicate" style={{ width: "auto", padding: "0 10px", borderRadius: 99, fontSize: 12, fontWeight: 700 }} onClick={() => dup(section.id)}>Copy</button>
            <button type="button" className="wb-mini" aria-label={section.visible ? "Hide" : "Show"} title={section.visible ? "Hide from website" : "Show on website"} style={{ width: "auto", padding: "0 10px", borderRadius: 99, fontSize: 12, fontWeight: 700 }} onClick={() => patchSection(section.id, { visible: !section.visible })}>{section.visible ? "Hide" : "Show"}</button>
            <button type="button" className="wb-mini danger" aria-label="Delete" title="Delete" style={{ width: "auto", padding: "0 10px", borderRadius: 99, fontSize: 12, fontWeight: 700 }} onClick={() => remove(section.id)}>Delete</button></div>}
          <div className="wb-canvas" style={{ width: frame, maxWidth: "none", zoom, margin: "0 auto" }} onClick={e => { if (e.target === e.currentTarget) setSel(null); }}><SiteView site={site} ed={ed} top={62} /></div>
          <p style={{ textAlign: "center", marginTop: 14, fontSize: 12, color: "var(--fg-3)" }}>Click any text to edit it. Drop a photo on a section to add it.</p>
        </div>
        <aside className="wb-right" data-open={inspector} aria-label="Inspector">
          <div className="wb-tabs">{([["content", "Content"], ["style", "Style"], ["site", "Site"]] as const).map(([id, l]) => <button key={id} type="button" aria-pressed={right === id} onClick={() => setRight(id)}>{l}</button>)}</div>
          <div className="wb-pad">
            {right === "site" ? siteTab : !section ? <p style={{ fontSize: 13, color: "var(--fg-3)" }}>Select a section on the page or in the list to edit it, or open the Site tab for colours, fonts and links.</p> : right === "content" ? content : style}
          </div>
        </aside>
      </div>
      {toast && <div className="wb-toast" role="status">{toast}</div>}
      {start && <div className="wb-start"><div>
        <h2>Pick a design to start your portfolio website</h2><p>Every design comes with sample content you can replace. You can switch design later without losing your text.</p>
        <div className="wb-gallery">{DESIGNS.map(d => <div className="wb-gcard" key={d.id}><TemplateThumb id={d.id} /><div className="wb-gbody"><div><h2>{d.name}</h2><p className="wb-gtype">{d.type}</p></div><span className="wb-gsw" style={{ background: d.accent }} /></div><p className="wb-gdesc">{d.blurb}</p><button type="button" className="wb-guse" onClick={() => chooseDesign(d.id, true)}>Start with {d.name}</button></div>)}</div>
      </div></div>}
    </div>
  );
}
