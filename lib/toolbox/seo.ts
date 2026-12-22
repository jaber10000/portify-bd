/** Pure SEO analysis of one HTML page. No network here; the API route fetches and passes the pieces in. */
export type Status = "pass" | "warn" | "fail" | "info";
export type Check = { id: string; group: string; label: string; status: Status; detail: string; tip?: string; weight: number };
export type Heading = { level: number; text: string };
export type Img = { src: string; alt: string | null; hasSize: boolean; lazy: boolean };
export type Report = {
  url: string; finalUrl: string; fetchedAt: string; status: number; ms: number; bytes: number; redirects: string[];
  title: string; description: string; canonical: string; lang: string; robotsMeta: string; wordCount: number;
  headings: Heading[]; images: Img[]; imageTotal: number; links: { internal: number; external: number; nofollow: number; emptyText: number };
  og: Record<string, string>; twitter: Record<string, string>; schema: string[];
  robotsTxt: { found: boolean; blocksAll: boolean; sitemaps: string[] }; sitemap: { found: boolean; url: string };
  checks: Check[]; score: number; counts: Record<Status, number>;
};
export type Extras = { robotsTxt: string | null; sitemapOk: boolean; sitemapUrl: string };
export type PageInput = { url: string; finalUrl: string; status: number; ms: number; bytes: number; redirects: string[]; headers: Record<string, string>; html: string; truncated: boolean };

const decodeEntities = (s: string) => s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos|nbsp|#39);/gi, (m, e: string) => {
  const l = e.toLowerCase();
  if (l === "amp") return "&"; if (l === "lt") return "<"; if (l === "gt") return ">"; if (l === "quot") return '"'; if (l === "apos" || l === "#39") return "'"; if (l === "nbsp") return " ";
  const n = l[1] === "x" ? parseInt(l.slice(2), 16) : parseInt(l.slice(1), 10);
  try { return Number.isFinite(n) ? String.fromCodePoint(n) : m; } catch { return m; }
});
const text = (h: string) => decodeEntities(h.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
function attrs(tag: string): Record<string, string> {
  const o: Record<string, string> = {}; const re = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  const inner = tag.replace(/^<\s*[a-z0-9-]+/i, "").replace(/\/?>$/, ""); let m: RegExpExecArray | null;
  while ((m = re.exec(inner))) { const k = m[1].toLowerCase(); if (!(k in o)) o[k] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? ""); }
  return o;
}
const abs = (href: string, base: string) => { try { return new URL(href, base).toString(); } catch { return ""; } };
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

export function parseRobotsTxt(body: string | null, origin: string) {
  if (body === null) return { found: false, blocksAll: false, sitemaps: [] as string[] };
  const sitemaps: string[] = []; let blocksAll = false, applies = false, any = false;
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim(); const i = line.indexOf(":"); if (i < 0) continue;
    const k = line.slice(0, i).trim().toLowerCase(), v = line.slice(i + 1).trim();
    if (k === "sitemap") { const s = abs(v, origin); if (s) sitemaps.push(s); }
    else if (k === "user-agent") { if (any && !applies) { /* new group */ } applies = v === "*"; any = true; }
    else if (k === "disallow" && applies && v === "/") blocksAll = true;
  }
  return { found: true, blocksAll, sitemaps };
}

