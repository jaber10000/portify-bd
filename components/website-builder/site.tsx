"use client";
import { createElement, type CSSProperties, type ReactNode } from "react";
import { FONTS, SOCIAL_LABEL, initials, onColor, safeHref, socialUrl, type Item, type Section, type Site, type Socials } from "./model";

/** What the editor passes in so the same renderer can edit in place. Absent when exporting or previewing. */
export type EditApi = {
  selected: string | null;
  select: (id: string) => void;
  section: (id: string, patch: Partial<Section>) => void;
  item: (sectionId: string, itemId: string, patch: Partial<Item>) => void;
  site: (patch: Partial<Site>) => void;
  dropImage: (sectionId: string, file: File) => void;
};
type Ed = EditApi | undefined;

function Text({ as = "span", value, className, placeholder = "Type here", ed, onChange }: { as?: string; value: string; className?: string; placeholder?: string; ed: Ed; onChange: (v: string) => void }) {
  if (!ed) return value ? createElement(as, { className }, value) : null;
  return createElement(as, {
    className: `${className || ""} pw-edit`, contentEditable: true, suppressContentEditableWarning: true, spellCheck: false, "data-ph": placeholder,
    onClick: (e: React.MouseEvent) => e.stopPropagation(),
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => { if (e.key === "Enter" && !e.shiftKey && as !== "p" && as !== "div") { e.preventDefault(); e.currentTarget.blur(); } },
    onPaste: (e: React.ClipboardEvent<HTMLElement>) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); },
    onBlur: (e: React.FocusEvent<HTMLElement>) => { const v = e.currentTarget.innerText.replace(/\u00a0/g, " ").replace(/\n{3,}/g, "\n\n").trim(); if (v !== value) onChange(v); },
  }, value);
}
const Link = ({ href, children, className, ed }: { href: string; children: ReactNode; className?: string; ed: Ed }) => {
  const h = safeHref(href);
  return ed ? <span className={className} data-link={h || undefined}>{children}</span> : h ? <a className={className} href={h} target={h.startsWith("http") ? "_blank" : undefined} rel={h.startsWith("http") ? "noopener noreferrer" : undefined}>{children}</a> : <span className={className}>{children}</span>;
};
const tags = (t: string) => t.split(",").map(x => x.trim()).filter(Boolean);
const level = (m: string) => { const n = parseInt(m, 10); return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : null; };
const Img = ({ src, section, className }: { src?: string; section?: Section; className?: string }) => src ? <img className={className} src={src} alt="" loading="lazy" style={section ? { objectFit: section.imageFit, objectPosition: `${section.imageX}% ${section.imageY}%`, transform: `scale(${section.imageZoom})` } : undefined} /> : null;

function ItemView({ s, i, ed, n }: { s: Section; i: Item; ed: Ed; n: number }) {
  const set = (patch: Partial<Item>) => ed?.item(s.id, i.id, patch);
  const T = (k: keyof Item, as: string, className: string, ph: string) => <Text as={as} className={className} value={String(i[k] || "")} placeholder={ph} ed={ed} onChange={v => set({ [k]: v })} />;
  switch (s.kind) {
    case "projects": return (
      <div className="pw-card pw-proj">
        <div className="pw-card-media">{i.image ? <Img src={i.image} className="pw-cover" /> : <span className="pw-ph" aria-hidden>{initials(i.title)}</span>}<span className="pw-num">{String(n + 1).padStart(2, "0")}</span></div>
        <div className="pw-card-body">
          {T("subtitle", "p", "pw-sub", "Type or role")}{T("title", "h3", "pw-h3", "Project name")}{T("text", "p", "pw-p", "What you did")}
          {tags(i.tags).length > 0 && <div className="pw-tags">{tags(i.tags).map(t => <span key={t}>{t}</span>)}</div>}
          {safeHref(i.link) && <Link href={i.link} className="pw-more" ed={ed}>View project <b>→</b></Link>}
        </div>
      </div>);
    case "experience": case "education": return (
      <div className="pw-tli"><span className="pw-dot" />
        <div className="pw-meta">{T("meta", "p", "pw-date", "Dates")}</div>
        <div className="pw-tli-body">{T("title", "h3", "pw-h3", s.kind === "experience" ? "Role" : "Degree")}{T("subtitle", "p", "pw-sub", s.kind === "experience" ? "Company" : "School")}{T("text", "p", "pw-p", "Highlights")}</div>
      </div>);
    case "services": return (
      <div className="pw-card pw-svc"><span className="pw-num">{String(n + 1).padStart(2, "0")}</span>{T("title", "h3", "pw-h3", "Service")}{T("text", "p", "pw-p", "Description")}{(i.meta || ed) && T("meta", "p", "pw-price", "Price")}</div>);
    case "testimonials": return (
      <figure className="pw-card pw-q"><span className="pw-mark" aria-hidden>“</span>{T("text", "blockquote", "pw-quote", "Quote")}<figcaption>{T("title", "b", "pw-who", "Name")}{T("subtitle", "span", "pw-role", "Role")}</figcaption></figure>);
    case "stats": return <div className="pw-stat">{T("title", "strong", "pw-big", "0")}{T("text", "span", "pw-lab", "Label")}</div>;
    case "gallery": return (
      <figure className="pw-shot">{i.image ? <Img src={i.image} className="pw-cover" /> : <span className="pw-ph" aria-hidden />}{(i.title || ed) && <figcaption>{T("title", "span", "", "Caption")}</figcaption>}</figure>);
    default: return null;
  }
}

