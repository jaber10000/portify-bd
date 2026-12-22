import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
import AdminShell from "@/components/admin/admin-shell";
import { AdminNotesList } from "@/components/admin/admin-notes";

async function Content() {
  await connection();
  const s = await createClient();
  const { data, error } = await s.auth.getClaims();
  if (error || !data?.claims) redirect("/admin/login");
  if (!isConfiguredAdminEmail(String(data.claims.email || ""))) redirect("/admin");
  return <AdminShell title="User notes" subtitle="Trace what users write, how often they write, and read their notes."><AdminNotesList /></AdminShell>;
}
export default function Page() { return <Suspense fallback={<div className="p-10">Loading user notes…</div>}><Content /></Suspense>; }
