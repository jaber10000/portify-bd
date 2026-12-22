"use client";

import { useEffect, useMemo, useState } from "react";

/* Analytics studio — pure SVG/CSS visualisations built from the existing /api/admin/metrics payload.
   No external chart library, no API or database changes. */

export type AnalyticsData = {
  totals: { users: number; activeUsers7d: number; activeUsers30d: number; activeUsers90d: number; portfolios: number; published: number; drafts: number; views: number; downloads: number; usersWithPortfolio: number; publishedOwners: number };
  userGrowth: Record<string, number>; portfolioGrowth: Record<string, number>; downloadGrowth: Record<string, number>; viewsGrowth: Record<string, number>;
  themeCounts: Record<string, number>; retentionRate: number; completionRate: number;
  conversion: { registered: number; created: number; published: number; registrationToCreation: number; creationToPublish: number };
};

export const C = { indigo: "var(--color-brand-500)", sky: "#38bdf8", emerald: "#34d399", amber: "#f59e0b", rose: "#fb7185", violet: "var(--color-brand-300)", ink: "var(--fg)", line: "var(--line)", wash: "var(--soft)", muted: "var(--fg-3)" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const fmt = (v: number) => new Intl.NumberFormat().format(Math.round(v));
export const compact = (v: number) => new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(v);
export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const monthLabel = (key: string) => MONTHS[Math.max(0, Math.min(11, Number(key.slice(5, 7)) - 1))] || key;

function lastTwelveMonths(): string[] {
  const out: string[] = []; const d = new Date(); d.setDate(1);
  for (let i = 11; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`); }
  return out;
}
export function smoothPath(pts: [number, number][]): string {
  if (!pts.length) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1]; const [x1, y1] = pts[i]; const mx = (x0 + x1) / 2; d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`; }
  return d;
}

export function Card({ eyebrow, title, children, className = "", tone = "text-brand-700" }: { eyebrow: string; title: string; children: React.ReactNode; className?: string; tone?: string }) {
  return (
    <section className={`hud-card rounded-2xl border border-white/70 bg-white/70 p-5 shadow-[0_12px_35px_-25px_rgba(15,23,42,.35)] backdrop-blur-xl sm:p-6 ${className}`}>
      <p className={`hud-eyebrow text-[11px] font-semibold uppercase tracking-[.14em] ${tone}`}>{eyebrow}</p>
      <h3 className="mt-1 text-lg font-semibold tracking-tight text-[#101820]">{title}</h3>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/* 1 ─ KPI card with sparkline ─────────────────────────────────────────── */
export function Spark({ values, color, id }: { values: number[]; color: string; id: string }) {
  const W = 120, H = 40, max = Math.max(1, ...values);
  const pts: [number, number][] = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * W, H - 4 - (v / max) * (H - 10)]);
  const line = smoothPath(pts);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-10 w-full" preserveAspectRatio="none" aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".28" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${line} L${W},${H} L0,${H} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="hud-glow" style={{ color }} />
      {pts.length > 0 && <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="3" fill="#fff" stroke={color} strokeWidth="2" className="hud-pulse" style={{ color }} />}
    </svg>
  );
}
export function Kpi({ label, value, series, color, id }: { label: string; value: number; series: number[]; color: string; id: string }) {
  const last = series[series.length - 1] ?? 0, prev = series[series.length - 2] ?? 0;
  const delta = prev > 0 ? Math.round(((last - prev) / prev) * 100) : last > 0 ? null : 0;
  const up = (delta ?? 1) >= 0;
  return (
    <article className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div><p className="text-xs font-medium text-[#64748b]">{label}</p><p className="mt-2 text-3xl font-semibold tracking-tight text-[#101820] tabular-nums">{compact(value)}</p></div>
        <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${delta === null ? "bg-brand-50 text-brand-700" : up ? "bg-[#e4f7ee] text-brand-700" : "bg-[#ffe8ed] text-[#be123c]"}`}>
          {delta === null ? "New" : `${up ? "▲" : "▼"} ${Math.abs(delta)}%`}
        </span>
      </div>
      <div className="mt-3"><Spark values={series} color={color} id={id} /></div>
      <p className="mt-1 text-[11px] text-[#94a3b8]">vs previous month</p>
    </article>
  );
}

/* 2 ─ Interactive multi-series trend (absolute / indexed) ─────────────── */
export type Series = { key: string; label: string; color: string; values: number[] };
export function TrendChart({ months, series, labels, titles }: { months: string[]; series: Series[]; labels?: string[]; titles?: string[] }) {
  const [off, setOff] = useState<Record<string, boolean>>({});
  const [indexed, setIndexed] = useState(true);
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = 280, L = 40, R = 14, T = 14, B = 30, iw = W - L - R, ih = H - T - B;
  const active = series.filter(s => !off[s.key]);
  const scaled = series.map(s => { const m = Math.max(1, ...s.values); return { ...s, plot: s.values.map(v => (indexed ? (v / m) * 100 : v)) }; });
  const yMax = Math.max(1, ...scaled.filter(s => !off[s.key]).flatMap(s => s.plot));
  const niceMax = indexed ? 100 : Math.ceil(yMax / 4) * 4 || 4;
  const x = (i: number) => L + (i / Math.max(1, months.length - 1)) * iw;
  const y = (v: number) => T + ih - (v / niceMax) * ih;
  function onMove(e: React.MouseEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(months.length - 1, Math.round(((px - L) / iw) * (months.length - 1)))));
  }
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {series.map(s => (
            <button key={s.key} type="button" onClick={() => setOff(o => ({ ...o, [s.key]: !o[s.key] }))} aria-pressed={!off[s.key]}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${off[s.key] ? "border-[#e2e8f0] bg-white text-[#94a3b8]" : "border-transparent text-[#101820]"}`}
              style={off[s.key] ? undefined : { background: `${s.color}14` }}>
              <i className="h-2 w-2 rounded-full" style={{ background: off[s.key] ? "#cfd7e3" : s.color }} />{s.label}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-0.5 text-xs font-semibold">
          {[["Indexed", true], ["Absolute", false]].map(([l, v]) => (
            <button key={String(l)} type="button" onClick={() => setIndexed(v as boolean)} className={`rounded-md px-3 py-1 transition ${indexed === v ? "bg-white text-[#101820] shadow-sm" : "text-[#64748b]"}`}>{l as string}</button>
          ))}
        </div>
      </div>
      <div className="relative mt-4">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label="Monthly trend chart">
          <defs>{scaled.map(s => <linearGradient key={s.key} id={`tr-${s.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={s.color} stopOpacity=".22" /><stop offset="100%" stopColor={s.color} stopOpacity="0" /></linearGradient>)}</defs>
          {[0, 1, 2, 3, 4].map(t => { const v = (niceMax / 4) * t; return <g key={t}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={C.line} strokeDasharray={t ? "3 4" : undefined} /><text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="10" fill="#94a3b8">{indexed ? `${Math.round(v)}` : compact(v)}</text></g>; })}
          {months.map((m, i) => (i % Math.ceil(months.length / 12) === 0 || hover === i) ? <text key={m} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill={hover === i ? C.ink : "#94a3b8"} fontWeight={hover === i ? 700 : 400}>{labels ? labels[i] : monthLabel(m)}</text> : null)}
          {scaled.filter(s => !off[s.key]).map(s => {
            const pts: [number, number][] = s.plot.map((v, i) => [x(i), y(v)]); const d = smoothPath(pts);
            return <g key={s.key}><path d={`${d} L${x(months.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={`url(#tr-${s.key})`} /><path d={d} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinecap="round" className="hud-glow hud-draw" style={{ color: s.color }} pathLength={1} />
              {hover !== null && <circle cx={pts[hover][0]} cy={pts[hover][1]} r="5" fill="#fff" stroke={s.color} strokeWidth="2.5" />}</g>;
          })}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={T + ih} stroke={C.indigo} strokeOpacity=".7" strokeDasharray="2 4" />}
          {months.map((m, i) => <line key={`tk${m}`} x1={x(i)} x2={x(i)} y1={T + ih} y2={T + ih + (i % 3 === 0 ? 6 : 3)} stroke={C.line} />)}
        </svg>
        {hover !== null && (
          <div className="pointer-events-none absolute top-2 z-10 min-w-[150px] rounded-xl border border-[#e2e8f0] bg-white/95 p-3 text-xs shadow-lg backdrop-blur"
            style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${hover > months.length / 2 ? "-108%" : "8%"})` }}>
            <p className="font-semibold text-[#101820]">{titles ? titles[hover] : `${monthLabel(months[hover])} ${months[hover].slice(0, 4)}`}</p>
            {active.map(s => <p key={s.key} className="mt-1.5 flex items-center justify-between gap-4 text-[#475569]"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.label}</span><b className="tabular-nums text-[#101820]">{fmt(s.values[hover])}</b></p>)}
          </div>
        )}
      </div>
      <p className="mt-2 text-[11px] text-[#94a3b8]">{indexed ? "Indexed view: each metric is scaled to its own peak (100) so shapes are comparable." : "Absolute view: real counts on a shared scale."}</p>
    </div>
  );
}

/* 3 ─ Theme donut ─────────────────────────────────────────────────────── */
export function ThemeDonut({ counts }: { counts: Record<string, number> }) {
  const [hi, setHi] = useState<number | null>(null);
  const palette = [C.indigo, C.sky, C.emerald, C.amber, C.rose, C.violet];
  const rows = useMemo(() => {
    const s = Object.entries(counts).sort((a, b) => b[1] - a[1]); const top = s.slice(0, 5); const rest = s.slice(5).reduce((a, [, v]) => a + v, 0);
    return rest ? [...top, ["other", rest] as [string, number]] : top;
  }, [counts]);
  const total = rows.reduce((a, [, v]) => a + v, 0);
  const R = 70, SW = 24, CIR = 2 * Math.PI * R; let acc = 0;
  if (!total) return <p className="py-10 text-center text-sm text-[#94a3b8]">No portfolio themes recorded yet.</p>;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row">
      <svg viewBox="0 0 200 200" className="h-44 w-44 shrink-0 -rotate-90" role="img" aria-label="Theme distribution">
        <circle cx="100" cy="100" r="94" fill="none" className="hud-orbit" />
        <circle cx="100" cy="100" r={R} fill="none" stroke={C.wash} strokeWidth={SW} />
        {rows.map(([name, v], i) => { const len = (v / total) * CIR; const el = <circle key={name} className="hud-glow" cx="100" cy="100" r={R} fill="none" stroke={palette[i % palette.length]} strokeWidth={hi === i ? SW + 6 : SW} strokeDasharray={`${Math.max(0, len - 3)} ${CIR}`} strokeDashoffset={-acc} strokeLinecap="butt" style={{ transition: "stroke-width .15s", opacity: hi === null || hi === i ? 1 : 0.35, color: palette[i % palette.length] }} onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)} />; acc += len; return el; })}
        <g transform="rotate(90 100 100)"><text x="100" y="98" textAnchor="middle" fontSize="26" fontWeight="700" fill={C.ink}>{hi === null ? fmt(total) : fmt(rows[hi][1])}</text><text x="100" y="118" textAnchor="middle" fontSize="10" fill="#94a3b8">{hi === null ? "portfolios" : `${pct(rows[hi][1], total)}% share`}</text></g>
      </svg>
      <ul className="w-full space-y-1.5">
        {rows.map(([name, v], i) => (
          <li key={name} onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)} className={`flex items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-sm transition ${hi === i ? "bg-[#f8fafc]" : ""}`}>
            <span className="flex min-w-0 items-center gap-2.5"><i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: palette[i % palette.length] }} /><span className="truncate font-medium capitalize text-[#101820]">{name.replaceAll("-", " ")}</span></span>
            <span className="shrink-0 tabular-nums text-[#64748b]"><b className="text-[#101820]">{fmt(v)}</b> · {pct(v, total)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* 4 ─ Tapered conversion funnel ───────────────────────────────────────── */
export function Funnel({ conv }: { conv: AnalyticsData["conversion"] }) {
  const stages = [{ label: "Registered", v: conv.registered, c: C.indigo }, { label: "Created a portfolio", v: conv.created, c: C.sky }, { label: "Published", v: conv.published, c: C.emerald }];
  const W = 300, H = 74, top = Math.max(1, conv.registered);
  const wOf = (v: number) => Math.max(0.16, v / top) * W;
  return (
    <div>
      {stages.map((s, i) => {
        const w0 = wOf(s.v), w1 = i < stages.length - 1 ? wOf(stages[i + 1].v) : w0 * 0.82, cx = W / 2;
        const drop = i > 0 ? 100 - pct(s.v, stages[i - 1].v) : 0;
        return (
          <div key={s.label}>
            {i > 0 && <div className="flex items-center justify-center py-1"><span className="rounded-full bg-[#f8fafc] px-2.5 py-0.5 text-[11px] font-medium text-[#64748b]">{pct(s.v, stages[i - 1].v)}% continue · <span className="text-[#be123c]">−{drop}% drop-off</span></span></div>}
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${s.label}: ${s.v}`}>
              <defs><linearGradient id={`fn-${i}`} x1="0" x2="1"><stop offset="0%" stopColor={s.c} stopOpacity=".95" /><stop offset="100%" stopColor={s.c} stopOpacity=".7" /></linearGradient></defs>
              <path d={`M${cx - w0 / 2},4 L${cx + w0 / 2},4 L${cx + w1 / 2},${H - 4} L${cx - w1 / 2},${H - 4} Z`} fill={`url(#fn-${i})`} strokeLinejoin="round" stroke={s.c} strokeWidth="6" strokeOpacity=".0" />
              <text x={cx} y={H / 2 - 4} textAnchor="middle" fontSize="20" fontWeight="700" fill="#fff">{fmt(s.v)}</text>
              <text x={cx} y={H / 2 + 14} textAnchor="middle" fontSize="9" fill="#fff" fillOpacity=".92">{s.label} · {pct(s.v, top)}%</text>
            </svg>
          </div>
        );
      })}
    </div>
  );
}

