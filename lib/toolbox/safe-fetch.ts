import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";

/** Server-side fetch for public websites only. Blocks private networks, checks every redirect and the real connection address. */
export class FetchBlocked extends Error {}

const ALLOWED_PORTS = new Set(["", "80", "443", "8080", "8443"]);

function v4Private(ip: string) {
  const [a, b, c] = ip.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168) || (a === 192 && b === 0 && c === 0) || (a === 192 && b === 0 && c === 2) || (a === 198 && (b === 18 || b === 19)) || (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113);
}
export function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) return v4Private(ip);
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    const mapped = l.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/); if (mapped) return v4Private(mapped[1]);
    const hex = l.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/); if (hex) { const n = (parseInt(hex[1], 16) << 16) | parseInt(hex[2], 16); return v4Private([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".")); }
    return l === "::" || l === "::1" || /^f[cd]/.test(l) || /^fe[89ab]/.test(l) || l.startsWith("ff") || l.startsWith("64:ff9b") || l.startsWith("2001:db8") || l.startsWith("2002:");
  }
  return true;
}

/** Normalise user input ("example.com") into a safe http(s) URL, or throw a readable error. */
export function parsePublicUrl(input: string): URL {
  let t = String(input || "").trim();
  if (!t) throw new FetchBlocked("Enter a website address.");
  if (t.length > 2000) throw new FetchBlocked("That address is too long.");
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) t = `https://${t}`;
  let u: URL; try { u = new URL(t); } catch { throw new FetchBlocked("That does not look like a web address."); }
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new FetchBlocked("Only http and https addresses can be checked.");
  if (u.username || u.password) throw new FetchBlocked("Addresses with a username or password are not allowed.");
  if (!ALLOWED_PORTS.has(u.port)) throw new FetchBlocked("Only the standard web ports (80, 443, 8080, 8443) are allowed.");
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!h || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".lan") || h.endsWith(".home.arpa") || (!h.includes(".") && !net.isIP(h))) throw new FetchBlocked("Private and local addresses cannot be checked. Use a public website.");
  if (net.isIP(h) && isPrivateIp(h)) throw new FetchBlocked("Private and local addresses cannot be checked. Use a public website.");
  u.hash = "";
  return u;
}

/** Resolve a host and refuse it if any answer is private. */
export async function assertPublicHost(host: string) {
  const h = host.replace(/^\[|\]$/g, "");
  if (net.isIP(h)) { if (isPrivateIp(h)) throw new FetchBlocked("That address points to a private network."); return; }
  let list: dns.LookupAddress[];
  try { list = await dns.promises.lookup(h, { all: true }); } catch { throw new FetchBlocked("That website address could not be found."); }
  if (!list.length || list.some(a => isPrivateIp(a.address))) throw new FetchBlocked("That address points to a private network.");
}

// Used as the socket `lookup`, so the address we validate is the address we connect to (no DNS rebinding gap).
const guardedLookup = ((hostname: string, opts: any, cb: any) => {
  dns.lookup(hostname, { all: true, family: opts?.family || 0 }, (err, addrs) => {
    if (err) return cb(err);
    if (!addrs.length || addrs.some(a => isPrivateIp(a.address))) return cb(new FetchBlocked("That address points to a private network."));
    if (opts?.all) return cb(null, addrs);
    cb(null, addrs[0].address, addrs[0].family);
  });
}) as unknown as net.LookupFunction;

export type Fetched = { url: string; status: number; headers: Record<string, string>; body: string; bytes: number; ms: number; redirects: string[]; truncated: boolean; contentType: string };

function once(u: URL, opts: { timeout: number; maxBytes: number; accept: string }): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer; truncated: boolean }> {
  return new Promise((resolve, reject) => {
    const lib = u.protocol === "https:" ? https : http;
    const req = lib.request(u, {
      method: "GET", lookup: guardedLookup, timeout: opts.timeout,
      headers: { "user-agent": "Mozilla/5.0 (compatible; PortifyChecker/1.0; +https://portify.app)", accept: opts.accept, "accept-encoding": "gzip, deflate, br", "accept-language": "en" },
    }, res => {
      const enc = String(res.headers["content-encoding"] || "").toLowerCase();
      let stream: NodeJS.ReadableStream = res;
      if (enc === "gzip") stream = res.pipe(zlib.createGunzip()); else if (enc === "deflate") stream = res.pipe(zlib.createInflate()); else if (enc === "br") stream = res.pipe(zlib.createBrotliDecompress());
      const chunks: Buffer[] = []; let total = 0, truncated = false, finished = false;
      const end = () => { if (finished) return; finished = true; resolve({ status: res.statusCode || 0, headers: res.headers, body: Buffer.concat(chunks), truncated }); };
      stream.on("data", (c: Buffer) => { if (finished) return; total += c.length; if (total > opts.maxBytes) { chunks.push(c.subarray(0, c.length - (total - opts.maxBytes))); truncated = true; res.destroy(); end(); } else chunks.push(c); });
      stream.on("end", end); stream.on("error", e => { if (!finished) { finished = true; reject(e); } }); if (stream === res) res.on("close", end);
    });
    req.on("timeout", () => req.destroy(new FetchBlocked("The website took too long to answer.")));
    req.on("error", e => reject(e instanceof FetchBlocked ? e : new FetchBlocked(e.message?.includes("private") ? e.message : `Could not reach the website (${(e as NodeJS.ErrnoException).code || e.message}).`)));
    req.end();
  });
}

function decode(buf: Buffer, contentType: string): string {
  const m = /charset=["']?([\w-]+)/i.exec(contentType) || /<meta[^>]+charset=["']?([\w-]+)/i.exec(buf.subarray(0, 4096).toString("latin1"));
  const cs = (m?.[1] || "utf-8").toLowerCase();
  try { return new TextDecoder(cs).decode(buf); } catch { return buf.toString("utf8"); }
}

export async function safeFetch(input: string | URL, o: { timeout?: number; maxBytes?: number; accept?: string; maxRedirects?: number } = {}): Promise<Fetched> {
  const t0 = Date.now(), redirects: string[] = [];
  let u = typeof input === "string" ? parsePublicUrl(input) : input;
  for (let hop = 0; hop <= (o.maxRedirects ?? 5); hop++) {
    u = parsePublicUrl(u.toString());
    await assertPublicHost(u.hostname);
    const r = await once(u, { timeout: o.timeout ?? 10000, maxBytes: o.maxBytes ?? 2_000_000, accept: o.accept ?? "text/html,application/xhtml+xml,*/*;q=0.8" });
    const loc = r.headers.location;
    if (r.status >= 300 && r.status < 400 && loc) { redirects.push(`${r.status} ${u.toString()}`); u = new URL(String(loc), u); continue; }
    const headers: Record<string, string> = {}; for (const [k, v] of Object.entries(r.headers)) headers[k] = Array.isArray(v) ? v.join(", ") : String(v ?? "");
    const contentType = headers["content-type"] || "";
    return { url: u.toString(), status: r.status, headers, body: decode(r.body, contentType), bytes: r.body.length, ms: Date.now() - t0, redirects, truncated: r.truncated, contentType };
  }
  throw new FetchBlocked("The website redirected too many times.");
}
