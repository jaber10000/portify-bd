import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
import AdminShell from "@/components/admin/admin-shell";
import { AdminFocusList } from "@/components/admin/admin-focus";

async function Content() {
  await connection();
  const s = await createClient();
  const { data, error } = await s.auth.getClaims();
  if (error || !data?.claims) redirect("/admin/login");
  if (!isConfiguredAdminEmail(String(data.claims.email || ""))) redirect("/admin");
  return <AdminShell title="Focus insights" subtitle="Study hours, task completion, skills and streaks for every user."><AdminFocusList /></AdminShell>;
}
export default function Page() { return <Suspense fallback={<div className="p-10">Loading focus insights…</div>}><Content /></Suspense>; }
