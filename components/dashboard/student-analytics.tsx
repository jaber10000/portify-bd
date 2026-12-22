"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { Portfolio } from "@/lib/portfolio";
import { Card, TrendChart, C, fmt, compact, pct, type Series } from "@/components/admin/analytics-visuals";

type Row = { portfolio_id: string; at: string };
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* Profile-strength model: 8 axes, each 0–100 */
const AXES = [
  { key: "Basics", tip: "Fill in your name, headline, email, phone and location." },
  { key: "Bio", tip: "Write a bio of about 120 characters or more." },
  { key: "Skills", tip: "List at least 8 skills." },
  { key: "Projects", tip: "Showcase at least 3 projects." },
  { key: "Education", tip: "Add your education history." },
  { key: "Experience", tip: "Add internships, jobs or volunteering." },
  { key: "Awards", tip: "Add certificates or achievements." },
  { key: "Links", tip: "Connect 3 social or professional links." },
] as const;
function strength(p: Portfolio): number[] {
  const basics = [p.fullName, p.headline, p.email, p.phone, p.location].filter(v => v && String(v).trim()).length / 5;
  const cap = (n: number, t: number) => Math.min(1, n / t);
  return [basics, cap((p.bio || "").length, 120), cap(p.skills.length, 8), cap(p.projects.length, 3), cap(p.education.length, 1), cap(p.experience.length, 2), cap(p.certificates.length + p.achievements.length, 2), cap(p.socialLinks.length, 3)].map(v => Math.round(v * 100));
}

function Radar({ values }: { values: number[] }) {
  const S = 300, cx = 150, cy = 150, R = 100, n = values.length;
  const pt = (i: number, r: number): [number, number] => { const a = ((-90 + (360 / n) * i) * Math.PI) / 180; return [Math.round((cx + Math.cos(a) * r) * 100) / 100, Math.round((cy + Math.sin(a) * r) * 100) / 100]; };
  const poly = values.map((v, i) => pt(i, (v / 100) * R).join(",")).join(" ");
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="mx-auto w-full max-w-[320px]" role="img" aria-label="Profile strength radar">
      <defs><linearGradient id="rd" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor={C.indigo} stopOpacity=".35" /><stop offset="100%" stopColor={C.rose} stopOpacity=".22" /></linearGradient></defs>
      {[25, 50, 75, 100].map(r => <polygon key={r} points={values.map((_, i) => pt(i, (r / 100) * R).join(",")).join(" ")} fill={r === 100 ? "#f8fafc" : "none"} stroke={C.line} />)}
      {values.map((_, i) => { const [x, y] = pt(i, R); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke={C.line} />; })}
      <g className="hud-sweep-r" style={{ transformOrigin: "150px 150px" }}><path d="M150,150 L150,48 A102,102 0 0 1 222,78 Z" fill={C.indigo} opacity=".10" /><line x1="150" y1="150" x2="150" y2="48" stroke={C.indigo} strokeOpacity=".5" /></g>
      <polygon points={poly} fill="url(#rd)" stroke={C.indigo} strokeWidth="2.5" strokeLinejoin="round" className="hud-glow" style={{ color: C.indigo }} />
      {values.map((v, i) => { const [x, y] = pt(i, (v / 100) * R); return <circle key={i} cx={x} cy={y} r="4" fill="#fff" stroke={v >= 70 ? C.emerald : v >= 40 ? C.amber : C.rose} strokeWidth="2.5" />; })}
      {AXES.map((a, i) => { const [x, y] = pt(i, R + 20); return <text key={a.key} x={x} y={y + 3} textAnchor={x < cx - 5 ? "end" : x > cx + 5 ? "start" : "middle"} fontSize="10.5" fontWeight="600" fill="var(--fg-2)">{a.key}</text>; })}
    </svg>
  );
}