export function analyze(p: PageInput, x: Extras): Report {
  const html = p.html;
  const cleaned = html.replace(/<!--[\s\S]*?-->/g, "");
  const head = (/<head[\s>][\s\S]*?<\/head>/i.exec(cleaned)?.[0]) ?? cleaned.slice(0, 60000);
  const titles = [...head.matchAll(/<title[^>]*>([\s\S]*?)<\/title>/gi)].map(m => text(m[1]));
  const metas = [...head.matchAll(/<meta\b[^>]*>/gi)].map(m => attrs(m[0]));
  const meta = (name: string) => metas.find(m => (m.name || "").toLowerCase() === name)?.content?.trim() ?? "";
  const prop = (n: string) => metas.find(m => (m.property || m.name || "").toLowerCase() === n)?.content?.trim() ?? "";
  const links = [...head.matchAll(/<link\b[^>]*>/gi)].map(m => attrs(m[0]));
  const canonicalRaw = links.find(l => (l.rel || "").toLowerCase().split(/\s+/).includes("canonical"))?.href ?? "";
  const canonical = canonicalRaw ? abs(canonicalRaw, p.finalUrl) : "";
  const icon = links.some(l => /\bicon\b/i.test(l.rel || ""));
  const lang = (/<html\b[^>]*>/i.exec(cleaned) ? attrs(/<html\b[^>]*>/i.exec(cleaned)![0]).lang : "") || "";
  const charset = metas.some(m => m.charset) || metas.some(m => (m["http-equiv"] || "").toLowerCase() === "content-type");
  const viewport = meta("viewport");
  const robotsMeta = meta("robots").toLowerCase(), xrobots = (p.headers["x-robots-tag"] || "").toLowerCase();
  const og: Record<string, string> = {}, twitter: Record<string, string> = {};
  for (const m of metas) { const k = (m.property || m.name || "").toLowerCase(); if (k.startsWith("og:")) og[k.slice(3)] = m.content ?? ""; if (k.startsWith("twitter:")) twitter[k.slice(8)] = m.content ?? ""; }

  const body = (/<body[\s>][\s\S]*<\/body>/i.exec(cleaned)?.[0]) ?? cleaned;
  const schema: string[] = [];
  for (const m of cleaned.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const walk = (v: unknown) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") { const t = (v as Record<string, unknown>)["@type"]; if (typeof t === "string") schema.push(t); else if (Array.isArray(t)) schema.push(...t.map(String)); const g = (v as Record<string, unknown>)["@graph"]; if (g) walk(g); } }; walk(JSON.parse(m[1])); } catch { schema.push("(invalid JSON-LD)"); }
  }
  const noScript = body.replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, " ");
  const headings: Heading[] = [...noScript.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].slice(0, 200).map(m => ({ level: +m[1], text: text(m[2]) }));
  const words = text(noScript.replace(/<(nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, " ")).split(/\s+/).filter(Boolean).length;

  const imgTags = [...noScript.matchAll(/<img\b[^>]*>/gi)].map(m => attrs(m[0]));
  const images: Img[] = imgTags.slice(0, 300).map(a => ({ src: a.src || a["data-src"] || "", alt: "alt" in a ? a.alt : null, hasSize: !!(a.width && a.height), lazy: (a.loading || "").toLowerCase() === "lazy" }));
  const noAlt = imgTags.filter(a => !("alt" in a) && (a.role || "") !== "presentation").length, emptyAlt = imgTags.filter(a => "alt" in a && a.alt.trim() === "").length;
  const noSize = imgTags.filter(a => !(a.width && a.height)).length;

  const aTags = [...noScript.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)];
  const ln = { internal: 0, external: 0, nofollow: 0, emptyText: 0 }; const hostName = host(p.finalUrl);
  for (const m of aTags) {
    const a = attrs(`<a ${m[1]}>`); const href = a.href || ""; if (!href || /^(#|javascript:|mailto:|tel:)/i.test(href)) continue;
    const full = abs(href, p.finalUrl); if (!full) continue;
    host(full) === hostName ? ln.internal++ : ln.external++;
    if (/nofollow/i.test(a.rel || "")) ln.nofollow++;
    if (!text(m[2]) && !/<img\b[^>]*alt=["'][^"']+/i.test(m[2]) && !a["aria-label"] && !a.title) ln.emptyText++;
  }

  const robotsTxt = parseRobotsTxt(x.robotsTxt, new URL(p.finalUrl).origin);
  const title = titles[0] ?? "", description = meta("description");
  const checks: Check[] = []; const add = (id: string, group: string, label: string, status: Status, detail: string, tip?: string, weight = 1) => checks.push({ id, group, label, status, detail, tip, weight });

  // Meta
  if (!title) add("title", "Meta tags", "Title tag", "fail", "The page has no title.", "Add a short, specific <title> of 30 to 60 characters.", 3);
  else if (title.length < 30) add("title", "Meta tags", "Title tag", "warn", `${title.length} characters: “${title}”. A little short.`, "Aim for 30 to 60 characters so it can use the space in search results.", 3);
  else if (title.length > 60) add("title", "Meta tags", "Title tag", "warn", `${title.length} characters: “${title}”. It may be cut off in search results.`, "Keep it under about 60 characters and put the main words first.", 3);
  else add("title", "Meta tags", "Title tag", "pass", `${title.length} characters: “${title}”.`, undefined, 3);
  if (titles.length > 1) add("title-dupe", "Meta tags", "Single title tag", "warn", `${titles.length} title tags were found.`, "Keep only one <title> in the <head>.", 1);
  if (!description) add("desc", "Meta tags", "Meta description", "fail", "The page has no meta description.", "Write a 70 to 160 character summary that makes people want to click.", 3);
  else if (description.length < 70) add("desc", "Meta tags", "Meta description", "warn", `${description.length} characters. Short.`, "Use 70 to 160 characters to describe the page.", 3);
  else if (description.length > 160) add("desc", "Meta tags", "Meta description", "warn", `${description.length} characters. It may be cut off.`, "Trim it to about 160 characters.", 3);
  else add("desc", "Meta tags", "Meta description", "pass", `${description.length} characters.`, undefined, 3);
  add("lang", "Meta tags", "Page language", lang ? "pass" : "warn", lang ? `Language is set to “${lang}”.` : "The <html> tag has no lang attribute.", lang ? undefined : 'Add lang="en" (or "bn") to the <html> tag.', 1);
  add("viewport", "Meta tags", "Mobile viewport", viewport ? "pass" : "fail", viewport ? "A viewport tag is set." : "No viewport meta tag, so the page may not scale on phones.", viewport ? undefined : 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.', 2);
  add("charset", "Meta tags", "Character set", charset ? "pass" : "warn", charset ? "A character set is declared." : "No charset declared.", charset ? undefined : 'Add <meta charset="utf-8"> near the top of the <head>.', 1);

  // Headings
  const h1 = headings.filter(h => h.level === 1);
  if (!h1.length) add("h1", "Headings", "Main heading (H1)", "fail", "No H1 heading was found.", "Use one H1 that says what the page is about.", 3);
  else if (h1.length > 1) add("h1", "Headings", "Main heading (H1)", "warn", `${h1.length} H1 headings were found.`, "Use a single H1 and H2 to H6 for sections.", 3);
  else add("h1", "Headings", "Main heading (H1)", h1[0].text ? "pass" : "warn", h1[0].text ? `“${h1[0].text.slice(0, 90)}”` : "The H1 is empty.", h1[0].text ? undefined : "Put readable text in the H1.", 3);
  let skip = 0; for (let i = 1; i < headings.length; i++) if (headings[i].level > headings[i - 1].level + 1) skip++;
  if (headings.length) add("h-order", "Headings", "Heading order", skip ? "warn" : "pass", skip ? `${skip} place${skip === 1 ? "" : "s"} skip a level (for example H2 to H4).` : "Headings go down one level at a time.", skip ? "Do not skip levels. It helps screen readers and search engines." : undefined, 1);
  const emptyH = headings.filter(h => !h.text).length;
  if (emptyH) add("h-empty", "Headings", "Empty headings", "warn", `${emptyH} heading${emptyH === 1 ? " is" : "s are"} empty.`, "Remove empty headings or add text.", 1);
  add("words", "Content", "Amount of text", words >= 300 ? "pass" : words >= 100 ? "warn" : "fail", `About ${words.toLocaleString()} words of page text.`, words >= 300 ? undefined : "Pages with at least 300 words of useful text tend to rank better.", 2);

  // Images
  if (!imgTags.length) add("img-alt", "Images", "Image alt text", "info", "No images were found in the page HTML.", undefined, 0);
  else add("img-alt", "Images", "Image alt text", noAlt ? "fail" : "pass", noAlt ? `${noAlt} of ${imgTags.length} images have no alt attribute.` : `All ${imgTags.length} images have an alt attribute.`, noAlt ? "Describe each image in the alt attribute. Use alt=\"\" only for pure decoration." : undefined, 3);
  if (emptyAlt) add("img-empty", "Images", "Empty alt text", "info", `${emptyAlt} image${emptyAlt === 1 ? " has" : "s have"} alt="" (treated as decorative).`, "Check that these are really decorative.", 0);
  if (imgTags.length) add("img-size", "Images", "Image width and height", noSize ? "warn" : "pass", noSize ? `${noSize} image${noSize === 1 ? " has" : "s have"} no width and height, which can make the page jump while loading.` : "Images declare their size.", noSize ? "Add width and height attributes." : undefined, 1);

  // Indexing
  if (!canonical) add("canonical", "Indexing", "Canonical link", "warn", "No canonical link found.", 'Add <link rel="canonical" href="…"> pointing to the preferred address of this page.', 2);
  else {
    const same = host(canonical) === host(p.finalUrl);
    add("canonical", "Indexing", "Canonical link", same ? "pass" : "warn", same ? `Canonical: ${canonical}${canonical.replace(/\/$/, "") !== p.finalUrl.replace(/\/$/, "") ? " (differs from the page address)" : ""}` : `Canonical points to another site: ${canonical}`, same ? undefined : "Check this is intentional. Otherwise this page may be dropped from search.", 2);
  }
  const noindex = /noindex/.test(robotsMeta) || /noindex/.test(xrobots), nofollow = /nofollow/.test(robotsMeta) || /nofollow/.test(xrobots);
  add("robots-meta", "Indexing", "Robots meta tag", noindex ? "fail" : nofollow ? "warn" : "pass", noindex ? "This page is set to noindex, so search engines will not list it." : nofollow ? "Links on this page are set to nofollow." : robotsMeta ? `Robots: ${robotsMeta}` : "No blocking directive. The page can be indexed.", noindex ? "Remove noindex if you want this page to appear in search." : undefined, 3);
  add("robots-txt", "Indexing", "robots.txt", !robotsTxt.found ? "warn" : robotsTxt.blocksAll ? "fail" : "pass", !robotsTxt.found ? "No robots.txt found at the site root." : robotsTxt.blocksAll ? "robots.txt blocks every crawler (Disallow: /)." : "robots.txt found and the site is not blocked.", !robotsTxt.found ? "Add a robots.txt that points to your sitemap." : robotsTxt.blocksAll ? "Remove Disallow: / unless the site should stay private." : undefined, 2);
  add("sitemap", "Indexing", "XML sitemap", x.sitemapOk ? "pass" : "warn", x.sitemapOk ? `Sitemap found: ${x.sitemapUrl}` : "No sitemap found in robots.txt or at /sitemap.xml.", x.sitemapOk ? undefined : "Publish a sitemap.xml and list it in robots.txt.", 1);

  // Social
  const ogMissing = ["title", "description", "image"].filter(k => !og[k]);
  add("og", "Social sharing", "Open Graph tags", ogMissing.length === 0 ? "pass" : ogMissing.length === 3 ? "warn" : "warn", ogMissing.length ? `Missing og:${ogMissing.join(", og:")}.` : "og:title, og:description and og:image are set.", ogMissing.length ? "These control how the link looks when shared on Facebook, LinkedIn and WhatsApp." : undefined, 1);
  add("twitter", "Social sharing", "Twitter / X card", twitter.card ? "pass" : "info", twitter.card ? `Card type: ${twitter.card}` : "No twitter:card tag.", twitter.card ? undefined : 'Add <meta name="twitter:card" content="summary_large_image">.', 0);
  add("icon", "Social sharing", "Favicon", icon ? "pass" : "info", icon ? "A favicon link is set." : "No favicon link in the HTML.", icon ? undefined : "Add a favicon so your tab and bookmarks are easy to spot.", 0);
  add("schema", "Social sharing", "Structured data", schema.length ? "pass" : "info", schema.length ? `Found: ${[...new Set(schema)].join(", ")}` : "No JSON-LD structured data found.", schema.length ? undefined : "Structured data (Person, Organization, Article) can earn richer search results.", 0);

  // Technical
  const https = p.finalUrl.startsWith("https:");
  add("https", "Technical", "HTTPS", https ? "pass" : "fail", https ? "The page is served over HTTPS." : "The page is served over plain HTTP.", https ? undefined : "Install an SSL certificate and redirect HTTP to HTTPS.", 3);
  add("speed", "Technical", "Server response", p.ms <= 1000 ? "pass" : p.ms <= 2500 ? "warn" : "fail", `${p.ms} ms to receive the page (measured from our server, includes redirects).`, p.ms <= 1000 ? undefined : "Use caching, a CDN or lighter pages to answer faster.", 2);
  const enc = p.headers["content-encoding"];
  add("gzip", "Technical", "Compression", enc ? "pass" : "warn", enc ? `Compressed with ${enc}.` : "The HTML was sent without gzip or brotli compression.", enc ? undefined : "Turn on gzip or brotli on your host.", 1);
  add("size", "Technical", "HTML size", p.bytes <= 300_000 ? "pass" : "warn", `${(p.bytes / 1024).toFixed(0)} KB of HTML${p.truncated ? " (only the first part was read)" : ""}.`, p.bytes <= 300_000 ? undefined : "Large HTML slows down phones. Move heavy data out of the page.", 1);
  if (p.redirects.length) add("redirects", "Technical", "Redirects", p.redirects.length > 2 ? "warn" : "info", `${p.redirects.length} redirect${p.redirects.length === 1 ? "" : "s"} before the final page.`, p.redirects.length > 2 ? "Link straight to the final address." : undefined, p.redirects.length > 2 ? 1 : 0);
  add("links", "Technical", "Links", ln.internal + ln.external === 0 ? "warn" : ln.emptyText ? "warn" : "pass", `${ln.internal} internal and ${ln.external} external links${ln.emptyText ? `, ${ln.emptyText} with no readable text` : ""}.`, ln.emptyText ? "Give every link readable text or an aria-label." : ln.internal + ln.external === 0 ? "Link to other pages so crawlers can find them." : undefined, 1);
  if (p.status >= 400) add("status", "Technical", "HTTP status", "fail", `The page answered with status ${p.status}.`, "Fix the page so it answers with 200.", 3);

  let got = 0, max = 0; const counts: Record<Status, number> = { pass: 0, warn: 0, fail: 0, info: 0 };
  for (const c of checks) { counts[c.status]++; if (c.weight > 0 && c.status !== "info") { max += c.weight; got += c.weight * (c.status === "pass" ? 1 : c.status === "warn" ? 0.5 : 0); } }
  return {
    url: p.url, finalUrl: p.finalUrl, fetchedAt: new Date().toISOString(), status: p.status, ms: p.ms, bytes: p.bytes, redirects: p.redirects,
    title, description, canonical, lang, robotsMeta, wordCount: words, headings, images: images.slice(0, 100), imageTotal: imgTags.length, links: ln, og, twitter, schema: [...new Set(schema)],
    robotsTxt, sitemap: { found: x.sitemapOk, url: x.sitemapUrl }, checks, score: max ? Math.round((got / max) * 100) : 0, counts,
  };
}
