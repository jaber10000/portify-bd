/* Website portfolio model: one structure, many designs.
   Everything the builder, the live canvas, the gallery thumbnails and the HTML export need lives here. */

export type Kind = "hero" | "about" | "skills" | "projects" | "experience" | "education" | "services" | "testimonials" | "stats" | "gallery" | "cta" | "contact";
export type Item = { id: string; title: string; subtitle: string; meta: string; text: string; link: string; tags: string; image?: string };
export type Tone = "default" | "alt" | "accent" | "dark" | "custom";
export type Section = {
  id: string; kind: Kind; title: string; eyebrow: string; body: string; nav: string; items: Item[];
  visible: boolean; showInNav: boolean; variant: string; align: "left" | "center" | "right"; tone: Tone;
  background: string; textColor: string; space: "compact" | "normal" | "airy";
  image?: string; imageFit: "cover" | "contain"; imageX: number; imageY: number; imageZoom: number; imageHeight: number; imageShape: "soft" | "circle" | "square";
  imageSide: "left" | "right" | "top" | "none";
  ctaLabel: string; ctaLink: string;
};
export type Socials = { github: string; linkedin: string; x: string; instagram: string; dribbble: string; behance: string; youtube: string; website: string };
export type Site = {
  v: 3; template: string; name: string; role: string; email: string; phone: string; location: string; avatar?: string;
  accent: string; font: string; radius: "sharp" | "soft" | "round"; density: "compact" | "cozy" | "airy"; width: "narrow" | "normal" | "wide";
  mode: "light" | "dark"; animations: boolean; footer: string; seoTitle: string; seoDescription: string;
  socials: Socials; sections: Section[];
};

