import { NextResponse } from "next/server";
import { gate } from "@/lib/toolbox/server-gate";
import { FetchBlocked, parsePublicUrl, safeFetch } from "@/lib/toolbox/safe-fetch";
import { analyze, parseRobotsTxt } from "@/lib/toolbox/seo";

export const maxDuration = 30;
const noStore = { "Cache-Control": "no-store" };

export async function POST(req: Request) {
  const g = await gate("seo", { max: 10 });
  if ("response" in g) return g.response;
  let body: { url?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  try {
    const target = parsePublicUrl(String(body.url ?? ""));
    const page = await safeFetch(target, { accept: "text/html,application/xhtml+xml" });
    if (!/html|xml/i.test(page.contentType) && page.body.trimStart()[0] !== "<") return NextResponse.json({ error: `That address returned ${page.contentType || "a file"}, not a web page.` }, { status: 422, headers: noStore });
    const origin = new URL(page.url).origin;
    const side = async (path: string, max = 300_000) => { try { const r = await safeFetch(new URL(path, origin), { timeout: 6000, maxBytes: max, accept: "*/*", maxRedirects: 3 }); return r.status === 200 ? r : null; } catch { return null; } };
    const robots = await side("/robots.txt");
    const rb = parseRobotsTxt(robots?.body ?? null, origin);
    let sitemapUrl = "", sitemapOk = false;
    for (const cand of [...rb.sitemaps.slice(0, 2), new URL("/sitemap.xml", origin).toString()]) {
      const r = await side(cand, 100_000);
      if (r && /<(urlset|sitemapindex)\b/i.test(r.body.slice(0, 5000))) { sitemapOk = true; sitemapUrl = cand; break; }
    }
    const report = analyze({ url: target.toString(), finalUrl: page.url, status: page.status, ms: page.ms, bytes: page.bytes, redirects: page.redirects, headers: page.headers, html: page.body, truncated: page.truncated }, { robotsTxt: robots ? robots.body : null, sitemapOk, sitemapUrl });
    return NextResponse.json({ report }, { headers: noStore });
  } catch (e) {
    const msg = e instanceof FetchBlocked ? e.message : "The page could not be checked.";
    return NextResponse.json({ error: msg }, { status: e instanceof FetchBlocked ? 422 : 500, headers: noStore });
  }
}