/* 5 ─ Monthly activity heatmap ────────────────────────────────────────── */
export function Heatmap({ months, rows }: { months: string[]; rows: Series[] }) {
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[440px]">
        <div className="grid items-center gap-1.5" style={{ gridTemplateColumns: `96px repeat(${months.length}, minmax(0,1fr))` }}>
          <span />{months.map(m => <span key={m} className="text-center text-[10px] font-medium text-[#94a3b8]">{monthLabel(m)}</span>)}
          {rows.map(r => { const max = Math.max(1, ...r.values); return (
            <div key={r.key} className="contents">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#101820]"><i className="h-2 w-2 rounded-full" style={{ background: r.color }} />{r.label}</span>
              {r.values.map((v, i) => <div key={i} title={`${r.label} · ${monthLabel(months[i])} ${months[i].slice(0, 4)}: ${fmt(v)}`} className="hud-cell aspect-[1.25] rounded-md transition hover:scale-110 hover:ring-2 hover:ring-white" style={{ background: v ? r.color : "#eef2f7", opacity: v ? 0.16 + 0.84 * (v / max) : 1 }} />)}
            </div>); })}
        </div>
        <div className="mt-4 flex items-center justify-end gap-2 text-[10px] text-[#94a3b8]">Less{[0.15, 0.4, 0.65, 1].map(o => <i key={o} className="h-3 w-5 rounded" style={{ background: C.indigo, opacity: o }} />)}More</div>
      </div>
    </div>
  );
}

