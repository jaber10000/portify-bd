import { blankItem, emptySite, makeSection, withStableIds, type Item, type Kind, type Section, type Site } from "./model";

export type Design = { id: string; name: string; type: string; blurb: string; accent: string; font: string; mode: "light" | "dark"; radius: Site["radius"]; best: string };
export const DESIGNS: Design[] = [
  { id: "nova", name: "Nova", type: "Developer", blurb: "Dark, code-window hero, glowing project cards.", accent: "#22d3ee", font: "space", mode: "dark", radius: "soft", best: "Software engineers, open-source work" },
  { id: "atelier", name: "Atelier", type: "Designer", blurb: "Huge editorial type and numbered case studies.", accent: "#e11d48", font: "fraunces", mode: "light", radius: "sharp", best: "UI/UX, graphic and brand designers" },
  { id: "pulse", name: "Pulse", type: "Freelancer", blurb: "Gradient hero, stats strip, service and pricing cards.", accent: "#6366f1", font: "jakarta", mode: "light", radius: "round", best: "Freelancers and small studios" },
  { id: "folio", name: "Folio", type: "Photographer", blurb: "Full-bleed hero and image-first galleries.", accent: "#f59e0b", font: "syne", mode: "dark", radius: "sharp", best: "Photographers, video and visual artists" },
  { id: "scholar", name: "Scholar", type: "Academic", blurb: "Fixed profile column with a quiet reading layout.", accent: "#0f766e", font: "playfair", mode: "light", radius: "soft", best: "Researchers, students, lecturers" },
  { id: "bento", name: "Bento", type: "Product maker", blurb: "A tidy grid of soft tiles that tells your story at a glance.", accent: "#2563eb", font: "jakarta", mode: "light", radius: "round", best: "Product designers, founders, makers" },
  { id: "brutal", name: "Brutal", type: "Creative", blurb: "Thick outlines, hard shadows and a skill marquee.", accent: "#f97316", font: "space", mode: "light", radius: "sharp", best: "Illustrators, creative coders, bold brands" },
  { id: "classic", name: "Classic", type: "Simple", blurb: "Clean boxed sections. Works for anyone.", accent: "#059669", font: "inter", mode: "light", radius: "soft", best: "A safe, readable starting point" },
];
export const designOf = (id: string) => DESIGNS.find(d => d.id === id) || DESIGNS[DESIGNS.length - 1];
/** Old template links (before the redesign) still open something sensible. */
export const LEGACY: Record<string, string> = { developer: "nova", designer: "atelier", student: "scholar", freelancer: "pulse", creative: "brutal", professional: "classic", midnight: "nova", aurora: "pulse", sunset: "atelier", mono: "nova" };
export const resolveDesign = (id: string | null | undefined) => id ? (DESIGNS.some(d => d.id === id) ? id : LEGACY[id] || null) : null;

