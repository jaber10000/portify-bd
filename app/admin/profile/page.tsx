import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
import AdminShell from "@/components/admin/admin-shell";
import ProfileManager from "@/components/profile/profile-manager";

async function AdminProfileContent() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/admin/login");
  const email = String(data.claims.email || "");
  if (!isConfiguredAdminEmail(email)) redirect("/admin");
  return (
    <AdminShell title="Profile management" subtitle="Manage your administrator account details and profile photo.">
      <ProfileManager userId={String(data.claims.sub)} email={email} backPath="/admin" />
    </AdminShell>
  );
}

export default function AdminProfilePage() {
  return <Suspense fallback={<div className="p-10 text-center">Loading admin profile...</div>}><AdminProfileContent /></Suspense>;
}
