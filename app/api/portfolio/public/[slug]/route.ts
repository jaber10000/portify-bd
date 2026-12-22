import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Public portfolio service is not configured" }, { status: 503 });
  const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await db.from("portfolios").select("id,data").eq("slug", slug).eq("status", "published").maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data?.data) return NextResponse.json({ error: "Portfolio not found" }, { status: 404 });
  const { error: viewError } = await db.from("portfolio_views").insert({ portfolio_id: data.id });
  if (viewError) return NextResponse.json({ error: "Portfolio loaded, but view analytics could not be recorded" }, { status: 200, headers: { "X-Analytics-Status": "unavailable" } });
  return NextResponse.json({ portfolio: data.data });
}