let stable: number | null = null;
/** Ids are random for the person's own content, but predictable while building sample content so server and browser agree. */
export function withStableIds<T>(fn: () => T): T { const prev = stable; stable = 0; try { return fn(); } finally { stable = prev; } }
export const uid = (p = "i") => stable !== null ? `${p}-s${stable++}` : `${p}-${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
export const LABELS: Record<Kind, string> = { hero: "Hero", about: "About", skills: "Skills", projects: "Projects", experience: "Experience", education: "Education", services: "Services", testimonials: "Testimonials", stats: "Numbers", gallery: "Gallery", cta: "Call to action", contact: "Contact" };
export const KIND_ICON: Record<Kind, string> = { hero: "◧", about: "☺", skills: "✦", projects: "▦", experience: "◔", education: "✎", services: "❖", testimonials: "❝", stats: "№", gallery: "▣", cta: "➜", contact: "✉" };
export const KIND_HINT: Record<Kind, string> = {
  hero: "Name, headline and a call to action", about: "Your story, with quick facts", skills: "Tools and strengths", projects: "Work with links and images",
  experience: "Jobs, internships, roles", education: "Studies and certificates", services: "What you offer", testimonials: "Kind words from others",
  stats: "Numbers that build trust", gallery: "A grid of images", cta: "One strong invitation", contact: "Email, links and a message form",
};
export const KINDS = Object.keys(LABELS) as Kind[];
export const VARIANTS: Record<Kind, { id: string; label: string }[]> = {
  hero: [{ id: "split", label: "Text and photo" }, { id: "center", label: "Centered" }, { id: "left", label: "Large text" }],
  about: [{ id: "split", label: "Text and photo" }, { id: "stacked", label: "Stacked" }],
  skills: [{ id: "chips", label: "Chips" }, { id: "bars", label: "Level bars" }, { id: "grid", label: "Grouped cards" }],
  projects: [{ id: "grid", label: "Card grid" }, { id: "list", label: "Rows" }, { id: "featured", label: "Featured first" }],
  experience: [{ id: "timeline", label: "Timeline" }, { id: "cards", label: "Cards" }],
  education: [{ id: "timeline", label: "Timeline" }, { id: "cards", label: "Cards" }],
  services: [{ id: "cards", label: "Cards" }, { id: "list", label: "List" }],
  testimonials: [{ id: "cards", label: "Cards" }, { id: "quote", label: "Large quote" }],
  stats: [{ id: "row", label: "Row" }, { id: "cards", label: "Cards" }],
  gallery: [{ id: "grid", label: "Even grid" }, { id: "masonry", label: "Masonry" }],
  cta: [{ id: "banner", label: "Banner" }, { id: "minimal", label: "Minimal" }],
  contact: [{ id: "simple", label: "Links" }, { id: "form", label: "Links and form" }],
};
export type Field = { key: keyof Item; label: string; kind: "text" | "area" | "image" | "link" };
export const ITEM_FIELDS: Partial<Record<Kind, { noun: string; fields: Field[] }>> = {
  projects: { noun: "project", fields: [{ key: "title", label: "Project name", kind: "text" }, { key: "subtitle", label: "Type or your role", kind: "text" }, { key: "text", label: "What you did", kind: "area" }, { key: "tags", label: "Tags, comma separated", kind: "text" }, { key: "link", label: "Link", kind: "link" }, { key: "image", label: "Cover image", kind: "image" }] },
  experience: { noun: "role", fields: [{ key: "title", label: "Role", kind: "text" }, { key: "subtitle", label: "Company", kind: "text" }, { key: "meta", label: "Dates", kind: "text" }, { key: "text", label: "Highlights", kind: "area" }] },
  education: { noun: "entry", fields: [{ key: "title", label: "Degree or course", kind: "text" }, { key: "subtitle", label: "School", kind: "text" }, { key: "meta", label: "Years", kind: "text" }, { key: "text", label: "Notes", kind: "area" }] },
  services: { noun: "service", fields: [{ key: "title", label: "Service", kind: "text" }, { key: "text", label: "Description", kind: "area" }, { key: "meta", label: "Price or note", kind: "text" }] },
  testimonials: { noun: "testimonial", fields: [{ key: "text", label: "Quote", kind: "area" }, { key: "title", label: "Name", kind: "text" }, { key: "subtitle", label: "Role and company", kind: "text" }] },
  skills: { noun: "skill", fields: [{ key: "title", label: "Skill", kind: "text" }, { key: "meta", label: "Level 0–100 (optional)", kind: "text" }, { key: "subtitle", label: "Group (optional)", kind: "text" }] },
  stats: { noun: "number", fields: [{ key: "title", label: "Number", kind: "text" }, { key: "text", label: "Label", kind: "text" }] },
  gallery: { noun: "image", fields: [{ key: "image", label: "Image", kind: "image" }, { key: "title", label: "Caption", kind: "text" }] },
  about: { noun: "fact", fields: [{ key: "title", label: "Label", kind: "text" }, { key: "text", label: "Value", kind: "text" }] },
};
export const FONTS: Record<string, { label: string; head: string; body: string; google: string }> = {
  inter: { label: "Inter", head: "'Inter', system-ui, sans-serif", body: "'Inter', system-ui, sans-serif", google: "Inter:wght@400;500;600;700;800" },
  jakarta: { label: "Jakarta + Inter", head: "'Plus Jakarta Sans', 'Inter', sans-serif", body: "'Inter', system-ui, sans-serif", google: "Plus+Jakarta+Sans:wght@600;700;800&family=Inter:wght@400;500;600" },
  space: { label: "Space Grotesk + DM Sans", head: "'Space Grotesk', 'DM Sans', sans-serif", body: "'DM Sans', system-ui, sans-serif", google: "Space+Grotesk:wght@500;700&family=DM+Sans:wght@400;500;700" },
  fraunces: { label: "Fraunces + Inter", head: "'Fraunces', Georgia, serif", body: "'Inter', system-ui, sans-serif", google: "Fraunces:opsz,wght@9..144,400;9..144,600;9..144,800&family=Inter:wght@400;500;600" },
  playfair: { label: "Playfair + Source Sans", head: "'Playfair Display', Georgia, serif", body: "'Source Sans 3', system-ui, sans-serif", google: "Playfair+Display:wght@500;700;800&family=Source+Sans+3:wght@400;600" },
  syne: { label: "Syne + Manrope", head: "'Syne', 'Manrope', sans-serif", body: "'Manrope', system-ui, sans-serif", google: "Syne:wght@600;700;800&family=Manrope:wght@400;500;700" },
  mono: { label: "JetBrains Mono", head: "'JetBrains Mono', ui-monospace, monospace", body: "'JetBrains Mono', ui-monospace, monospace", google: "JetBrains+Mono:wght@400;500;700;800" },
  dmserif: { label: "DM Serif + DM Sans", head: "'DM Serif Display', Georgia, serif", body: "'DM Sans', system-ui, sans-serif", google: "DM+Serif+Display&family=DM+Sans:wght@400;500;700" },
};
export const ACCENTS = ["#7c3aed", "#4f46e5", "#2563eb", "#0891b2", "#059669", "#65a30d", "#d97706", "#ea580c", "#e11d48", "#db2777", "#334155", "#111827"];
const hex = (c: string) => /^#[0-9a-f]{6}$/i.test(c) ? c : "#7c3aed";
export function onColor(bg: string) { const c = hex(bg).slice(1); const [r, g, b] = [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b > .42 ? "#111218" : "#ffffff"; }
export const fontsHref = (key: string) => `https://fonts.googleapis.com/css2?family=${(FONTS[key] || FONTS.inter).google}&display=swap`;

