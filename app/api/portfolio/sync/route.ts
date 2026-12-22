import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const { data, error } = await supabase
    .from("portfolios")
    .select("id,title,slug,status,theme,data,created_at,updated_at,published_at")
    .eq("owner_id", auth.user.id)
    .order("updated_at", { ascending: false });
  if (error) return NextResponse.json({ error: `Could not load cloud portfolios: ${error.message}` }, { status: 503 });

  const portfolios = (data || []).map((row) => ({
    ...(row.data || {}), id: row.id, title: row.title, slug: row.slug,
    status: row.status === "published" ? "published" : "draft", theme: row.theme,
    updatedAt: row.updated_at, publishedAt: row.published_at || undefined,
  }));
  return NextResponse.json({ portfolios, source: "supabase" }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  const ownerId = auth?.user?.id;
  if (authError || !ownerId) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (isConfiguredAdminEmail(auth.user?.email)) return NextResponse.json({ error: "Administrator accounts cannot use student portfolio actions." }, { status: 403 });

  let body: { portfolio?: Record<string, unknown>; action?: "save" | "delete" };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const portfolio = body.portfolio;
  if (!portfolio || typeof portfolio !== "object" || typeof portfolio.id !== "string" || !uuid.test(portfolio.id)) {
    return NextResponse.json({ error: "A valid portfolio is required" }, { status: 400 });
  }

  if (body.action === "delete") {
    const { error } = await supabase.from("portfolios").delete().eq("id", portfolio.id).eq("owner_id", ownerId);
    if (error) return NextResponse.json({ error: `Could not delete cloud portfolio: ${error.message}` }, { status: 500 });
    return NextResponse.json({ success: true });
  }

  const serviceUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (serviceUrl && serviceKey) {
    const adminDb = createSupabaseClient(serviceUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: settings, error: settingsError } = await adminDb.from("platform_settings").select("config").eq("id", 1).maybeSingle();
    if (settingsError && !/does not exist|schema cache/i.test(settingsError.message)) {
      return NextResponse.json({ error: `Could not read platform settings: ${settingsError.message}` }, { status: 503 });
    }
    const config = settings?.config || {};
    if (config.maintenanceMode === true) return NextResponse.json({ error: "Portify BD is temporarily under maintenance." }, { status: 503 });
    const { data: existing, error: existingError } = await supabase.from("portfolios").select("id").eq("id", portfolio.id).eq("owner_id", ownerId).maybeSingle();
    if (existingError) return NextResponse.json({ error: `Could not verify portfolio ownership: ${existingError.message}` }, { status: 503 });
    if (!existing) {
      const { count, error: countError } = await supabase.from("portfolios").select("id", { count: "exact", head: true }).eq("owner_id", ownerId);
      if (countError) return NextResponse.json({ error: `Could not check portfolio limit: ${countError.message}` }, { status: 503 });
      const limit = Math.max(1, Math.min(100, Number(config.maxPortfoliosPerUser) || 5));
      if ((count || 0) >= limit) return NextResponse.json({ error: `Your account reached the portfolio limit (${limit}).` }, { status: 403 });
    }
  }

  const status = portfolio.status === "published" ? "published" : "draft";
  const row = {
    id: portfolio.id, owner_id: ownerId,
    title: typeof portfolio.title === "string" ? portfolio.title.slice(0, 180) : "My Portfolio",
    slug: typeof portfolio.slug === "string" ? portfolio.slug.slice(0, 100) : null,
    status, theme: typeof portfolio.theme === "string" ? portfolio.theme.slice(0, 60) : "ats-classic",
    data: { ...portfolio, status }, updated_at: new Date().toISOString(),
    published_at: status === "published" ? (typeof portfolio.publishedAt === "string" ? portfolio.publishedAt : new Date().toISOString()) : null,
  };
  const { data: saved, error } = await supabase.from("portfolios").upsert(row, { onConflict: "id" }).select("id,owner_id").single();
  if (error) return NextResponse.json({ error: `Supabase did not save this portfolio: ${error.message}` }, { status: 500 });
  if (!saved || saved.owner_id !== ownerId) return NextResponse.json({ error: "Portfolio owner verification failed." }, { status: 403 });

  // Ensure the student's profile row exists even on projects where the auth trigger was installed late.
  const fullName = String(auth.user.user_metadata?.full_name || portfolio.fullName || "").slice(0, 160);
  const { error: profileError } = await supabase.from("profiles").upsert({ id: ownerId, full_name: fullName }, { onConflict: "id", ignoreDuplicates: true });
  if (profileError) return NextResponse.json({ error: `Portfolio saved, but the student profile row is missing: ${profileError.message}` }, { status: 503 });

  await supabase.from("user_activity").insert({ user_id: ownerId, action: "Saved portfolio", portfolio_id: portfolio.id });
  return NextResponse.json({ success: true, portfolioId: saved.id, source: "supabase" });
}