function SkillList({ s, ed }: { s: Section; ed: Ed }) {
  if (s.variant === "bars") return <div className="pw-bars">{s.items.map(i => { const l = level(i.meta); return <div className="pw-bar" key={i.id}><p><Text value={i.title} ed={ed} placeholder="Skill" onChange={v => ed?.item(s.id, i.id, { title: v })} />{l !== null && <em>{l}%</em>}</p><span><i style={{ width: `${l ?? 70}%` }} /></span></div>; })}</div>;
  if (s.variant === "grid") {
    const groups = new Map<string, Item[]>(); s.items.forEach(i => { const g = i.subtitle || "Skills"; groups.set(g, [...(groups.get(g) || []), i]); });
    return <div className="pw-cards">{[...groups].map(([g, list]) => <div className="pw-card pw-group" key={g}><h3 className="pw-h3">{g}</h3><div className="pw-chips">{list.map(i => <span key={i.id}>{i.title}</span>)}</div></div>)}</div>;
  }
  return <div className="pw-chips">{s.items.map(i => <span key={i.id}><Text value={i.title} ed={ed} placeholder="Skill" onChange={v => ed?.item(s.id, i.id, { title: v })} /></span>)}</div>;
}

function SocialLinks({ socials, className = "pw-soc" }: { socials: Socials; className?: string }) {
  const list = (Object.keys(socials) as (keyof Socials)[]).filter(k => socials[k].trim());
  if (!list.length) return null;
  return <div className={className}>{list.map(k => <a key={k} href={socialUrl(k, socials[k])} target="_blank" rel="noopener noreferrer">{SOCIAL_LABEL[k]}</a>)}</div>;
}

function Avatar({ site, className = "pw-avatar" }: { site: Site; className?: string }) {
  return site.avatar ? <img className={className} src={site.avatar} alt={site.name} /> : <span className={`${className} pw-avatar-ph`} aria-hidden>{initials(site.name)}</span>;
}