/* 6 ─ Concentric activity rings ───────────────────────────────────────── */
export function ActivityRings({ t }: { t: AnalyticsData["totals"] }) {
  const rings = [{ r: 74, label: "Active · 7 days", v: t.activeUsers7d, c: C.indigo }, { r: 56, label: "Active · 30 days", v: t.activeUsers30d, c: C.sky }, { r: 38, label: "Active · 90 days", v: t.activeUsers90d, c: C.emerald }];
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row">
      <svg viewBox="0 0 200 200" className="h-44 w-44 shrink-0 -rotate-90" role="img" aria-label="Active user rings">
        <circle cx="100" cy="100" r="94" fill="none" className="hud-orbit" />
        {rings.map(g => { const cir = 2 * Math.PI * g.r, p = Math.min(1, t.users ? g.v / t.users : 0); return <g key={g.r}><circle cx="100" cy="100" r={g.r} fill="none" stroke={g.c} strokeOpacity=".14" strokeWidth="13" /><circle cx="100" cy="100" r={g.r} fill="none" stroke={g.c} strokeWidth="13" strokeLinecap="round" strokeDasharray={`${p * cir} ${cir}`} /></g>; })}
        <g transform="rotate(90 100 100)"><text x="100" y="104" textAnchor="middle" fontSize="20" fontWeight="700" fill={C.ink}>{fmt(t.users)}</text><text x="100" y="118" textAnchor="middle" fontSize="8.5" fill="#94a3b8">users</text></g>
      </svg>
      <ul className="w-full space-y-3">
        {rings.map(g => <li key={g.label} className="flex items-center justify-between gap-3 text-sm"><span className="flex items-center gap-2.5 font-medium text-[#101820]"><i className="h-2.5 w-2.5 rounded-full" style={{ background: g.c }} />{g.label}</span><span className="tabular-nums text-[#64748b]"><b className="text-[#101820]">{fmt(g.v)}</b> · {pct(g.v, t.users)}%</span></li>)}
      </ul>
    </div>
  );
}

