import { NextResponse } from "next/server";
import { createClient as createDb, type SupabaseClient } from "@supabase/supabase-js";
import { createClient as createAuth } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";

// Checks the caller is a configured admin, then returns a service-role client for cross-student reads.
export async function adminDb(): Promise<{ db: SupabaseClient; response: null } | { db: null; response: NextResponse }> {
  const auth = await createAuth();
  const { data, error } = await auth.auth.getClaims();
  if (error || !data?.claims) return { db: null, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (!isConfiguredAdminEmail(String(data.claims.email || ""))) return { db: null, response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return { db: null, response: NextResponse.json({ error: "Configure the server-only SUPABASE_SERVICE_ROLE_KEY." }, { status: 503 }) };
  return { db: createDb(url, key, { auth: { autoRefreshToken: false, persistSession: false } }), response: null };
}
