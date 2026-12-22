import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ThemeSelector from "@/components/portfolio/theme-selector";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";

async function AuthenticatedPortfolio() {
  await connection();

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims) {
    redirect("/login?next=/create-portfolio");
  }
  if (isConfiguredAdminEmail(String(data.claims.email || ""))) redirect("/admin");

  return <ThemeSelector key={data.claims.sub} userId={data.claims.sub} />;
}

export default function CreatePortfolioPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <p className="text-slate-500">Loading portfolio builder...</p>
        </div>
      }
    >
      <AuthenticatedPortfolio />
    </Suspense>
  );
}
