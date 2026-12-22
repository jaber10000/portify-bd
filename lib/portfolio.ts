export const THEMES = [
  { id: "ats-classic", name: "ATS Classic", description: "Single-column ATS layout with your photo on the left and name on the right", color: "bg-white", accent: "bg-brand-700" },
  { id: "ats-modern", name: "ATS Modern", description: "Left sidebar with your photo, contact details and skills", color: "bg-teal-50", accent: "bg-teal-700" },
  { id: "ats-executive", name: "ATS Executive", description: "Serif, leadership-style layout with a dark left sidebar", color: "bg-slate-100", accent: "bg-amber-700" },
  { id: "ats-corporate", name: "ATS Corporate", description: "Structured, recruiter-friendly layout with a tinted left sidebar", color: "bg-brand-50", accent: "bg-brand-700" },
  { id: "ats-minimal", name: "ATS Minimal", description: "Quiet, spacious single column with photo left and name right", color: "bg-slate-50", accent: "bg-slate-700" },
  { id: "ats-compact", name: "ATS Compact", description: "Space-efficient layout that fits more on one page", color: "bg-rose-50", accent: "bg-rose-700" },
  { id: "pro-aurora", name: "Aurora", description: "Gradient hero with a round photo", color: "bg-slate-50", accent: "bg-brand-700" },
  { id: "pro-midnight", name: "Midnight", description: "Dark layout with soft violet cards", color: "bg-slate-50", accent: "bg-brand-700" },
  { id: "pro-timeline", name: "Timeline", description: "Experience and education on a clear timeline", color: "bg-slate-50", accent: "bg-brand-700" },
  { id: "pro-editorial", name: "Editorial", description: "Serif magazine style with side headings", color: "bg-slate-50", accent: "bg-brand-700" },
  { id: "pro-bento", name: "Bento", description: "Tiled dashboard-style showcase", color: "bg-slate-50", accent: "bg-brand-700" },
  { id: "pro-terminal", name: "Terminal", description: "Dark monospace look for developers", color: "bg-slate-50", accent: "bg-brand-700" },
] as const;
export type ThemeId = string;
export type Education = { institution: string; degree: string; year: string };
export type Project = { name: string; description: string; link: string; image?: string; problem?: string; solution?: string; results?: string; technologyStack?: string; technologies?: string[]; screenshots?: string[] };
export type Experience = { role: string; organization: string; duration: string; description: string };
export type Certificate = { name: string; issuer: string; year: string; link: string };
export type Achievement = { title: string; organization: string; year: string; description: string };
export type SocialLink = { platform: string; url: string };
export type Portfolio = {
  id: string; title: string; theme: ThemeId; fullName: string; headline: string;
  email: string; phone: string; location: string; bio: string; profileImage?: string;
  skills: string[]; languages: string[]; socialLinks: SocialLink[];
  education: Education[]; projects: Project[]; experience: Experience[];
  certificates: Certificate[]; achievements: Achievement[]; updatedAt?: string;
  seoTitle?: string; seoDescription?: string; ogImage?: string;
  accentColor?: string; fontFamily?: "sans" | "serif" | "mono" | "display"; layout?: "standard" | "wide" | "compact";
  heroLayout?: "centered" | "split" | "minimal" | "editorial";
  animationStyle?: "none" | "fade" | "rise";
  colorPreset?: string;
  status?: "draft" | "published"; slug?: string; customDomain?: string; publishedAt?: string;
  skillLevels?: { name: string; level: number }[];
  blogPosts?: { id: string; title: string; body: string; createdAt: string }[];
  testimonials?: { id: string; quote: string; author: string; role?: string }[];
  jobPreferences?: { desiredRole?: string; availability?: string }; openToWork?: boolean;
  verified?: boolean; verificationStatus?: "none" | "pending" | "verified" | "rejected";
};
export function isThemeId(value: unknown): value is ThemeId { return typeof value === "string" && /^[a-z0-9-]{1,60}$/i.test(value); }
function listKey(userId: string) { return `portifyPortfolios:${userId}`; }
function normalize(data: any, index: number): Portfolio {
  return {
    ...data, id: typeof data.id === "string" ? data.id : `portfolio-${index + 1}`,
    title: data.title || `Portfolio ${index + 1}`, theme: isThemeId(data.theme) ? data.theme : "ats-classic",
    skills: Array.isArray(data.skills) ? data.skills : [], languages: Array.isArray(data.languages) ? data.languages : [],
    socialLinks: Array.isArray(data.socialLinks) ? data.socialLinks : [], education: Array.isArray(data.education) ? data.education : [],
    projects: Array.isArray(data.projects) ? data.projects : [], experience: Array.isArray(data.experience) ? data.experience : [],
    certificates: Array.isArray(data.certificates) ? data.certificates : [], achievements: Array.isArray(data.achievements) ? data.achievements : [],
    skillLevels: Array.isArray(data.skillLevels) ? data.skillLevels : [], blogPosts: Array.isArray(data.blogPosts) ? data.blogPosts : [], testimonials: Array.isArray(data.testimonials) ? data.testimonials : [],
    status: data.status === "published" ? "published" : "draft", fontFamily: data.fontFamily || "sans", layout: data.layout || "standard",
  };
}
export function loadPortfolios(userId: string): Portfolio[] {
  try {
    const saved = localStorage.getItem(listKey(userId));
    const old = saved ? null : localStorage.getItem(`portifyPortfolioDraft:${userId}`);
    const rows: Portfolio[] = saved ? JSON.parse(saved).map(normalize) : old ? [normalize(JSON.parse(old), 0)] : [];
    let changed = !saved && !!old;
    for (const row of rows) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(row.id) && typeof crypto !== "undefined" && "randomUUID" in crypto) {
        row.id = crypto.randomUUID();
        changed = true;
      }
    }
    if (changed) localStorage.setItem(listKey(userId), JSON.stringify(rows));
    return rows;
  } catch { return []; }
}
export function recordActivity(userId: string, action: string, portfolioId?: string) {
  try { const key = `portifyActivity:${userId}`; const rows = JSON.parse(localStorage.getItem(key) || "[]"); rows.unshift({ action, portfolioId: portfolioId || "", createdAt: new Date().toISOString() }); localStorage.setItem(key, JSON.stringify(rows.slice(0, 100))); } catch { /* best effort local activity log */ }
  if (typeof window !== "undefined") void fetch("/api/user/activity", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, portfolioId: portfolioId || null }) }).catch(() => undefined);
}
export function loadActivity(userId: string) { try { return JSON.parse(localStorage.getItem(`portifyActivity:${userId}`) || "[]") as { action: string; portfolioId: string; createdAt: string }[]; } catch { return []; } }
const cloudSyncQueue = new Map<string, Promise<void>>();
export function syncPortfolioToCloud(portfolio: Portfolio): Promise<void> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(portfolio.id)) {
    return Promise.reject(new Error("This portfolio has an invalid ID. Please create it again from the student dashboard."));
  }
  const previous = cloudSyncQueue.get(portfolio.id) || Promise.resolve();
  const next = previous.catch(() => undefined).then(async () => {
    const response = await fetch("/api/portfolio/sync", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save", portfolio }), cache: "no-store",
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || `Cloud save failed (${response.status}).`);
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("portify:cloud-sync", { detail: { id: portfolio.id, status: "saved" } }));
  });
  cloudSyncQueue.set(portfolio.id, next);
  return next.finally(() => { if (cloudSyncQueue.get(portfolio.id) === next) cloudSyncQueue.delete(portfolio.id); });
}
export function replaceLocalPortfolios(userId: string, portfolios: Portfolio[]) {
  localStorage.setItem(listKey(userId), JSON.stringify(portfolios));
}
export function savePortfolio(userId: string, portfolio: Portfolio, options: { sync?: boolean } = {}) {
  const list = loadPortfolios(userId); const index = list.findIndex((item) => item.id === portfolio.id);
  if (index === -1) list.push(portfolio); else list[index] = portfolio;
  replaceLocalPortfolios(userId, list);
  recordActivity(userId, index === -1 ? "Created portfolio" : "Updated portfolio", portfolio.id);
  if (options.sync !== false) void syncPortfolioToCloud(portfolio).catch((error) => {
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("portify:cloud-sync", { detail: { id: portfolio.id, status: "error", message: error instanceof Error ? error.message : "Cloud save failed." } }));
  });
}
export function deletePortfolio(userId: string, id: string) { localStorage.setItem(listKey(userId), JSON.stringify(loadPortfolios(userId).filter((item) => item.id !== id))); if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) void fetch("/api/portfolio/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", portfolio: { id } }) }).catch(() => undefined); }
export function latestPortfolio(list: Portfolio[]) { return [...list].sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))[0]; }
export const SAMPLE_PORTFOLIO: Portfolio = {
  id: "sample", title: "Sample", theme: "ats-classic", fullName: "Rahim Ahmed", headline: "Computer Science Student",
  email: "rahim@example.com", phone: "+880 1XXXXXXXXX", location: "Dhaka, Bangladesh",
  bio: "Passionate about technology, web development and solving real-world problems.", skills: ["React", "JavaScript", "Next.js", "UI Design"],
  languages: ["Bangla", "English"], socialLinks: [],
  education: [{ institution: "Your University", degree: "BSc in Computer Science", year: "2023 - Present" }],
  projects: [{ name: "Campus Event App", description: "An app that helps students find and join university events.", link: "" }],
  experience: [], certificates: [], achievements: [],
};