/* 7 ─ Semi-circle gauge scorecard ─────────────────────────────────────── */
export function Gauge({ value, label, hint, color }: { value: number; label: string; hint: string; color: string }) {
  const v = Math.max(0, Math.min(100, value)), N = 36, lit = Math.round((v / 100) * N);
  const pt = (r: number, i: number): [number, number] => { const a = Math.PI + (i / (N - 1)) * Math.PI; return [Math.round((70 + Math.cos(a) * r) * 100) / 100, Math.round((74 + Math.sin(a) * r) * 100) / 100]; };
  return (
    <div className="hud-gauge rounded-xl bg-[#f8fafc] p-4 text-center">
      <svg viewBox="0 0 140 86" className="mx-auto w-full max-w-[160px]" role="img" aria-label={`${label}: ${v}%`} style={{ color }}>
        {Array.from({ length: N }, (_, i) => { const [x1, y1] = pt(46, i), [x2, y2] = pt(i % 5 === 0 ? 62 : 58, i); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={i < lit ? color : "var(--strong)"} strokeWidth={i % 5 === 0 ? 3 : 2.2} strokeLinecap="round" className={i < lit ? "hud-tick" : ""} style={{ animationDelay: `${i * 22}ms` }} />; })}
        <path d="M30,74 A40,40 0 0 1 110,74" fill="none" stroke="var(--line)" strokeWidth="1" strokeDasharray="1 3" />
        <text x="70" y="70" textAnchor="middle" fontSize="21" fontWeight="700" fill={C.ink} className="hud-num">{v}%</text>
      </svg>
      <p className="mt-1 text-sm font-semibold text-[#101820]">{label}</p><p className="mt-0.5 text-[11px] text-[#94a3b8]">{hint}</p>
    </div>
  );
}
export function Scorecard({ d }: { d: AnalyticsData }) {
  const t = d.totals;
  const viewsPer = t.published ? t.views / t.published : 0;
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Gauge value={pct(t.published, t.portfolios)} label="Publish rate" hint="Portfolios made public" color={C.emerald} />
        <Gauge value={pct(t.usersWithPortfolio, t.users)} label="Creator rate" hint="Users who built one" color={C.indigo} />
        <Gauge value={pct(t.downloads, t.views)} label="Download rate" hint="Downloads per view" color={C.rose} />
        <Gauge value={d.retentionRate} label="Retention" hint="Cohort estimate" color={C.sky} />
      </div>
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between text-xs"><span className="font-semibold text-[#101820]">Portfolio status mix</span><span className="text-[#64748b]">{fmt(t.portfolios)} total · {viewsPer.toFixed(1)} views per published</span></div>
        <div className="flex h-3 overflow-hidden rounded-full bg-[#eef2f7]">
          <div style={{ width: `${pct(t.published, t.portfolios)}%`, background: C.emerald }} title={`Published ${t.published}`} />
          <div style={{ width: `${pct(t.drafts, t.portfolios)}%`, background: C.amber }} title={`Drafts ${t.drafts}`} />
        </div>
        <div className="mt-2 flex gap-5 text-[11px] text-[#64748b]"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: C.emerald }} />Published {fmt(t.published)}</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: C.amber }} />Draft / unpublished {fmt(t.drafts)}</span></div>
      </div>
    </div>
  );
}

