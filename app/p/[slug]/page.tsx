import { Suspense } from "react";
import PublicPortfolio from "@/components/portfolio/public-portfolio";
export default async function PublicPortfolioPage({ params }: { params: Promise<{ slug: string }> }) { const { slug } = await params; return <Suspense fallback={<main className="p-10 text-center">Loading…</main>}><PublicPortfolio slug={slug}/></Suspense>; }