export function publishPortfolio(userId: string, portfolio: Portfolio, slug: string) {
  const safeSlug = slug.toLowerCase().trim().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  if (!safeSlug) throw new Error("Please enter a valid public URL slug.");
  const existing = loadPortfolios(userId).find((item) => item.slug === safeSlug && item.id !== portfolio.id && item.status === "published");
  if (existing) throw new Error("This public URL is already used by another portfolio in this browser.");
  const published = { ...portfolio, slug: safeSlug, status: "published" as const, publishedAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  savePortfolio(userId, published, { sync: false });
  recordActivity(userId, "Published portfolio", portfolio.id);
  localStorage.setItem(`portifyPublic:${safeSlug}`, JSON.stringify({ ownerId: userId, portfolio: published }));
  return published;
}
export function unpublishPortfolio(userId: string, portfolio: Portfolio) {
  const updated = { ...portfolio, status: "draft" as const, updatedAt: new Date().toISOString() };
  savePortfolio(userId, updated, { sync: false });
  recordActivity(userId, "Unpublished portfolio", portfolio.id);
  if (portfolio.slug) localStorage.removeItem(`portifyPublic:${portfolio.slug}`);
  return updated;
}
export function getPublicPortfolio(slug: string): Portfolio | null {
  try { const item = localStorage.getItem(`portifyPublic:${slug}`); return item ? JSON.parse(item).portfolio as Portfolio : null; } catch { return null; }
}
export function trackPortfolioView(slug: string) {
  const key = `portifyAnalytics:${slug}`; const data = JSON.parse(localStorage.getItem(key) || '{"views":0,"days":[],"devices":{}}');
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const device = /tablet|ipad/i.test(ua) ? "tablet" : /mobile|android|iphone/i.test(ua) ? "mobile" : "desktop";
  data.views += 1; data.days.push(new Date().toISOString().slice(0,10)); data.devices = data.devices || {}; data.devices[device] = (data.devices[device] || 0) + 1;
  localStorage.setItem(key, JSON.stringify(data));
}
export function getPortfolioAnalytics(slug: string) {
  try { const data = JSON.parse(localStorage.getItem(`portifyAnalytics:${slug}`) || '{"views":0,"days":[],"devices":{}}'); return { ...data, devices: data.devices || {} }; } catch { return { views: 0, days: [], devices: {} }; }
}
export function saveVisitorMessage(slug: string, message: { name: string; email: string; body: string }) {
  const key = `portifyMessages:${slug}`; const list = JSON.parse(localStorage.getItem(key) || '[]'); const createdAt = new Date().toISOString();
  list.push({ ...message, createdAt }); localStorage.setItem(key, JSON.stringify(list));
  const noticeKey = `portifyNotifications:${slug}`; const notices = JSON.parse(localStorage.getItem(noticeKey) || '[]'); notices.unshift({ title: "New portfolio message", body: `Message from ${message.name}`, createdAt, read: false }); localStorage.setItem(noticeKey, JSON.stringify(notices.slice(0, 50)));
}
export function getVisitorMessages(slug: string) { try { return JSON.parse(localStorage.getItem(`portifyMessages:${slug}`) || '[]'); } catch { return []; } }
