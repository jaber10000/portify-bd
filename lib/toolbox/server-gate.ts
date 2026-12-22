import { NextResponse } from "next/server";
import { createClient as createDb } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
import type { ToolId } from "./config";

const hits = new Map<string, number[]>();
/** Per-person limit. Memory is per server instance, so on serverless this is a soft limit that still stops accidental floods. */
function limited(key: string, max: number, windowMs: number) {
  const now = Date.now(), list = (hits.get(key) ?? []).filter(t => now - t < windowMs);
  if (list.length >= max) { hits.set(key, list); return true; }
  list.push(now); hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some(t => now - t < windowMs)) hits.delete(k);
  return false;
}

/** Signed-in users only, tool must not be turned off by an admin, and a request limit. */
export async function gate(tool: ToolId, opts: { max: number; windowMs?: number; weight?: number }): Promise<{ ok: true; userId: string; admin: boolean } | { ok: false; response: NextResponse }> {
  const supa = await createClient();
  const { data, error } = await supa.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return { ok: false, response: NextResponse.json({ error: "Sign in to use this tool." }, { status: 401 }) };
  const admin = isConfiguredAdminEmail(String(claims.email || ""));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!admin && url && key) {
    try {
      const db = createDb(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
      const { data: row } = await db.from("platform_settings").select("config").eq("id", 1).maybeSingle();
      if ((row?.config as { toolbox?: Record<string, boolean> } | null)?.toolbox?.[tool] === false) return { ok: false, response: NextResponse.json({ error: "An administrator has turned this tool off." }, { status: 403 }) };
    } catch { /* settings unavailable: do not block */ }
  }
  for (let i = 0; i < (opts.weight ?? 1); i++) if (limited(`${tool}:${claims.sub}`, opts.max, opts.windowMs ?? 60_000)) return { ok: false, response: NextResponse.json({ error: "Too many requests. Wait a minute and try again." }, { status: 429 }) };
  return { ok: true, userId: String(claims.sub), admin };
}
