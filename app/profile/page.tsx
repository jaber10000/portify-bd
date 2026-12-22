import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfileManager from "@/components/profile/profile-manager";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
async function ProfileContent() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login?next=/profile");
  if (isConfiguredAdminEmail(String(data.claims.email || ""))) redirect("/admin/profile");
  return <ProfileManager userId={data.claims.sub} email={String(data.claims.email || "")}/>;
}
export default function ProfilePage() { return <Suspense fallback={<div className="p-10 text-center">Loading profile...</div>}><ProfileContent/></Suspense>; }