const it = (title: string, text = "", extra: Partial<Item> = {}) => blankItem({ title, text, ...extra });
const VARIANT_DEFAULTS: Record<string, Partial<Record<Kind, string>>> = {
  nova: { hero: "split", skills: "bars", projects: "grid", experience: "timeline" },
  atelier: { hero: "left", projects: "list", skills: "chips", experience: "timeline", about: "stacked" },
  pulse: { hero: "split", projects: "grid", services: "cards", testimonials: "cards", stats: "cards" },
  folio: { hero: "center", gallery: "masonry", projects: "featured", about: "stacked" },
  scholar: { hero: "left", projects: "list", skills: "chips", experience: "timeline", education: "timeline" },
  bento: { hero: "split", skills: "grid", projects: "grid", experience: "cards", education: "cards" },
  brutal: { hero: "left", projects: "grid", skills: "chips", services: "cards", experience: "cards" },
  classic: {},
};
type Persona = { name: string; role: string; email: string; location: string; hero: [string, string]; about: string; facts: Item[]; skills: Item[]; projects: Item[]; experience: Item[]; education: Item[]; services?: Item[]; testimonials?: Item[]; stats?: Item[]; gallery?: Item[]; cta?: [string, string] };
const buildPersonas = (): Record<string, Persona> => ({
  nova: { name: "Alex Rahman", role: "Full-stack developer", email: "alex@example.dev", location: "Dhaka, Bangladesh", hero: ["I build fast, reliable software.", "Backend-leaning full-stack engineer. I care about clean APIs, calm interfaces and code the next person can read."],
    about: "I spend my days between TypeScript services and the interfaces that sit on top of them. Open-source contributor, occasional speaker, permanent tinkerer.", facts: [it("Based in", "Dhaka"), it("Focus", "APIs and developer tools"), it("Open to", "Remote roles")],
    skills: [it("TypeScript", "", { meta: "92", subtitle: "Languages" }), it("React", "", { meta: "88", subtitle: "Frontend" }), it("Node.js", "", { meta: "86", subtitle: "Backend" }), it("PostgreSQL", "", { meta: "80", subtitle: "Data" }), it("Docker", "", { meta: "74", subtitle: "Ops" }), it("Go", "", { meta: "62", subtitle: "Languages" })],
    projects: [it("Relay", "Open-source API gateway with rate limits, caching and request tracing. 1.2k stars.", { subtitle: "Backend · Go", tags: "Go, Redis, gRPC", link: "https://github.com" }), it("Pulseboard", "Real-time analytics dashboard handling 40k events a minute.", { subtitle: "Full-stack", tags: "Next.js, WebSockets, Postgres" }), it("shipit", "A tiny CLI that turns a git tag into a release, changelog and deploy.", { subtitle: "Developer tool", tags: "Node, CLI" })],
    experience: [it("Software engineer", "Led the migration of a monolith to services and cut deploy time from 40 to 6 minutes.", { subtitle: "Brainstation 23", meta: "2023 – Now" }), it("Backend intern", "Built internal reporting APIs used by the finance team.", { subtitle: "Pathao", meta: "2022" })],
    education: [it("BSc in Computer Science", "Graduated with distinction.", { subtitle: "BUET", meta: "2019 – 2023" })], cta: ["Have something to build?", "I'm open to remote engineering roles and short contracts."] },
  atelier: { name: "Maya Chowdhury", role: "Product and brand designer", email: "maya@example.com", location: "Chattogram", hero: ["Design that makes people feel at home.", "Eight years shaping identities, interfaces and the small details in between."],
    about: "I work with founders and teams who want their product to feel considered. My process starts with listening, moves quickly to prototypes and ends with systems that other people can keep growing.", facts: [it("Disciplines", "Brand, UI, motion"), it("Clients", "34 and counting"), it("Currently", "Booking for March")],
    skills: ["Brand identity", "Interface design", "Design systems", "Prototyping", "Illustration", "Art direction", "Figma", "Motion"].map(t => it(t)),
    projects: [it("Shobuj Market", "A calm grocery app for busy families. Redesigned onboarding raised first-order rate by 31%.", { subtitle: "Product design · 2025", tags: "App, Brand" }), it("Kothamala Press", "Identity and packaging for an independent publisher of Bangla poetry.", { subtitle: "Brand identity · 2024", tags: "Identity, Print" }), it("Nodi Bank", "A design system of 140 components for a digital bank.", { subtitle: "Design system · 2024", tags: "System, Web" }), it("Aloy", "Motion language and launch film for a solar start-up.", { subtitle: "Motion · 2023", tags: "Motion" })],
    experience: [it("Lead designer", "Built the design team from 2 to 9.", { subtitle: "Shonar Labs", meta: "2022 – Now" }), it("Designer", "Shipped the first mobile app and brand refresh.", { subtitle: "Pixel & Pine", meta: "2018 – 2022" })],
    education: [it("BFA in Graphic Design", "", { subtitle: "University of Dhaka", meta: "2014 – 2018" })], cta: ["Let's make something good.", "I take on three projects at a time. Tell me about yours."] },
  pulse: { name: "Studio Nila", role: "Web design for growing businesses", email: "hello@studionila.example", location: "Remote · Worldwide", hero: ["Websites that turn visitors into customers.", "A small studio of two. We design, build and launch fast sites for service businesses, clinics and shops."],
    about: "We started Studio Nila after seeing too many good businesses held back by slow, confusing websites. Every project has one owner who answers your messages the same day.", facts: [it("Team", "2 designers, 1 developer"), it("Turnaround", "From 2 weeks"), it("Timezone", "GMT+6")],
    skills: ["Webflow", "Next.js", "Shopify", "Figma", "SEO", "Copywriting"].map(t => it(t)),
    projects: [it("Dr. Anika's Clinic", "Booking site that cut phone calls by half.", { subtitle: "Healthcare", tags: "Web, Booking" }), it("Brew & Beans", "Online ordering for a three-branch cafe.", { subtitle: "Food & drink", tags: "Shopify" }), it("Urban Fit", "Membership site with class scheduling.", { subtitle: "Fitness", tags: "Web app" })],
    experience: [], education: [],
    services: [it("Landing page", "One focused page, written and designed to convert.", { meta: "From $490" }), it("Business website", "Up to 8 pages with a CMS you can edit yourself.", { meta: "From $1,400" }), it("Care plan", "Hosting, updates and fixes every month.", { meta: "$59 / month" })],
    testimonials: [it("", "Our bookings doubled in the first month. They understood our patients better than we did.", { title: "Dr. Anika Rahman", subtitle: "Founder, Anika's Clinic" }), it("", "Fast, clear and no jargon. The site paid for itself in six weeks.", { title: "Tariq Aziz", subtitle: "Owner, Brew & Beans" })],
    stats: [it("60+", "", { text: "Sites launched" }), it("4.9", "", { text: "Average client rating" }), it("2 wks", "", { text: "Typical delivery" }), it("98%", "", { text: "Clients who return" })], cta: ["Ready for a site that works?", "Book a free 20-minute call and get a plan within two days."] },
  folio: { name: "Rafi Ahmed", role: "Documentary and travel photographer", email: "rafi@example.com", location: "Sylhet · Travels often", hero: ["Light, people and the quiet moments between.", "Photographing communities and landscapes across South Asia since 2016."],
    about: "I follow stories slowly. Most of my work begins with a conversation and ends months later with a body of images that belongs to the people in it.", facts: [it("Based in", "Sylhet"), it("Published", "National Geographic Traveller, Prothom Alo"), it("Available", "Worldwide")],
    skills: ["Documentary", "Portrait", "Landscape", "Editorial", "Colour grading", "Lightroom"].map(t => it(t)),
    projects: [it("Tea Country", "Six months with the pickers of Moulvibazar.", { subtitle: "Series · 2025", tags: "Documentary" }), it("Monsoon Faces", "Portraits taken during one rainy August.", { subtitle: "Portrait · 2024", tags: "Portrait" }), it("The Last Ferryman", "A river crossing that is disappearing.", { subtitle: "Story · 2023", tags: "Editorial" })],
    experience: [it("Freelance photographer", "Commissions for magazines, NGOs and travel brands.", { subtitle: "Independent", meta: "2016 – Now" })], education: [],
    gallery: ["Golden hour, Srimangal", "Fisherman at dawn", "Market morning", "Rain on the ghat", "Boy with kite", "Bridge in mist"].map(t => it("", "", { title: t })), cta: ["Commission a story", "Editorial, documentary and brand projects. Let's talk."] },
  scholar: { name: "Dr. Nusrat Jahan", role: "Assistant professor, Environmental Science", email: "nusrat@university.example", location: "University of Dhaka", hero: ["Understanding how rivers shape cities.", "I study urban hydrology and climate adaptation in deltaic cities, with a focus on community-led solutions."],
    about: "My research connects remote sensing, field measurement and policy. I supervise graduate students and teach courses on water resource management and environmental data analysis.", facts: [it("Position", "Assistant professor"), it("Lab", "Urban Water Lab"), it("Office hours", "Tue and Thu, 2–4 pm")],
    skills: ["Hydrological modelling", "Remote sensing", "R and Python", "GIS", "Field surveys", "Grant writing"].map(t => it(t)),
    projects: [it("Mapping flood memory in Dhaka's wetlands", "Co-authored with M. Karim and S. Das.", { subtitle: "Journal of Hydrology · 2025", link: "https://example.com" }), it("Community sensors for urban drainage", "Low-cost monitoring across 14 neighbourhoods.", { subtitle: "Water Research · 2024" }), it("Climate adaptation in delta cities", "A review of 62 case studies.", { subtitle: "Environmental Reviews · 2023" })],
    experience: [it("Assistant professor", "Leads the Urban Water Lab, 6 graduate students.", { subtitle: "University of Dhaka", meta: "2021 – Now" }), it("Postdoctoral fellow", "", { subtitle: "TU Delft", meta: "2019 – 2021" })],
    education: [it("PhD, Water Resources", "Thesis on urban flood modelling.", { subtitle: "TU Delft", meta: "2015 – 2019" }), it("MSc, Environmental Science", "", { subtitle: "University of Dhaka", meta: "2012 – 2014" })], cta: ["Collaborate or invite me to speak", "I welcome research partnerships and guest lectures."] },
  bento: { name: "Tanvir Hasan", role: "Product designer and maker", email: "tanvir@example.com", location: "Dhaka", hero: ["I design and ship small products people love.", "Product designer who codes. I take ideas from sketch to launch."],
    about: "Currently building Paperplane, a tool for sharing work-in-progress with clients. Before that I led design at two early-stage start-ups.", facts: [it("Building", "Paperplane"), it("Previously", "Lead designer at Kajer"), it("Writes at", "tanvir.blog")],
    skills: ["Product design", "Prototyping", "React", "Research", "Branding", "Framer"].map((t, i) => it(t, "", { subtitle: i < 3 ? "Craft" : "Strategy" })),
    projects: [it("Paperplane", "Share work-in-progress and collect feedback in one link.", { subtitle: "Founder · 2025", tags: "SaaS" }), it("Kajer", "Marketplace for local services. Grew to 20k users.", { subtitle: "Lead designer", tags: "Marketplace" }), it("Habitly", "A habit tracker with no streak guilt.", { subtitle: "Side project", tags: "Mobile" })],
    experience: [it("Founder", "", { subtitle: "Paperplane", meta: "2025 – Now" }), it("Lead product designer", "", { subtitle: "Kajer", meta: "2021 – 2025" })], education: [it("BSc in CSE", "", { subtitle: "NSU", meta: "2017 – 2021" })], cta: ["Working on something?", "I'm always happy to talk product."] },
  brutal: { name: "Sadia Islam", role: "Illustrator and creative coder", email: "sadia@example.com", location: "Dhaka / online", hero: ["Weird, loud and (mostly) beautiful.", "I make illustrations, interactive toys and posters for people who dislike boring."],
    about: "Self-taught. I draw every day, code most days and sleep sometimes. My work lives on posters, album covers and the occasional browser tab.", facts: [it("Makes", "Posters, toys, covers"), it("Tools", "Procreate, p5.js, Three.js"), it("Status", "Taking commissions")],
    skills: ["Illustration", "Creative coding", "Poster design", "Animation", "Risograph", "Three.js", "p5.js", "Type design"].map(t => it(t)),
    projects: [it("Neon Bazaar", "An interactive market you can wander in the browser.", { subtitle: "Web toy", tags: "Three.js" }), it("Loud Letters", "A type specimen poster series.", { subtitle: "Print", tags: "Poster" }), it("Tiny Monsters", "200 hand-drawn creatures turned into a card game.", { subtitle: "Illustration", tags: "Cards" })],
    experience: [it("Freelance illustrator", "Covers for 12 indie albums.", { subtitle: "Self-employed", meta: "2021 – Now" })], education: [],
    services: [it("Poster commission", "Custom poster, print-ready.", { meta: "From $120" }), it("Album cover", "Cover art and a lyric video loop.", { meta: "From $300" }), it("Interactive piece", "A small web experience for your launch.", { meta: "From $800" })], cta: ["Make something loud together", "Commissions are open. Say hi."] },
  classic: { name: "Your Name", role: "Designer & Developer", email: "hello@example.com", location: "", hero: ["Hi, I'm Your Name", "I build thoughtful digital experiences and solve meaningful problems."],
    about: "Write a short introduction about yourself, your interests and what you love creating.", facts: [],
    skills: ["React", "Next.js", "TypeScript", "UI/UX Design", "Node.js"].map(t => it(t)),
    projects: [it("Project One", "Describe what you built and the impact it made."), it("Project Two", "Add another project you're proud of.")],
    experience: [it("Your role", "What you achieved here.", { subtitle: "Company", meta: "2023 – Now" })], education: [it("Your degree", "", { subtitle: "Your university", meta: "2019 – 2023" })], cta: ["Let's work together", "Tell me about your project."] },
});

