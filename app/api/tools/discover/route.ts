import { NextResponse } from "next/server";
import { gate } from "@/lib/toolbox/server-gate";
import { FetchBlocked, parsePublicUrl, safeFetch } from "@/lib/toolbox/safe-fetch";

export const maxDuration = 30;
const MAX_PAGES = 12;
const SKIP = /\.(pdf|png|jpe?g|gif|webp|svg|ico|zip|rar|7z|mp4|mp3|webm|css|js|json|xml|txt|docx?|xlsx?|pptx?)$/i;
const strip = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const hostOf = (u: URL) => u.hostname.replace(/^www\./, "");

export async function POST(req: Request) {
  const g = await gate("screenshot", { max: 30 });
  if ("response" in g) return g.response;
  let body: { url?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  try {
    const start = parsePublicUrl(String(body.url ?? ""));
    const page = await safeFetch(start);
    const base = new URL(page.url), found = new Map<string, string>();
    const add = (href: string, label: string) => {
      let u: URL; try { u = new URL(href, base); } catch { return; }
      if (!/^https?:$/.test(u.protocol) || hostOf(u) !== hostOf(base) || SKIP.test(u.pathname)) return;
      u.hash = ""; if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/$/, "");
      const key = u.origin + u.pathname + u.search; if (!found.has(key) && found.size < 60) found.set(key, label);
    };
    add(base.toString(), "Home");
    const html = page.body.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ");
    const nav = [...html.matchAll(/<(nav|header)\b[\s\S]*?<\/\1>/gi)].map(m => m[0]).join(" ");
    for (const src of [nav, html]) for (const m of src.matchAll(/<a\b[^>]*?href\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi)) { const h = m[1] ?? m[2] ?? ""; if (h && !/^(#|mailto:|tel:|javascript:)/i.test(h)) add(h, strip(m[3]).slice(0, 60)); }
    if (found.size < 4) {
      try {
        const sm = await safeFetch(new URL("/sitemap.xml", base.origin), { timeout: 6000, maxBytes: 200_000, accept: "*/*", maxRedirects: 2 });
        if (sm.status === 200) for (const m of sm.body.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) add(m[1], "");
      } catch { /* no sitemap */ }
    }
    const pages = [...found.entries()].slice(0, MAX_PAGES).map(([url, label]) => {
      const u = new URL(url); const fallback = u.pathname === "/" ? "Home" : decodeURIComponent(u.pathname.split("/").filter(Boolean).pop() || "Page").replace(/[-_]+/g, " ");
      return { url, label: label || fallback };
    });
    return NextResponse.json({ origin: base.origin, pages, more: found.size > MAX_PAGES }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const blocked = e instanceof FetchBlocked;
    return NextResponse.json({ error: blocked ? e.message : "The pages could not be listed." }, { status: blocked ? 422 : 500 });
  }
}