/* ─ Shared 12-month series ──────────────────────────────────────────── */
export function useMonthSeries(data: AnalyticsData) {
  const [fallbackMonths, setFallbackMonths] = useState<string[]>([]);
  useEffect(() => { setFallbackMonths(lastTwelveMonths()); }, []);
  const months = useMemo(() => {
    const keys = Array.from(new Set([...Object.keys(data.userGrowth || {}), ...Object.keys(data.portfolioGrowth || {}), ...Object.keys(data.viewsGrowth || {}), ...Object.keys(data.downloadGrowth || {})])).sort().slice(-12);
    return keys.length >= 2 ? keys : fallbackMonths;
  }, [data, fallbackMonths]);
  const series: Series[] = useMemo(() => {
    const pick = (g: Record<string, number>) => months.map(m => g?.[m] || 0);
    return [
      { key: "users", label: "Registrations", color: C.indigo, values: pick(data.userGrowth) },
      { key: "ports", label: "Portfolios", color: C.emerald, values: pick(data.portfolioGrowth) },
      { key: "views", label: "Views", color: C.sky, values: pick(data.viewsGrowth) },
      { key: "dl", label: "Downloads", color: C.rose, values: pick(data.downloadGrowth) },
    ];
  }, [data, months]);
  return { months, series };
}
