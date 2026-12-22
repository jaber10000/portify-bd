"use client";

import { useMemo } from "react";
import type { Portfolio } from "@/lib/portfolio";
import { Card, Gauge, ThemeDonut, C, fmt, pct } from "@/components/admin/analytics-visuals";

/** Public, anonymous insights computed only from already-published portfolios. */
export default function CommunityInsights({ portfolios }: { portfolios: Portfolio[] }) {
  const stats = useMemo(() => {
    const themes: Record<string, number> = {}, skills: Record<string, number> = {}, places: Record<string, number> = {};
    let open = 0, verified = 0, projects = 0;
    for (const p of portfolios) {
      themes[p.theme] = (themes[p.theme] || 0) + 1;
      for (const s of p.skills || []) { const k = s.trim(); if (k) skills[k.toLowerCase()] = (skills[k.toLowerCase()] || 0) + 1; }
      const loc = (p.location || "").split(",")[0].trim(); if (loc) places[loc] = (places[loc] || 0) + 1;
      if (p.openToWork) open++; if (p.verified) verified++; projects += (p.projects || []).length;
    }
    const top = (m: Record<string, number>, n: number) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n);
    return { themes, skills: top(skills, 8), places: top(places, 5), open, verified, avgProjects: portfolios.length ? projects / portfolios.length : 0 };
  }, [portfolios]);
  if (!portfolios.length) return null;
  const maxSkill = Math.max(1, ...stats.skills.map(s => s[1])), maxPlace = Math.max(1, ...stats.places.map(s => s[1]));
  const colors = [C.indigo, C.sky, C.emerald, C.amber, C.rose, C.violet, C.indigo, C.sky];
  return (
    <section className="mt-8">
      <div className="mb-4"><p className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-[11px] font-semibold text-brand-700">Community insights</p><h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#101820]">What the community is building</h2><p className="mt-1 text-sm text-[#64748b]">Anonymous statistics from {fmt(portfolios.length)} published portfolios.</p></div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card eyebrow="Themes" title="Popular designs" tone="text-brand-800"><ThemeDonut counts={stats.themes} /></Card>
        <Card eyebrow="Skills" title="Top skills" tone="text-brand-700">
          <ul className="space-y-3">{stats.skills.map(([name, v], i) => <li key={name}><div className="mb-1 flex justify-between text-xs"><span className="font-semibold capitalize text-[#101820]">{name}</span><span className="tabular-nums text-[#64748b]">{v}</span></div><div className="h-2 overflow-hidden rounded-full bg-[#eef2f7]"><div className="h-full rounded-full" style={{ width: `${(v / maxSkill) * 100}%`, background: colors[i] }} /></div></li>)}{!stats.skills.length && <p className="text-sm text-[#94a3b8]">No skills listed yet.</p>}</ul>
        </Card>
        <Card eyebrow="Community" title="Snapshot" tone="text-brand-700">
          <div className="grid grid-cols-2 gap-3"><Gauge value={pct(stats.open, portfolios.length)} label="Open to work" hint="Seeking roles" color={C.emerald} /><Gauge value={pct(stats.verified, portfolios.length)} label="Verified" hint="Admin verified" color={C.indigo} /></div>
          <p className="mt-4 rounded-lg bg-[#f8fafc] px-3 py-2 text-xs text-[#475569]">Average <b className="text-[#101820]">{stats.avgProjects.toFixed(1)}</b> projects per portfolio</p>
          {stats.places.length > 0 && <ul className="mt-4 space-y-2">{stats.places.map(([n, v]) => <li key={n} className="flex items-center gap-3 text-xs"><span className="w-24 truncate font-medium text-[#101820]">{n}</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-[#eef2f7]"><div className="h-full rounded-full bg-[#be123c]" style={{ width: `${(v / maxPlace) * 100}%` }} /></div><span className="w-5 text-right tabular-nums text-[#64748b]">{v}</span></li>)}</ul>}
        </Card>
      </div>
    </section>
  );
}
