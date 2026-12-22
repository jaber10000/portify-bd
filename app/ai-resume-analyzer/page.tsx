import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
import AIReviewWorkspace from "@/components/ai/ai-review-workspace";
async function Content() {
 const supabase = await createClient();
 const { data: { user }, error } = await supabase.auth.getUser();
 if (error || !user) redirect("/login?next=/ai-resume-analyzer");
 if (isConfiguredAdminEmail(user.email)) redirect("/admin/ai-reviews");
 return <AIReviewWorkspace mode="resume"/>;
}
export default function Page() {
 return <Suspense fallback={<div className="p-10 text-center">Loading AI Resume Analyzer…</div>}><Content/></Suspense>;
}
