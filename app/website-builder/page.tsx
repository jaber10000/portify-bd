import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import WebsitePortfolioBuilder from "@/components/website-builder/website-portfolio-builder";

async function WebsiteBuilderContent() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login?next=/website-builder");
  return <WebsitePortfolioBuilder key={data.claims.sub} userId={data.claims.sub} />;
}

export default function WebsiteBuilderPage() {
  return <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading website builder…</div>}><WebsiteBuilderContent /></Suspense>;
}
