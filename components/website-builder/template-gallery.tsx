"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import SiteView from "./site";
import { SITE_CSS } from "./site-css";
import { DESIGNS, sampleSite } from "./designs";
import { fontsHref, FONTS } from "./model";

/** Injects the shared stylesheet and the web fonts a design needs. */
export function SiteStyles({ fonts = [] }: { fonts?: string[] }) {
  useEffect(() => {
    const added: HTMLLinkElement[] = [];
    [...new Set(fonts)].forEach(f => { if (!FONTS[f]) return; const href = fontsHref(f); if (document.head.querySelector(`link[href="${href}"]`)) return; const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.appendChild(l); added.push(l); });
  }, [fonts.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  return <style dangerouslySetInnerHTML={{ __html: SITE_CSS }} />;
}

/** A live, scaled-down render of a design with its sample content. */
export function TemplateThumb({ id, ratio = 0.66 }: { id: string; ratio?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);
  const site = useMemo(() => sampleSite(id), [id]);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const fit = () => setScale(el.clientWidth / 1200);
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="wb-thumb" style={{ aspectRatio: `1 / ${ratio}` }} aria-hidden {...({ inert: "" } as object)}>
      <div style={{ width: 1200, transform: `scale(${scale})`, transformOrigin: "top left", pointerEvents: "none" }}><SiteView site={site} /></div>
    </div>
  );
}

export function PreviewModal({ id, onClose }: { id: string; onClose: () => void }) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const site = useMemo(() => sampleSite(id), [id]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="wb-modal" role="dialog" aria-modal="true" aria-label={`${site.name} preview`}>
      <div className="wb-modal-bar">
        <b>{DESIGNS.find(d => d.id === id)?.name} design</b>
        <div className="wb-seg">{(["desktop", "mobile"] as const).map(d => <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)}>{d}</button>)}</div>
        <div className="wb-modal-actions"><Link href={`/website-builder?template=${id}`} className="wb-use">Use this design</Link><button type="button" onClick={onClose} aria-label="Close preview">✕</button></div>
      </div>
      <div className="wb-modal-body"><div className="wb-frame" style={{ maxWidth: device === "mobile" ? 390 : 1280 }}><SiteView site={site} top={0} /></div></div>
    </div>
  );
}

export default function TemplateGallery() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <SiteStyles fonts={DESIGNS.map(d => d.font)} />
      <div className="wb-gallery">
        {DESIGNS.map(d => (
          <div className="wb-gcard" key={d.id}>
            <div role="button" tabIndex={0} className="wb-gthumb" onClick={() => setOpen(d.id)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(d.id); } }} aria-label={`Preview ${d.name}`}><TemplateThumb id={d.id} /><span className="wb-gpeek">Live preview</span></div>
            <div className="wb-gbody">
              <div><h2>{d.name}</h2><p className="wb-gtype">{d.type}</p></div>
              <span className="wb-gsw" style={{ background: d.accent }} title="Default accent" />
            </div>
            <p className="wb-gdesc">{d.blurb}</p>
            <p className="wb-gbest">Best for: {d.best}</p>
            <Link href={`/website-builder?template=${d.id}`} className="wb-guse">Use this design</Link>
          </div>
        ))}
      </div>
      {open && <PreviewModal id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