function Body({ s, site, ed }: { s: Section; site: Site; ed: Ed }) {
  const lead = (s.body || ed) && <Text as="p" className="pw-lead" value={s.body} ed={ed} placeholder="Write a short intro" onChange={v => ed?.section(s.id, { body: v })} />;
  const cols = s.items.length;
  switch (s.kind) {
    case "about": return <>{lead}{s.items.length > 0 && <dl className="pw-facts">{s.items.map(i => <div key={i.id}><dt>{i.title}</dt><dd>{i.text}</dd></div>)}</dl>}</>;
    case "skills": return <>{lead}<SkillList s={s} ed={ed} /></>;
    case "projects": case "services": case "testimonials": case "gallery": return <>{lead}<div className={`pw-cards n${Math.min(cols, 4)}`}>{s.items.map((i, n) => <ItemView key={i.id} s={s} i={i} ed={ed} n={n} />)}</div></>;
    case "experience": case "education": return <>{lead}<div className={s.variant === "cards" ? "pw-cards" : "pw-tl"}>{s.items.map((i, n) => <ItemView key={i.id} s={s} i={i} ed={ed} n={n} />)}</div></>;
    case "stats": return <div className="pw-stats">{s.items.map((i, n) => <ItemView key={i.id} s={s} i={i} ed={ed} n={n} />)}</div>;
    case "contact": return <>{lead}<div className="pw-contact">
      <div className="pw-clist">
        {site.email && <a href={`mailto:${site.email}`} className="pw-cline"><span>Email</span><b>{site.email}</b></a>}
        {site.phone && <a href={`tel:${site.phone}`} className="pw-cline"><span>Phone</span><b>{site.phone}</b></a>}
        {site.location && <div className="pw-cline"><span>Based in</span><b>{site.location}</b></div>}
        <SocialLinks socials={site.socials} />
      </div>
      {s.variant === "form" && site.email && <form className="pw-form" action={`mailto:${site.email}`} method="post" encType="text/plain" onSubmit={ed ? e => e.preventDefault() : undefined}>
        <label>Your name<input name="name" placeholder="Jane Doe" /></label><label>Email<input name="email" type="email" placeholder="jane@example.com" /></label><label>Message<textarea name="message" rows={4} placeholder="Tell me about your project" /></label><button type="submit" className="pw-btn">Send message</button></form>}
    </div></>;
    case "cta": return <>{lead}{(s.ctaLabel || ed) && <div className="pw-actions"><Link href={s.ctaLink || `mailto:${site.email}`} className="pw-btn" ed={ed}>{s.ctaLabel || "Button"}</Link></div>}</>;
    default: return lead || null;
  }
}

function Hero({ s, site, ed }: { s: Section; site: Site; ed: Ed }) {
  const code = site.template === "nova";
  return (
    <div className="pw-hero">
      <div className="pw-hero-text">
        <p className="pw-eyebrow">{site.role}{site.location ? ` · ${site.location}` : ""}</p>
        <Text as="h1" className="pw-h1" value={s.title} ed={ed} placeholder="Your headline" onChange={v => ed?.section(s.id, { title: v })} />
        <Text as="p" className="pw-lead" value={s.body} ed={ed} placeholder="A sentence about what you do" onChange={v => ed?.section(s.id, { body: v })} />
        <div className="pw-actions">
          {(s.ctaLabel || ed) && <Link className="pw-btn" href={s.ctaLink || `mailto:${site.email}`} ed={ed}>{s.ctaLabel || "Button"}</Link>}
          <a className="pw-btn pw-ghost" href="#projects" onClick={ed ? e => e.preventDefault() : undefined}>See my work</a>
        </div>
        <SocialLinks socials={site.socials} className="pw-soc pw-hero-soc" />
      </div>
      <div className="pw-hero-media">
        {s.image ? <Img src={s.image} section={s} className="pw-cover" /> : code ? (
          <div className="pw-codewin" aria-hidden><div className="pw-dots"><i /><i /><i /></div>
            <pre>{`const dev = {\n  name: "${site.name}",\n  role: "${site.role}",\n  skills: [${site.sections.filter(x => x.kind === "skills")[0]?.items.slice(0, 4).map(i => `"${i.title}"`).join(", ") || ""}],\n  openToWork: true,\n};`}</pre></div>
        ) : <Avatar site={site} className="pw-portrait" />}
      </div>
    </div>
  );
}

