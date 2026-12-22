import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PortfolioPreview from "@/components/portfolio/portfolio-preview";
import { isThemeId } from "@/lib/portfolio";

async function PreviewContent({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; theme?: string }>;
}) {
  await connection();

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims) {
    redirect("/login?next=/create-portfolio/preview");
  }

  const params = await searchParams;
  const theme = isThemeId(params.theme) ? params.theme : undefined;

  return <PortfolioPreview key={data.claims.sub} userId={data.claims.sub} portfolioId={params.id} selectedTheme={theme} />;
}

export default function PortfolioPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; theme?: string }>;
}) {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading preview...</div>}>
      <PreviewContent searchParams={searchParams} />
    </Suspense>
  );
}
