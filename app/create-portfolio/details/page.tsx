import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PortfolioDetailsForm from "@/components/portfolio/portfolio-details-form";
import { isThemeId } from "@/lib/portfolio";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";

async function DetailsContent({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; theme?: string }>;
}) {
  await connection();

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims) {
    redirect("/login?next=/create-portfolio");
  }
  if (isConfiguredAdminEmail(String(data.claims.email || ""))) redirect("/admin");

  const params = await searchParams;
  const theme = isThemeId(params.theme) ? params.theme : undefined;

  // No id in the address means a new portfolio.
  const id = params.id || crypto.randomUUID();

  return (
    <PortfolioDetailsForm
      key={`${data.claims.sub}:${id}`}
      userId={data.claims.sub}
      portfolioId={id}
      selectedTheme={theme}
    />
  );
}

export default function DetailsPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; theme?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          Loading form...
        </div>
      }
    >
      <DetailsContent searchParams={searchParams} />
    </Suspense>
  );
}