function SectionView({ s, site, ed, index }: { s: Section; site: Site; ed: Ed; index: number }) {
  const custom: CSSProperties | undefined = s.tone === "custom" ? ({ "--sbg": s.background, "--sfg": s.textColor, "--ink": s.textColor, "--ink2": `color-mix(in srgb, ${s.textColor} 72%, transparent)`, "--line": `color-mix(in srgb, ${s.textColor} 18%, transparent)`, "--card": `color-mix(in srgb, ${s.textColor} 6%, ${s.background})` } as CSSProperties) : undefined;
  const hasImg = (s.kind === "about" || s.kind === "hero") && s.imageSide !== "none" && !!s.image;
  const heading = s.kind !== "hero" && s.kind !== "stats" && (
    <div className="pw-head">
      {(s.eyebrow || ed) && <Text as="p" className="pw-eyebrow" value={s.eyebrow} ed={ed} placeholder="Small label" onChange={v => ed?.section(s.id, { eyebrow: v })} />}
      <Text as="h2" className="pw-h2" value={s.title} ed={ed} placeholder="Section title" onChange={v => ed?.section(s.id, { title: v })} />
    </div>
  );
  const img = hasImg && <div className={`pw-media shape-${s.imageShape}`} style={{ height: s.imageHeight }}><Img src={s.image} section={s} className="pw-cover" /></div>;
  const select = ed ? { "data-selected": ed.selected === s.id || undefined, onClick: () => ed.select(s.id), onDragOver: (e: React.DragEvent) => e.preventDefault(), onDrop: (e: React.DragEvent) => { const f = e.dataTransfer.files?.[0]; if (f) { e.preventDefault(); ed.dropImage(s.id, f); } } } : {};
  return (
    <section id={s.id} className={`pw-s k-${s.kind} v-${s.variant} tone-${s.tone} al-${s.align} sp-${s.space} side-${hasImg ? s.imageSide : "none"} i${index % 2}`} style={custom} {...select}>
      <div className="pw-in">
        {s.kind === "hero" ? <Hero s={s} site={site} ed={ed} /> : s.kind === "about" && hasImg ? <div className="pw-split">{(s.imageSide === "left" || s.imageSide === "top") && img}<div>{heading}<Body s={s} site={site} ed={ed} /></div>{s.imageSide === "right" && img}</div> : <>{heading}<Body s={s} site={site} ed={ed} /></>}
      </div>
    </section>
  );
}

export default function SiteView({ site, ed, top = 0 }: { site: Site; ed?: EditApi; top?: number }) {
  const f = FONTS[site.font] || FONTS.inter;
  const vars = { "--accent": site.accent, "--on": onColor(site.accent), "--pw-head": f.head, "--pw-body": f.body, "--pw-top": `${top}px` } as CSSProperties;
  const nav = site.sections.filter(s => s.visible && s.showInNav && s.kind !== "hero" && s.nav.trim());
  const hero = site.sections.find(s => s.visible && s.kind === "hero");
  const sections = site.sections.filter(s => s.visible);
  return (
    <div className="pw-root">
      <div className={`pw t-${site.template}`} data-mode={site.mode} data-radius={site.radius} data-density={site.density} data-width={site.width} data-anim={site.animations ? "on" : "off"} data-edit={ed ? "on" : undefined} style={vars}>
        <header className="pw-nav">
          <div className="pw-nav-in">
            <div className="pw-id"><Avatar site={site} /><div><Text as="strong" className="pw-brand" value={site.name} ed={ed} placeholder="Your name" onChange={v => ed?.site({ name: v })} /><span className="pw-brand-role">{site.role}</span></div></div>
            <nav className="pw-links" aria-label="Sections">{hero && <a href={`#${hero.id}`} onClick={ed ? e => e.preventDefault() : undefined}>{hero.nav || "Home"}</a>}{nav.map(s => <a key={s.id} href={`#${s.id}`} onClick={ed ? e => e.preventDefault() : undefined}>{s.nav}</a>)}</nav>
            {site.email && <a className="pw-nav-cta" href={`mailto:${site.email}`} onClick={ed ? e => e.preventDefault() : undefined}>Hire me</a>}
            <SocialLinks socials={site.socials} className="pw-soc pw-side-soc" />
          </div>
        </header>
        <div className="pw-main" role="main">{sections.map((s, i) => <SectionView key={s.id} s={s} site={site} ed={ed} index={i} />)}</div>
        <div className="pw-foot" role="contentinfo"><div className="pw-in"><span>{site.footer || `© ${new Date().getFullYear()} ${site.name}`}</span><span>Made with Portify BD</span></div></div>
      </div>
    </div>
  );
}
