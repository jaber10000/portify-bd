import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";

const KEYS = ["tasks", "minutes", "sessions", "skills", "blocked", "durations", "focusMode"] as const;
const MAX_BYTES = 400_000;

export async function GET() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { data, error } = await supabase.from("focus_state").select("data,client_updated_at").eq("user_id", auth.user.id).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 503 });
  return NextResponse.json({ data: data?.data ?? null, updatedAt: Number(data?.client_updated_at || 0) }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: Request) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (isConfiguredAdminEmail(auth.user.email)) return NextResponse.json({ error: "Administrator accounts do not have Focus Mate data." }, { status: 403 });

  let body: { data?: Record<string, unknown>; updatedAt?: number };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const raw = body?.data;
  const updatedAt = Number(body?.updatedAt);
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || !Number.isFinite(updatedAt) || updatedAt <= 0) return NextResponse.json({ error: "Invalid focus data" }, { status: 400 });

  const clean: Record<string, unknown> = {};
  for (const key of KEYS) if (key in raw) clean[key] = raw[key];
  if (Array.isArray(clean.tasks) && clean.tasks.length > 2000) return NextResponse.json({ error: "Too many tasks" }, { status: 413 });
  if (JSON.stringify(clean).length > MAX_BYTES) return NextResponse.json({ error: "Focus data is too large" }, { status: 413 });

  const { error } = await supabase.from("focus_state").upsert({ user_id: auth.user.id, data: clean, client_updated_at: Math.round(updatedAt), updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 503 });
  return NextResponse.json({ ok: true });
}