export function sampleSite(designId: string): Site { return withStableIds(() => buildSample(designId)); }
function buildSample(designId: string): Site {
  const PERSONAS = buildPersonas(), d = designOf(designId), p = PERSONAS[d.id] || PERSONAS.classic, v = VARIANT_DEFAULTS[d.id] || {};
  const s = emptySite(d.id);
  Object.assign(s, { name: p.name, role: p.role, email: p.email, location: p.location, accent: d.accent, font: d.font, mode: d.mode, radius: d.radius });
  const mk = (kind: Kind, patch: Partial<Section> = {}) => makeSection(kind, { variant: v[kind] || undefined, ...patch });
  const secs: Section[] = [
    mk("hero", { title: p.hero[0], body: p.hero[1], ctaLabel: "Get in touch", imageSide: d.id === "folio" || d.id === "atelier" || d.id === "scholar" ? "none" : "right" }),
    mk("about", { title: "About", body: p.about, items: p.facts, imageSide: d.id === "scholar" ? "none" : "right" }),
  ];
  if (p.stats) secs.push(mk("stats", { title: "By the numbers", items: p.stats.map(i => blankItem({ title: i.title, text: i.text })) }));
  secs.push(mk("skills", { title: "Skills", items: p.skills }));
  if (p.services) secs.push(mk("services", { title: "Services", body: d.id === "brutal" ? "Pick one. Or invent a new one." : "Clear scope, clear pricing.", items: p.services }));
  secs.push(mk("projects", { title: d.id === "scholar" ? "Selected publications" : d.id === "folio" ? "Series" : "Selected work", items: p.projects }));
  if (p.gallery) secs.push(mk("gallery", { title: "Gallery", items: p.gallery }));
  if (p.experience.length) secs.push(mk("experience", { title: "Experience", items: p.experience }));
  if (p.education.length) secs.push(mk("education", { title: "Education", items: p.education }));
  if (p.testimonials) secs.push(mk("testimonials", { title: "Kind words", items: p.testimonials }));
  if (p.cta) secs.push(mk("cta", { title: p.cta[0], body: p.cta[1], tone: d.id === "brutal" || d.id === "pulse" || d.id === "bento" ? "accent" : "dark" }));
  secs.push(mk("contact", { title: "Contact", body: "The best way to reach me is email. I reply within two days.", variant: "form" }));
  s.sections = secs;
  s.socials = { ...s.socials, github: "github.com/example", linkedin: "linkedin.com/in/example" };
  if (d.id === "atelier" || d.id === "folio") { s.socials.instagram = "@example"; s.socials.behance = "example"; }
  return s;
}
/** Re-style an existing site with another design without touching the person's content. */
export function applyDesign(site: Site, designId: string): Site {
  const from = designOf(site.template), to = designOf(designId);
  const v = VARIANT_DEFAULTS[to.id] || {};
  return { ...site, template: to.id, accent: site.accent === from.accent ? to.accent : site.accent, font: site.font === from.font ? to.font : site.font, mode: site.mode === from.mode ? to.mode : site.mode, radius: site.radius === from.radius ? to.radius : site.radius,
    sections: site.sections.map(s => ({ ...s, variant: v[s.kind] && s.variant === (VARIANT_DEFAULTS[from.id]?.[s.kind] || s.variant) ? v[s.kind]! : s.variant })) };
}
