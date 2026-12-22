import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
import { cleanData } from "@/lib/notes-insights";

const MAX_BYTES = 3_000_000;

export async function GET() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { data, error } = await supabase.from("notes_state").select("data,client_updated_at").eq("user_id", auth.user.id).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 503 });
  return NextResponse.json({ data: data?.data ?? null, updatedAt: Number(data?.client_updated_at || 0) }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: Request) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (isConfiguredAdminEmail(auth.user.email)) return NextResponse.json({ error: "Administrator accounts do not have student notes." }, { status: 403 });

  let body: { data?: unknown; updatedAt?: number };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const updatedAt = Number(body?.updatedAt);
  if (!body?.data || typeof body.data !== "object" || Array.isArray(body.data) || !Number.isFinite(updatedAt) || updatedAt <= 0) return NextResponse.json({ error: "Invalid notes data" }, { status: 400 });

  // cleanData drops unknown fields, caps lengths and counts, so only valid notes are stored.
  const clean = cleanData(body.data);
  if (JSON.stringify(clean).length > MAX_BYTES) return NextResponse.json({ error: "Notes data is too large" }, { status: 413 });

  const { error } = await supabase.from("notes_state").upsert({ user_id: auth.user.id, data: clean, client_updated_at: Math.round(updatedAt), updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 503 });
  return NextResponse.json({ ok: true });
}