export const blankItem = (p: Partial<Item> = {}): Item => ({ id: uid("it"), title: "", subtitle: "", meta: "", text: "", link: "", tags: "", ...p });
export function makeSection(kind: Kind, p: Partial<Section> = {}): Section {
  return {
    id: uid(kind), kind, title: kind === "hero" ? "Hi, I'm Your Name" : LABELS[kind] === "Numbers" ? "By the numbers" : LABELS[kind], eyebrow: "", body: "", nav: kind === "hero" ? "Home" : LABELS[kind] === "Call to action" ? "" : LABELS[kind],
    items: [], visible: true, showInNav: kind !== "hero" && kind !== "cta" && kind !== "stats", variant: VARIANTS[kind][0].id, align: "left", tone: "default", background: "#ffffff", textColor: "#1f2937", space: "normal",
    imageFit: "cover", imageX: 50, imageY: 50, imageZoom: 1, imageHeight: 380, imageShape: "soft", imageSide: kind === "hero" || kind === "about" ? "right" : "none", ctaLabel: kind === "hero" ? "Get in touch" : kind === "cta" ? "Start a conversation" : "", ctaLink: "", ...p,
  };
}
export const emptySocials = (): Socials => ({ github: "", linkedin: "", x: "", instagram: "", dribbble: "", behance: "", youtube: "", website: "" });
export const SOCIAL_LABEL: Record<keyof Socials, string> = { github: "GitHub", linkedin: "LinkedIn", x: "X", instagram: "Instagram", dribbble: "Dribbble", behance: "Behance", youtube: "YouTube", website: "Website" };
export const socialUrl = (k: keyof Socials, v: string) => { const t = v.trim(); if (!t) return ""; if (/^https?:\/\//i.test(t)) return t; const base: Record<string, string> = { github: "https://github.com/", linkedin: "https://linkedin.com/in/", x: "https://x.com/", instagram: "https://instagram.com/", dribbble: "https://dribbble.com/", behance: "https://behance.net/", youtube: "https://youtube.com/@", website: "https://" }; return (base[k] || "https://") + t.replace(/^@/, ""); };
export const safeHref = (u: string) => { const t = u.trim(); if (!t) return ""; if (/^(https?:|mailto:|tel:|#)/i.test(t)) return t; if (/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(t)) return `mailto:${t}`; return /^[\w-]+(\.[\w-]+)+/.test(t) ? `https://${t}` : ""; };
export const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join("") || "P";
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "my";

/* ───────── v2 drafts (the previous builder) → v3, so nobody loses saved work ───────── */
type V2Section = { id?: string; kind: Kind; title?: string; body?: string; visible?: boolean; background?: string; textColor?: string; padding?: number; image?: string; imageFit?: "cover" | "contain"; imagePositionX?: number; imagePositionY?: number; imageZoom?: number; imageHeight?: number; textAlign?: "left" | "center" | "right"; layout?: string };
type V2Draft = { name?: string; role?: string; email?: string; accent?: string; font?: string; sections?: V2Section[] };
export function itemsFromBody(kind: Kind, body: string): Item[] {
  const lines = body.split(/\n+/).map(l => l.trim()).filter(Boolean);
  if (kind === "skills") return body.split(/[,\n]+/).map(s => s.trim()).filter(Boolean).map(t => blankItem({ title: t }));
  if (kind === "projects" || kind === "services") return lines.map(l => { const [a, ...r] = l.split(/\s[—–-]\s/); return blankItem({ title: a, text: r.join(" — ") }); });
  if (kind === "experience" || kind === "education") return lines.map(l => { const [head, ...r] = l.split(/\s[—–-]\s/); const [t, s, m] = head.split(/\s·\s/); return blankItem({ title: t || l, subtitle: s || "", meta: m || "", text: r.join(" — ") }); });
  if (kind === "testimonials") return lines.map(l => { const [q, who] = l.split(/\s[—–-]\s(?=[^—–-]*$)/); return blankItem({ text: q.replace(/^["“]|["”]$/g, ""), title: who || "" }); });
  return [];
}
export function migrateV2(d: V2Draft, template = "classic"): Site {
  const s = emptySite(template); s.name = d.name || s.name; s.role = d.role || s.role; s.email = d.email || s.email; s.accent = d.accent || s.accent;
  const f = d.font || ""; s.font = /Georgia|serif/i.test(f) && !/sans/i.test(f) ? "playfair" : /mono/i.test(f) ? "mono" : "inter";
  s.sections = (d.sections || []).map(o => {
    const itemKind: Kind[] = ["skills", "projects", "experience", "education", "services", "testimonials"];
    const hasItems = itemKind.includes(o.kind);
    const sec = makeSection(o.kind, { id: o.id || uid(o.kind), title: o.title || LABELS[o.kind], visible: o.visible !== false, body: hasItems ? "" : (o.body || ""), items: hasItems ? itemsFromBody(o.kind, o.body || "") : [], tone: "custom", background: o.background || "#ffffff", textColor: o.textColor || "#334155", align: o.textAlign || "left", space: (o.padding ?? 48) < 36 ? "compact" : (o.padding ?? 48) > 64 ? "airy" : "normal", image: o.image, imageFit: o.imageFit || "cover", imageX: o.imagePositionX ?? 50, imageY: o.imagePositionY ?? 50, imageZoom: o.imageZoom ?? 1, imageHeight: o.imageHeight ?? 380, imageSide: o.image ? (o.layout === "image-left" ? "left" : o.layout === "image-right" ? "right" : "top") : "none" });
    return sec;
  });
  return s;
}
export function emptySite(template = "classic"): Site {
  return { v: 3, template, name: "Your Name", role: "Designer & Developer", email: "hello@example.com", phone: "", location: "", accent: "#7c3aed", font: "inter", radius: "soft", density: "cozy", width: "normal", mode: "light", animations: true, footer: "", seoTitle: "", seoDescription: "", socials: emptySocials(), sections: [] };
}
/** Accepts anything that came out of storage or an imported backup and returns a safe Site. */
export function normalizeSite(raw: unknown): Site | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.v === 3 && Array.isArray(r.sections)) {
    const base = emptySite(String(r.template || "classic"));
    const sections = (r.sections as Partial<Section>[]).filter(s => s && s.kind && KINDS.includes(s.kind)).map(s => ({ ...makeSection(s.kind as Kind), ...s, items: Array.isArray(s.items) ? s.items.map(i => blankItem(i)) : [] }));
    return { ...base, ...(r as Partial<Site>), socials: { ...emptySocials(), ...((r.socials as Socials) || {}) }, sections, v: 3 };
  }
  if (Array.isArray(r.sections)) return migrateV2(r as V2Draft);
  return null;
}
