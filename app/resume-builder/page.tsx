import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
import ResumeBuilder from "@/components/resume/resume-builder";

async function ResumeBuilderContent() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login?next=/resume-builder");
  if (isConfiguredAdminEmail(data.user.email)) redirect("/admin");
  return <ResumeBuilder userName={String(data.user.user_metadata?.full_name || "")} />;
}
export default function ResumeBuilderPage() {
  return <Suspense fallback={<main className="min-h-screen p-10 text-center">Loading resume builder…</main>}><ResumeBuilderContent /></Suspense>;
}
