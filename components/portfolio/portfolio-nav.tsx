"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import BrandMark from "@/components/brand/brand-mark";
import PageBack from "@/components/navigation/page-back";
import { loadPortfolios, THEMES, type Portfolio } from "@/lib/portfolio";

export default function PortfolioNav({
  userId,
  activeId,
  refresh,
}: {
  userId: string;
  activeId?: string;
  refresh?: unknown;
}) {
  const [portfolios, setPortfolios] = useState<Portfolio[]>([]);

  useEffect(() => {
    setPortfolios(loadPortfolios(userId));
  }, [userId, activeId, refresh]);

  return (
    <div className="border-b border-[#e2e8f0] bg-white text-[#101820]">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
        <PageBack fallback="/dashboard" />
        <Link href="/" className="inline-flex shrink-0 items-center gap-2 text-lg font-extrabold">
          <BrandMark size={30} />Portify<span className="text-brand-600">BD.</span>
        </Link>

        <nav aria-label="My portfolios" className="flex min-w-0 flex-1 gap-2 overflow-x-auto">
          {portfolios.length === 0 && <p className="py-2 text-sm text-[#94a3b8]">No portfolio saved yet</p>}
          {portfolios.map((item) => {
            const theme = THEMES.find((t) => t.id === item.theme) ?? THEMES[0];
            const active = item.id === activeId;
            return (
              <Link
                key={item.id}
                href={`/create-portfolio/preview?id=${encodeURIComponent(item.id)}`}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 ${
                  active ? "border-brand-600 bg-brand-50" : "border-[#e2e8f0] hover:bg-[#f8fafc]"
                }`}
              >
                <span className={`h-3 w-3 rounded-full ${theme.accent}`} />
                <span>
                  <span className="block max-w-36 truncate text-sm font-semibold">{item.title}</span>
                  <span className="block text-xs text-[#64748b]">{theme.name}</span>
                </span>
              </Link>
            );
          })}
        </nav>

        <Link href="/dashboard" className="shrink-0 rounded-lg border px-3 py-2 text-sm font-semibold">Dashboard</Link>
        <Link href="/create-portfolio" className="shrink-0 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
          + New
        </Link>
      </div>
    </div>
  );
}
