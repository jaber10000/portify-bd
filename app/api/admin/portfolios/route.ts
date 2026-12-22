import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";

function databaseError(error: { message?: string } | null, context: string) {
  const message = error?.message || "Unknown database error";
  const missing = /schema cache|could not find the table|relation .* does not exist|column .* does not exist/i.test(message);
  return NextResponse.json(
    { error: missing ? `Database setup is incomplete for ${context}. Run supabase/INSTALL-ADMIN-PORTAL.sql in Supabase SQL Editor, then wait for the schema cache to reload. Details: ${message}` : message },
    { status: missing ? 503 : 500 },
  );
}

function completionScore(data: any) { const d=data||{}; const checks=[!!(d.fullName||d.full_name),!!d.headline,!!d.bio,Array.isArray(d.skills)&&d.skills.length>0,Array.isArray(d.education)&&d.education.length>0,Array.isArray(d.projects)&&d.projects.length>0,!!d.email,Array.isArray(d.socialLinks)&&d.socialLinks.length>0]; return Math.round(checks.filter(Boolean).length/checks.length*100);}

async function getAdmin() {
  const auth = await createServerClient();
  const { data, error } = await auth.auth.getClaims();
  if (error || !data?.claims) return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const email = String(data.claims.email || "").toLowerCase();
  const allow = (process.env.PORTIFY_ADMIN_EMAILS || "").split(",").map(v => v.trim().toLowerCase()).filter(Boolean);
  if (!allow.includes(email)) return { response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return { response: NextResponse.json({ error: "Configure the server-only SUPABASE_SERVICE_ROLE_KEY." }, { status: 503 }) };
  return { db: createSupabaseClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } }) };
}

export async function GET(request: Request) {
  const access = await getAdmin(); if ("response" in access) return access.response;
  const { searchParams } = new URL(request.url);
  const search = (searchParams.get("q") || "").trim().slice(0, 100);
  const status = searchParams.get("status");
  const theme = searchParams.get("theme");
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = 50;
  let query = access.db.from("portfolios").select("id,owner_id,title,slug,theme,status,created_at,updated_at,published_at,is_featured,data", { count: "exact" }).order("created_at", { ascending: false });
  if (["draft", "published", "unpublished"].includes(status || "")) query = query.eq("status", status!);
  if (theme) query = query.eq("theme", theme);
  if (search) { const safe = search.replace(/[%_]/g, "\\\\$&"); const { data: matches } = await access.db.from("profiles").select("id").ilike("full_name", `%${safe}%`).limit(100); const ids = (matches || []).map(row => row.id); query = query.or(`title.ilike.%${safe}%,owner_id.in.(${ids.join(",") || "00000000-0000-0000-0000-000000000000"})`); }
  const { data, error, count } = await query.range((page - 1) * pageSize, page * pageSize - 1);
  if (error) return databaseError(error, "portfolio moderation");
  const ownerIds = [...new Set((data || []).map(row => row.owner_id))];
  const { data: profiles, error: profileError } = ownerIds.length ? await access.db.from("profiles").select("id,full_name").in("id", ownerIds) : { data: [], error: null };
  if (profileError) return databaseError(profileError, "portfolio owner lookup");
  const names = new Map((profiles || []).map(row => [row.id, row.full_name]));
  const ids = (data || []).map(row => row.id);
  const [{ data: downloadRows, error: downloadError }, { data: viewRows, error: viewError }] = await Promise.all([
    ids.length ? access.db.from("portfolio_downloads").select("portfolio_id").in("portfolio_id", ids) : Promise.resolve({ data: [], error: null }),
    ids.length ? access.db.from("portfolio_views").select("portfolio_id").in("portfolio_id", ids) : Promise.resolve({ data: [], error: null }),
  ]);
  if (downloadError || viewError) return databaseError(downloadError || viewError, "portfolio views and downloads");
  const counts = new Map<string, number>(), views = new Map<string, number>();
  for (const row of downloadRows || []) counts.set(row.portfolio_id, (counts.get(row.portfolio_id) || 0) + 1);
  for (const row of viewRows || []) views.set(row.portfolio_id, (views.get(row.portfolio_id) || 0) + 1);
  return NextResponse.json({ portfolios: (data || []).map(row => ({ ...row, ownerName: names.get(row.owner_id) || "Student", downloads: counts.get(row.id) || 0, views: views.get(row.id) || 0, completion: completionScore(row.data) })), total: count || 0, page, pageSize });
}

export async function POST(request: Request) {
  const access = await getAdmin(); if ("response" in access) return access.response;
  let body: { id?: string; action?: string }; try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (!body.id || !["unpublish", "republish", "delete", "feature", "unfeature"].includes(body.action || "")) return NextResponse.json({ error: "Invalid moderation action" }, { status: 400 });
  if (body.action === "feature" || body.action === "unfeature") {
    const { error } = await access.db.from("portfolios").update({ is_featured: body.action === "feature", updated_at: new Date().toISOString() }).eq("id", body.id);
    if (error) return databaseError(error, "portfolio moderation");
  } else if (body.action === "delete") {
    const { error } = await access.db.from("portfolios").delete().eq("id", body.id);
    if (error) return databaseError(error, "portfolio moderation");
  } else {
    const status = body.action === "unpublish" ? "unpublished" : "published";
    const { error } = await access.db.from("portfolios").update({ status, updated_at: new Date().toISOString() }).eq("id", body.id);
    if (error) return databaseError(error, "portfolio moderation");
  }
  return NextResponse.json({ success: true });
}
