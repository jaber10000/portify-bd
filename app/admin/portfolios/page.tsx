import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import AdminPortfolios from "@/components/admin/admin-portfolios";

async function AdminPortfoliosContent() {
  // Keep request-bound auth work inside the Suspense boundary for Next.js 16.
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/admin/login");

  const email = String(data.claims.email || "").toLowerCase();
  const allowed = (process.env.PORTIFY_ADMIN_EMAILS || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

  if (!allowed.includes(email)) redirect("/admin");
  return <AdminPortfolios />;
}

export default function AdminPortfoliosPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-slate-950 p-8 text-slate-300">Loading portfolio moderation…</main>}>
      <AdminPortfoliosContent />
    </Suspense>
  );
}
