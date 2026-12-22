import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const SELECT_FIELDS = "id,title,body,created_at,read_at";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function schemaError(error: { code?: string; message?: string }) {
  const message = error.message || "Unknown database error";
  const missing = error.code === "42P01" || error.code === "42703" || /relation .* does not exist|column .* does not exist|schema cache/i.test(message);
  if (missing) {
    console.error("[Portify BD][Notifications] Database schema is missing or stale", { code: error.code, message });
    return NextResponse.json({ error: "Notification database is not ready. Run supabase/repair-user-notifications.sql in Supabase SQL Editor, then reload." }, { status: 503 });
  }
  console.error("[Portify BD][Notifications] Database query failed", { code: error.code, message });
  return NextResponse.json({ error: "Could not load notifications. Check the server log for details." }, { status: 500 });
}

async function getStudentClient() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) } as const;
  return { supabase, user: data.user } as const;
}

export async function GET() {
  try {
    const auth = await getStudentClient();
    if ("response" in auth) return auth.response;
    const { data: items, error } = await auth.supabase
      .from("user_notifications")
      .select(SELECT_FIELDS)
      .eq("user_id", auth.user.id)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) return schemaError(error);
    return NextResponse.json({ items: items || [] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[Portify BD][Notifications] GET route crashed", error);
    return NextResponse.json({ error: "Notification service is temporarily unavailable." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await getStudentClient();
    if ("response" in auth) return auth.response;
    const body = await request.json().catch(() => ({}));
    if (body?.action !== "read_all") return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
    const { error } = await auth.supabase.from("user_notifications").update({ read_at: new Date().toISOString() }).eq("user_id", auth.user.id).is("read_at", null);
    if (error) return schemaError(error);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Portify BD][Notifications] PATCH route crashed", error);
    return NextResponse.json({ error: "Could not update notifications." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getStudentClient();
    if ("response" in auth) return auth.response;
    let body: unknown;
    try { body = await request.json(); }
    catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
    const payload = body && typeof body === "object" ? body as { id?: unknown; read?: unknown } : {};
    const id = String(payload.id || "");
    if (!UUID_RE.test(id)) return NextResponse.json({ error: "A valid notification ID is required." }, { status: 400 });

    const { data, error } = await auth.supabase
      .from("user_notifications")
      .update({ read_at: payload.read === false ? null : new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", auth.user.id)
      .select("id")
      .maybeSingle();
    if (error) return schemaError(error);
    if (!data) return NextResponse.json({ error: "Notification not found." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Portify BD][Notifications] POST route crashed", error);
    return NextResponse.json({ error: "Could not update the notification." }, { status: 500 });
  }
}