function CalendarHeat({ counts, todayKey }: { counts: Record<string, number>; todayKey: string }) {
  const [year, month, day] = todayKey.split("-").map(Number);
  const today = new Date(year, month - 1, day);
  const weeks = 17, start = addDays(today, -(weeks - 1) * 7 - today.getDay());
  const cells = Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, r) => addDays(start, w * 7 + r)));
  const max = Math.max(1, ...Object.values(counts));
  const level = (v: number) => (v === 0 ? 0 : v / max > 0.66 ? 4 : v / max > 0.33 ? 3 : v / max > 0.15 ? 2 : 1);
  const shades = ["var(--soft)", "var(--color-brand-200)", "var(--color-brand-300)", "var(--color-brand-500)", "var(--color-brand-700)"];
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return (
    <div>
      <div className="overflow-x-auto">
        <div className="flex min-w-[460px] gap-1">
          <div className="mr-1 grid grid-rows-7 gap-1 pt-5 text-[9px] text-[#94a3b8]">{["", "Mon", "", "Wed", "", "Fri", ""].map((l, i) => <span key={i} className="flex h-4 items-center">{l}</span>)}</div>
          {cells.map((col, w) => (
            <div key={w} className="flex-1">
              <div className="h-5 text-[9px] text-[#94a3b8]">{col[0].getDate() <= 7 ? SHORT[col[0].getMonth()] : ""}</div>
              <div className="grid grid-rows-7 gap-1">
                {col.map(d => { const future = d > today, v = counts[dayKey(d)] || 0; return <div key={d.toISOString()} title={future ? "" : `${d.toDateString()} · ${v} view${v === 1 ? "" : "s"}`} className="h-4 rounded-[4px]" style={{ background: future ? "transparent" : shades[level(v)] }} />; })}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-[11px] text-[#94a3b8]"><span><b className="text-[#101820]">{fmt(total)}</b> visits in the last {weeks} weeks</span><span className="flex items-center gap-1.5">Less{shades.map(c => <i key={c} className="h-3 w-3 rounded-[3px]" style={{ background: c }} />)}More</span></div>
    </div>
  );
}

function Tile({ label, value, sub, tint, fg, trend = [] }: { label: string; value: string; sub: string; tint: string; fg: string; trend?: number[] }) {
  const max = Math.max(1, ...trend);
  const points = trend.map((v, i) => `${(i / Math.max(1, trend.length - 1)) * 100},${29 - (v / max) * 22}`).join(" ");
  return <article className="group relative flex min-h-[158px] flex-col justify-between overflow-hidden rounded-[22px] border border-slate-200/80 bg-white p-5 shadow-[0_5px_22px_-16px_rgba(15,23,42,.2)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_14px_32px_-18px_rgba(15,23,42,.2)]">
    <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-40 blur-3xl" style={{ background: tint }} />
    <div className="relative flex items-center justify-between gap-3"><p className="text-[12px] font-semibold tracking-wide text-slate-500">{label}</p><span className="grid h-10 w-10 place-items-center rounded-[14px] ring-1 ring-black/[0.03]" style={{ background: tint }}><i className="h-2.5 w-2.5 rounded-full" style={{ background: fg }} /></span></div>
    <div className="relative mt-4 flex items-end justify-between gap-3"><div className="min-w-0"><p className="text-[30px] font-extrabold leading-none tracking-tight tabular-nums text-slate-950">{value}</p><p className="mt-2 text-[11px] leading-4 text-slate-400">{sub}</p></div>{trend.length > 1 && <svg viewBox="0 0 100 34" className="h-9 w-[88px] shrink-0 overflow-visible" role="img" aria-label={`${label} recent activity trend`}><polyline points={points} fill="none" stroke={fg} strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round"/><circle cx="100" cy={29 - ((trend[trend.length - 1] || 0) / max) * 22} r="3" fill={fg}/></svg>}</div>
  </article>;
}

export default function StudentAnalytics({ userId, items }: { userId: string; items: Portfolio[] }) {
  const [views, setViews] = useState<Row[]>([]), [downloads, setDownloads] = useState<Row[]>([]);
  const [totals, setTotals] = useState({ views: 0, downloads: 0 });
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [sel, setSel] = useState("");
  const [todayKey, setTodayKey] = useState("1970-01-01");
  useEffect(() => {
    const d = new Date();
    setTodayKey(dayKey(d));
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = createClient(), since = addDays(new Date(), -120).toISOString();
        const [v, d, vc, dc] = await Promise.all([
          sb.from("portfolio_views").select("portfolio_id,viewed_at").gte("viewed_at", since).order("viewed_at", { ascending: false }).limit(5000),
          sb.from("portfolio_downloads").select("portfolio_id,downloaded_at").gte("downloaded_at", since).order("downloaded_at", { ascending: false }).limit(5000),
          sb.from("portfolio_views").select("portfolio_id", { count: "exact", head: true }),
          sb.from("portfolio_downloads").select("portfolio_id", { count: "exact", head: true }),
        ]);
        if (!alive) return;
        if (v.error || d.error) throw new Error((v.error || d.error)!.message);
        setViews(((v.data || []) as { portfolio_id: string; viewed_at: string }[]).map(r => ({ portfolio_id: r.portfolio_id, at: r.viewed_at })));
        setDownloads(((d.data || []) as { portfolio_id: string; downloaded_at: string }[]).map(r => ({ portfolio_id: r.portfolio_id, at: r.downloaded_at })));
        setTotals({ views: vc.count ?? 0, downloads: dc.count ?? 0 });
        setState("ready");
      } catch { if (alive) setState("error"); }
    })();
    return () => { alive = false; };
  }, [userId]);

  const days = useMemo(() => { const [y, m, d] = todayKey.split("-").map(Number); const t = new Date(y, m - 1, d); return Array.from({ length: 30 }, (_, i) => addDays(t, i - 29)); }, [todayKey]);
  const byDay = (rows: Row[]) => rows.reduce<Record<string, number>>((m, r) => { const k = dayKey(new Date(r.at)); m[k] = (m[k] || 0) + 1; return m; }, {});
  const vDay = useMemo(() => byDay(views), [views]);
  const dDay = useMemo(() => byDay(downloads), [downloads]);
  const series: Series[] = [
    { key: "views", label: "Profile views", color: C.sky, values: days.map(d => vDay[dayKey(d)] || 0) },
    { key: "dl", label: "Downloads", color: C.rose, values: days.map(d => dDay[dayKey(d)] || 0) },
  ];
  const last7 = series[0].values.slice(-7).reduce((a, b) => a + b, 0), prev7 = series[0].values.slice(-14, -7).reduce((a, b) => a + b, 0);
  const published = items.filter(i => i.status === "published").length;
  const current = items.find(i => i.id === sel) || items.find(i => i.status === "published") || items[0];
  const scores = current ? strength(current) : [];
  const overall = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  const weakest = scores.map((v, i) => ({ v, a: AXES[i] })).sort((a, b) => a.v - b.v).filter(x => x.v < 100).slice(0, 3);
  const perPortfolio = useMemo(() => items.map(p => ({ p, v: views.filter(r => r.portfolio_id === p.id).length, d: downloads.filter(r => r.portfolio_id === p.id).length })).sort((a, b) => b.v - a.v).slice(0, 6), [items, views, downloads]);
  const maxV = Math.max(1, ...perPortfolio.map(x => x.v));
  const skills = (current?.skillLevels || []).slice(0, 6);

  return (
    <section className="mt-8" id="analytics">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><p className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-[11px] font-semibold text-brand-700">Your analytics</p><h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#101820]">How your portfolio is performing</h2></div>
        {items.length > 1 && <label className="flex items-center gap-2 text-xs font-semibold text-[#475569]">Portfolio
          <select value={current?.id || ""} onChange={e => setSel(e.target.value)} className="rounded-lg border border-[#d5dbe5] bg-white px-3 py-2 text-xs font-semibold">{items.map(i => <option key={i.id} value={i.id}>{i.title}</option>)}</select></label>}
      </div>

      {state === "error" && <p className="mb-4 rounded-xl border border-[#fde5b0] bg-[#fff3d9] p-4 text-xs text-[#92400e]">Visit and download stats are not available right now. Profile strength below still works.</p>}

      <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="Total profile views" value={state === "loading" ? "…" : compact(totals.views)} sub={`${last7} this week${prev7 ? ` · ${last7 >= prev7 ? "▲" : "▼"} ${Math.abs(Math.round(((last7 - prev7) / prev7) * 100))}% vs last week` : ""}`} tint="color-mix(in srgb,var(--color-brand-500) 18%,transparent)" fg="var(--color-brand-500)" trend={series[0].values.slice(-7)} />
        <Tile label="CV downloads" value={state === "loading" ? "…" : compact(totals.downloads)} sub="PDF and print exports" tint="color-mix(in srgb,#fb7185 18%,transparent)" fg="#fb7185" trend={series[1].values.slice(-7)} />
        <Tile label="Published portfolios" value={`${published}/${items.length}`} sub={items.length ? `${pct(published, items.length)}% are public` : "Create your first one"} tint="color-mix(in srgb,#34d399 18%,transparent)" fg="#34d399" />
        <Tile label="Profile strength" value={`${overall}%`} sub={current ? current.title : "No portfolio yet"} tint="color-mix(in srgb,var(--color-brand-500) 18%,transparent)" fg="var(--color-brand-500)" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card eyebrow="Trend" title="Views and downloads · last 30 days" tone="text-brand-700">
          <TrendChart months={days.map(dayKey)} series={series} labels={days.map(d => String(d.getDate()))} titles={days.map(d => d.toDateString())} />
        </Card>
        <Card eyebrow="Profile strength" title={current ? `${overall}% complete` : "Profile strength"} tone="text-brand-700">
          {current ? <><Radar values={scores} />
            {weakest.length > 0 ? <div className="mt-4 space-y-2">{weakest.map(w => <p key={w.a.key} className="rounded-lg bg-[#f8fafc] px-3 py-2 text-xs text-[#475569]"><b className="text-[#101820]">{w.a.key} · {w.v}%</b> — {w.a.tip}</p>)}
              <Link href={`/create-portfolio/details?id=${encodeURIComponent(current.id)}`} className="inline-flex rounded-full bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700">Improve this portfolio →</Link></div>
              : <p className="mt-4 rounded-lg bg-[#e4f7ee] px-3 py-2 text-xs font-medium text-brand-700">Excellent — every section is complete.</p>}</>
            : <p className="py-10 text-center text-sm text-[#94a3b8]">Create a portfolio to see your profile strength.</p>}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card eyebrow="Visitors" title="Visit calendar" tone="text-brand-700"><CalendarHeat counts={vDay} todayKey={todayKey} /></Card>
        <Card eyebrow="Performance" title="By portfolio" tone="text-[#b45309]">
          {perPortfolio.length === 0 ? <p className="py-8 text-center text-sm text-[#94a3b8]">No portfolios yet.</p> :
            <ul className="space-y-4">{perPortfolio.map(({ p, v, d }) => (
              <li key={p.id}>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs"><span className="flex min-w-0 items-center gap-2"><span className="truncate font-semibold text-[#101820]">{p.title}</span><span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${p.status === "published" ? "bg-[#e4f7ee] text-brand-700" : "bg-[#fff3d9] text-[#b45309]"}`}>{p.status === "published" ? "Live" : "Draft"}</span></span><span className="shrink-0 tabular-nums text-[#64748b]"><b className="text-[#101820]">{fmt(v)}</b> views · {fmt(d)} dl</span></div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#eef2f7]"><div className="h-full rounded-full" style={{ width: `${Math.max(v ? 4 : 0, (v / maxV) * 100)}%`, background: `linear-gradient(90deg, ${C.sky}, ${C.indigo})` }} /></div>
              </li>))}</ul>}
          <p className="mt-4 text-[11px] text-[#94a3b8]">Counts cover the last 120 days.</p>
        </Card>
      </div>

      <Card className="mt-4" eyebrow="Status" title="Portfolios by status">
        <div className="donut">
          <svg viewBox="0 0 120 120" role="img" aria-label={`${published} published, ${items.length - published} drafts`}>
            <g transform="rotate(-90 60 60)"><circle cx="60" cy="60" r="48" stroke="var(--strong)" />
              {published > 0 && <circle className="arc" cx="60" cy="60" r="48" pathLength={100} stroke="var(--color-brand-500)" strokeDasharray={`${pct(published, items.length)} 100`} />}
              {items.length - published > 0 && <circle className="arc" cx="60" cy="60" r="48" pathLength={100} stroke="#f59e0b" strokeDasharray={`${100 - pct(published, items.length)} 100`} strokeDashoffset={-pct(published, items.length)} />}
            </g>
            <text x="60" y="67" textAnchor="middle">{pct(published, items.length)}%</text>
          </svg>
          <ul><li><i style={{ background: "var(--color-brand-500)" }} />Published<b>{published}</b></li><li><i style={{ background: "#f59e0b" }} />Drafts<b>{items.length - published}</b></li></ul>
        </div>
      </Card>

      {skills.length > 0 && (
        <Card className="mt-4" eyebrow="Skills" title="Skill strength" tone="text-brand-800">
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">{skills.map((s, i) => { const col = [C.indigo, C.sky, C.emerald, C.amber, C.rose, C.violet][i % 6]; return (
            <div key={s.name}><div className="mb-1.5 flex justify-between text-xs"><span className="font-semibold text-[#101820]">{s.name}</span><span className="tabular-nums text-[#64748b]">{s.level}%</span></div><div className="h-2.5 overflow-hidden rounded-full bg-[#eef2f7]"><div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, s.level))}%`, background: col }} /></div></div>); })}</div>
        </Card>
      )}
    </section>
  );
}
