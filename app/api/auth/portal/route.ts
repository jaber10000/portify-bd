import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";

export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });

  const isAdmin = isConfiguredAdminEmail(data.user.email);
  const fullName = String(data.user.user_metadata?.full_name || "").slice(0, 160);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  // Only the server allowlist can assign the administrator role; the browser cannot promote itself.
  if (url && serviceKey) {
    const db = createSupabaseClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error: insertError } = await db.from("profiles").upsert({
      id: data.user.id, full_name: fullName, created_at: data.user.created_at,
    }, { onConflict: "id", ignoreDuplicates: true });
    const { error: roleError } = await db.from("profiles").update({ role: isAdmin ? "admin" : "user" }).eq("id", data.user.id);
    // Login remains available if the optional profile table has not been migrated yet;
    // the Admin metrics endpoint will show the exact migration requirement.
    if (insertError || roleError) console.error("Portify account role profile sync failed:", insertError?.message || roleError?.message);
  }

  return NextResponse.json({ role: isAdmin ? "admin" : "user", destination: isAdmin ? "/admin" : "/dashboard" }, {
    headers: { "Cache-Control": "no-store" },
  });
}
