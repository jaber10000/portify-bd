import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
import FocusMate from "@/components/focus/focus-mate";

async function FocusContent() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login?next=/focus");
  if (isConfiguredAdminEmail(String(data.claims.email || ""))) redirect("/admin");
  const claims = data.claims as { sub: string; user_metadata?: { full_name?: string } };
  return <FocusMate key={claims.sub} userId={claims.sub} userName={String(claims.user_metadata?.full_name || "")} />;
}

export default function FocusPage() {
  return <Suspense fallback={<main className="min-h-screen p-10 text-center text-slate-500">Loading Focus Mate…</main>}><FocusContent /></Suspense>;
}
