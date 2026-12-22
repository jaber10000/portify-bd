import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
import NotesApp from "@/components/notes/notes-app";

async function NotesContent() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login?next=/notes");
  if (isConfiguredAdminEmail(String(data.claims.email || ""))) redirect("/admin/notes");
  const claims = data.claims as { sub: string; user_metadata?: { full_name?: string } };
  return <NotesApp key={claims.sub} userId={claims.sub} userName={String(claims.user_metadata?.full_name || "").split(" ")[0]} />;
}

export default function NotesPage() {
  return <Suspense fallback={<main className="min-h-screen p-10 text-center text-slate-500">Loading your notes…</main>}><NotesContent /></Suspense>;
}
