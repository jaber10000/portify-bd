import { NextResponse } from "next/server";
import { adminDb } from "@/lib/auth/admin-db";
import { redactForAdmin } from "@/lib/notes-insights";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await adminDb();
  if (!guard.db) return guard.response;
  const db = guard.db;
  const { id } = await params;
  if (!uuid.test(id)) return NextResponse.json({ error: "Invalid student id" }, { status: 400 });

  const [state, profile, user] = await Promise.all([
    db.from("notes_state").select("data,updated_at").eq("user_id", id).maybeSingle(),
    db.from("profiles").select("full_name").eq("id", id).maybeSingle(),
    db.auth.admin.getUserById(id),
  ]);
  if (state.error) return NextResponse.json({ error: state.error.message }, { status: 500 });
  if (user.error) return NextResponse.json({ error: user.error.message }, { status: 404 });
  return NextResponse.json({
    user: { id, name: profile.data?.full_name || user.data.user.user_metadata?.full_name || "", email: user.data.user.email || "" },
    // Private notes are blanked here on the server; the browser never receives their text.
    data: state.data ? redactForAdmin(state.data.data) : null,
    syncedAt: state.data?.updated_at ?? null,
  }, { headers: { "Cache-Control": "no-store" } });
}
