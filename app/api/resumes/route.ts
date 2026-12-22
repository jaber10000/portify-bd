import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (isConfiguredAdminEmail(auth.user.email)) return NextResponse.json({ error: "Student accounts only" }, { status: 403 });
  const { data, error } = await supabase.from("resume_documents")
    .select("id,title,template,data,created_at,updated_at")
    .eq("owner_id", auth.user.id).order("updated_at", { ascending: false });
  if (error) return NextResponse.json({ error: `Could not load resumes: ${error.message}` }, { status: 503 });
  return NextResponse.json({ resumes: data || [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (isConfiguredAdminEmail(auth.user.email)) return NextResponse.json({ error: "Student accounts only" }, { status: 403 });
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const id = typeof body?.id === "string" ? body.id : "";
  const title = typeof body?.title === "string" ? body.title.trim().slice(0, 120) : "My Resume";
  const template = typeof body?.template === "string" ? body.template.slice(0, 40) : "classic";
  const data = body?.data;
  if (!uuid.test(id) || !data || typeof data !== "object" || Array.isArray(data)) {
    return NextResponse.json({ error: "A valid resume document is required" }, { status: 400 });
  }
  const encoded = JSON.stringify(data);
  if (encoded.length > 1_500_000) return NextResponse.json({ error: "Resume is too large. Please use a smaller profile photo." }, { status: 413 });
  const row = { id, owner_id: auth.user.id, title: title || "My Resume", template, data, updated_at: new Date().toISOString() };
  const { data: saved, error } = await supabase.from("resume_documents").upsert(row, { onConflict: "id" }).select("id,owner_id,updated_at").single();
  if (error) return NextResponse.json({ error: `Could not save resume: ${error.message}` }, { status: 500 });
  if (!saved || saved.owner_id !== auth.user.id) return NextResponse.json({ error: "Resume ownership verification failed" }, { status: 403 });
  return NextResponse.json({ success: true, id: saved.id, updatedAt: saved.updated_at });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (isConfiguredAdminEmail(auth.user.email)) return NextResponse.json({ error: "Student accounts only" }, { status: 403 });
  const { id } = await request.json().catch(() => ({}));
  if (typeof id !== "string" || !uuid.test(id)) return NextResponse.json({ error: "A valid resume ID is required" }, { status: 400 });
  const { error } = await supabase.from("resume_documents").delete().eq("id", id).eq("owner_id", auth.user.id);
  if (error) return NextResponse.json({ error: `Could not delete resume: ${error.message}` }, { status: 500 });
  return NextResponse.json({ success: true });
}
