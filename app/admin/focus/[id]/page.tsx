import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
import AdminShell from "@/components/admin/admin-shell";
import { AdminFocusStudent } from "@/components/admin/admin-focus";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const s = await createClient();
  const { data, error } = await s.auth.getClaims();
  if (error || !data?.claims) redirect("/admin/login");
  if (!isConfiguredAdminEmail(String(data.claims.email || ""))) redirect("/admin");
  const { id } = await params;
  return <AdminShell title="User focus insights" subtitle="Individual study hours, task completion, skill progress and monthly report."><AdminFocusStudent id={id} /></AdminShell>;
}
export default function Page({ params }: { params: Promise<{ id: string }> }) { return <Suspense fallback={<div className="p-10">Loading user insights…</div>}><Content params={params} /></Suspense>; }
