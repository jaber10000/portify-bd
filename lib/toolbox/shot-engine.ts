/* eslint-disable @typescript-eslint/no-explicit-any */
import fs from "node:fs";
import { assertPublicHost } from "./safe-fetch";
import { MAX_PAGE_HEIGHT, type Device } from "./shot-devices";

/**
 * Takes a screenshot with puppeteer-core when it is installed, otherwise falls back to an external screenshot service.
 * Install for your own server:  npm i puppeteer-core            (and a local Chrome, or set SCREENSHOT_CHROME_PATH)
 * Serverless (Vercel etc.):     npm i puppeteer-core @sparticuz/chromium
 */
export class ShotUnavailable extends Error {}
export type ShotOptions = { url: string; device: Device; fullPage: boolean; format: "png" | "jpeg" };

const CHROME_PATHS = [process.env.SCREENSHOT_CHROME_PATH, process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].filter(Boolean) as string[];
const dynamicImport = (name: string): Promise<any> => import(/* webpackIgnore: true */ /* turbopackIgnore: true */ name);

let browserPromise: Promise<any> | null = null, idle: ReturnType<typeof setTimeout> | null = null, active = 0;
const waiters: (() => void)[] = [];
async function slot() { if (active >= 2) await new Promise<void>(r => waiters.push(r)); active++; }
function release() { active--; waiters.shift()?.(); }

async function getBrowser() {
  browserPromise ??= (async () => {
    let pptr: any;
    try { pptr = await dynamicImport("puppeteer-core"); } catch { throw new ShotUnavailable("puppeteer-core is not installed"); }
    pptr = pptr.default ?? pptr;
    let executablePath = CHROME_PATHS.find(p => { try { return fs.existsSync(p); } catch { return false; } });
    let args = ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--hide-scrollbars"];
    let headless: any = true;
    if (!executablePath) {
      try { const c = (await dynamicImport("@sparticuz/chromium")); const cc = c.default ?? c; executablePath = await cc.executablePath(); args = [...cc.args, ...args]; headless = "shell"; } catch { throw new ShotUnavailable("No Chrome found"); }
    }
    const b = await pptr.launch({ executablePath, args, headless });
    b.on("disconnected", () => { browserPromise = null; });
    return b;
  })().catch(e => { browserPromise = null; throw e; });
  const b = await browserPromise;
  if (idle) clearTimeout(idle);
  idle = setTimeout(() => { browserPromise?.then(x => x.close()).catch(() => {}); browserPromise = null; }, 60_000);
  return b;
}

const hostOk = new Map<string, number>();
async function allowedHost(host: string) {
  const t = hostOk.get(host); if (t && Date.now() - t < 60_000) return true;
  try { await assertPublicHost(host); hostOk.set(host, Date.now()); if (hostOk.size > 500) hostOk.clear(); return true; } catch { return false; }
}

async function viaChrome(o: ShotOptions): Promise<Buffer> {
  const browser = await getBrowser();
  const ctx = browser.createBrowserContext ? await browser.createBrowserContext() : browser;
  const page = await ctx.newPage();
  try {
    const d = o.device;
    await page.setViewport({ width: d.width, height: d.height, deviceScaleFactor: d.scale, isMobile: d.mobile, hasTouch: d.mobile });
    if (d.ua) await page.setUserAgent(d.ua);
    await page.setRequestInterception(true);
    page.on("request", async (req: any) => {
      try {
        const u = new URL(req.url());
        if (u.protocol === "data:" || u.protocol === "blob:" || u.protocol === "about:") return req.continue();
        if (!/^https?:$/.test(u.protocol) || !(await allowedHost(u.hostname))) return req.abort("blockedbyclient");
        if (req.resourceType() === "media") return req.abort();
        req.continue();
      } catch { try { req.abort(); } catch { /* closed */ } }
    });
    try { await page.goto(o.url, { waitUntil: "networkidle2", timeout: 22_000 }); }
    catch (e: any) { if (!/timeout/i.test(String(e?.message))) throw e; }
    await new Promise(r => setTimeout(r, 600));
    // Scroll down in steps so lazy images and reveal-on-scroll sections load, then come back to the top.
    await page.evaluate(async (cap: number) => {
      await new Promise<void>(res => {
        let y = 0; const step = Math.max(300, Math.floor(window.innerHeight * 0.8));
        const t = setInterval(() => { window.scrollTo(0, y); y += step; if (y >= Math.min(document.documentElement.scrollHeight, cap) + step) { clearInterval(t); window.scrollTo(0, 0); setTimeout(res, 400); } }, 120);
      });
    }, MAX_PAGE_HEIGHT);
    const h = o.fullPage ? Math.min(MAX_PAGE_HEIGHT, Math.max(d.height, await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0)))) : d.height;
    const shot = await page.screenshot({ type: o.format, ...(o.format === "jpeg" ? { quality: 86 } : {}), clip: { x: 0, y: 0, width: d.width, height: h }, captureBeyondViewport: o.fullPage });
    return Buffer.from(shot);
  } finally { try { await page.close(); } catch { /* ignore */ } try { if (ctx !== browser) await ctx.close(); } catch { /* ignore */ } }
}

async function viaMicrolink(o: ShotOptions): Promise<Buffer> {
  if (process.env.SCREENSHOT_EXTERNAL === "off") throw new ShotUnavailable("External screenshots are switched off");
  const d = o.device, q = new URLSearchParams({
    url: o.url, screenshot: "true", meta: "false", embed: "screenshot.url", fullPage: String(o.fullPage), type: o.format, waitUntil: "networkidle2",
    "viewport.width": String(d.width), "viewport.height": String(d.height), "viewport.deviceScaleFactor": String(Math.min(2, d.scale)), "viewport.isMobile": String(d.mobile), "viewport.hasTouch": String(d.mobile),
    scrollTo: "bottom",
  });
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 45_000);
  try {
    const res = await fetch(`https://api.microlink.io/?${q}`, { signal: ctl.signal, headers: process.env.MICROLINK_API_KEY ? { "x-api-key": process.env.MICROLINK_API_KEY } : {}, redirect: "follow" });
    const type = res.headers.get("content-type") || "";
    if (!res.ok || !/^image\//.test(type)) throw new Error(res.status === 429 ? "The free screenshot service is busy. Try again in a minute." : "The screenshot service could not capture this page.");
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 25_000_000) throw new Error("The screenshot is too large.");
    return buf;
  } finally { clearTimeout(timer); }
}

export async function takeScreenshot(o: ShotOptions): Promise<{ data: Buffer; via: "chrome" | "service" }> {
  await slot();
  try {
    try { return { data: await viaChrome(o), via: "chrome" }; }
    catch (e) { if (!(e instanceof ShotUnavailable)) throw e; }
    return { data: await viaMicrolink(o), via: "service" };
  } finally { release(); }
}
