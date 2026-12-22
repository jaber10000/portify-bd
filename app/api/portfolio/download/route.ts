import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";

export async function POST(request: Request) {
  const auth = await createServerClient();
  const { data, error } = await auth.auth.getClaims();
  if (error || !data?.claims?.sub) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (isConfiguredAdminEmail(String(data.claims.email || ""))) return NextResponse.json({ error: "Administrator accounts do not use student portfolio downloads." }, { status: 403 });
  let body: { portfolioId?: string; format?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  if (!body.portfolioId || !/^[0-9a-f-]{36}$/i.test(body.portfolioId)) return NextResponse.json({ error: "Cloud portfolio ID required" }, { status: 400 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Download analytics is not configured" }, { status: 503 });
  const db = createSupabaseClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: portfolio, error: portfolioError } = await db.from("portfolios").select("id,owner_id").eq("id", body.portfolioId).maybeSingle();
  if (portfolioError) return NextResponse.json({ error: portfolioError.message }, { status: 500 });
  if (!portfolio || portfolio.owner_id !== data.claims.sub) return NextResponse.json({ error: "Portfolio not found" }, { status: 404 });
  const format = body.format === "print" ? "print" : "pdf";
  const { error: insertError } = await db.from("portfolio_downloads").insert({ portfolio_id: portfolio.id, owner_id: portfolio.owner_id, format });
  if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
