"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminShell from "./admin-shell";
import { ActivityRings, Funnel, Heatmap, Scorecard, Spark, ThemeDonut, TrendChart, useMonthSeries, C, fmt, pct, type AnalyticsData } from "./analytics-visuals";
import { CountUp, Ring } from "@/components/ui/charts";

type M = AnalyticsData & {
  generatedAt: string; userGrowthRate: number; pendingReports: number; pendingVerifications: number;
  topTheme: { name: string; count: number } | null;
  topViewed: { id: string; title: string; theme: string; views: number; status: string }[];
  recentUsers: { id: string; full_name: string; created_at: string }[];
  recentPortfolios: { id: string; title: string; theme: string; status: string; created_at: string; ownerName: string }[];
};

const nice = (s: string) => s.replaceAll("-", " ");
const ICONS = {
  users: "M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 10.500a3.250 3.250 0 1 0 0-6.500 3.250 3.250 0 0 0 0 6.500ZM20 19v-1.5a3.500 3.500 0 0 0-2.500-3.350M15 4.150a3.250 3.250 0 0 1 0 6.200",
  folder: "M3.500 7a2 2 0 0 1 2-2h4l2 2.500h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z",
  eye: "M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  download: "M12 4v11M7.500 10.500 12 15l4.500-4.500M5 19.500h14",
  flag: "M5.500 21V4M5.500 4.500h12l-2.500 4 2.500 4h-12",
  check: "M12 3.500 19 6v5.500c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V6ZM9 12l2.200 2.200L15.500 10",
  refresh: "M19.500 12a7.500 7.500 0 1 1-2.200-5.300M19.500 4v4h-4",
};
function Icon({ d }: { d: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
}

function Panel({ title, note, action, children, className = "" }: { title: string; note?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`adm-panel ${className}`}>
      <header><div><h3>{title}</h3>{note && <p>{note}</p>}</div>{action}</header>
      {children}
    </section>
  );
}

function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="adm-seg" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  );
}

function Metric({ label, value, note, icon, series, color, id }: { label: string; value: number; note: string; icon: string; series: number[]; color: string; id: string }) {
  const last = series[series.length - 1] ?? 0, prev = series[series.length - 2] ?? 0;
  const delta = prev > 0 ? Math.round(((last - prev) / prev) * 100) : null;
  return (
    <div className="adm-metric" style={{ "--tone": color } as React.CSSProperties}>
      <div className="adm-metric-top">
        <span className="adm-icon"><Icon d={icon} /></span>
        <p>{label}</p>
        {delta !== null && <em className={delta < 0 ? "down" : ""} title="Compared with the previous month">{delta < 0 ? "▼" : "▲"} {Math.abs(delta)}%</em>}
      </div>
      <strong><CountUp value={value} /></strong>
      <small>{note}</small>
      <Spark values={series} color={color} id={id} />
    </div>
  );
}

const GROWTH = [["userGrowth", "Signups", "User registrations"], ["portfolioGrowth", "Portfolios", "Portfolios created"], ["viewsGrowth", "Views", "Portfolio views"], ["downloadGrowth", "Downloads", "CV downloads"]] as const;
type GrowthKey = (typeof GROWTH)[number][0];

function MonthlyBars({ data }: { data: M }) {
  const [key, setKey] = useState<GrowthKey>("userGrowth");
  const rows = Object.entries(data[key] || {}).sort(([a], [b]) => a.localeCompare(b)).slice(-12);
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <Panel title="Month by month" note={`${GROWTH.find((g) => g[0] === key)![2]}, last 12 months`}
      action={<Segmented label="Metric" value={key} onChange={(v) => setKey(v as GrowthKey)} options={GROWTH.map((g) => [g[0], g[1]])} />}>
      {rows.length ? (
        <div className="adm-bars" key={key}>
          {rows.map(([month, v], i) => (
            <div key={month} title={`${month}: ${fmt(v)}`}>
              <b>{v || ""}</b>
              <span><i style={{ height: `${v ? Math.max(5, (v / max) * 100) : 0}%`, animationDelay: `${i * 40}ms` }} /></span>
              <small>{new Date(`${month}-02`).toLocaleDateString("en", { month: "short" })}</small>
            </div>
          ))}
        </div>
      ) : <p className="adm-empty">No activity recorded yet.</p>}
    </Panel>
  );
}

function ThemePanel({ data }: { data: M }) {
  const [view, setView] = useState<"share" | "all">("share");
  const themes = Object.entries(data.themeCounts || {}).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...themes.map((t) => t[1]));
  return (
    <Panel title="Theme choices" note={data.topTheme ? `Most popular: ${nice(data.topTheme.name)} (${data.topTheme.count})` : "Which designs users pick"}
      action={<Segmented label="Theme view" value={view} onChange={(v) => setView(v as "share" | "all")} options={[["share", "Share"], ["all", "All"]]} />}>
      {view === "share" ? <ThemeDonut counts={data.themeCounts || {}} /> : (
        <div className="adm-rank">
          {themes.map(([name, count]) => (
            <div key={name}><p><span>{nice(name)}</span><b>{count}</b></p><i><i style={{ width: `${(count / max) * 100}%` }} /></i></div>
          ))}
          {!themes.length && <p className="adm-empty">No portfolio themes recorded yet.</p>}
        </div>
      )}
    </Panel>
  );
}

function Dashboard({ data }: { data: M }) {
  const { months, series } = useMonthSeries(data);
  const [u, p, v, dl] = series;
  const [tab, setTab] = useState<"overview" | "growth" | "activity">("overview");
  const [windowDays, setWindowDays] = useState<7 | 30 | 90>(30);
  const t = data.totals;
  const active = windowDays === 7 ? t.activeUsers7d : windowDays === 30 ? t.activeUsers30d : t.activeUsers90d;

  return (
    <>
      <nav role="tablist" aria-label="Dashboard sections" className="dash-tabs adm-tabs">{([["overview","Overview"],["growth","Growth and funnel"],["activity","Activity and performance"]] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={tab === k ? "on" : ""}>{l}</button>)}</nav>
      {tab === "overview" && <div className="dash-pane">
      <div className="adm-grid adm-metrics">
        <Metric id="adm-u" label="Registered users" value={t.users} note="All registered accounts" icon={ICONS.users} series={u.values} color={C.indigo} />
        <Metric id="adm-p" label="Total portfolios" value={t.portfolios} note={`${t.published} published · ${t.drafts} draft or unpublished`} icon={ICONS.folder} series={p.values} color={C.emerald} />
        <Metric id="adm-v" label="Portfolio views" value={t.views} note="Recorded public visits" icon={ICONS.eye} series={v.values} color={C.sky} />
        <Metric id="adm-d" label="CV downloads" value={t.downloads} note="Recorded exports" icon={ICONS.download} series={dl.values} color={C.rose} />
      </div>

      <div className="adm-grid adm-wide">
        <Panel title="Platform momentum" note="Signups, portfolios, views and downloads"><TrendChart months={months} series={series} /></Panel>
        <ThemePanel data={data} />
      </div>

      <div className="adm-grid adm-thirds">
        <Panel title="Most viewed portfolios" action={<Link className="adm-link" href="/admin/portfolios">Manage all</Link>}>
          <ul className="adm-list">
            {data.topViewed.map((x, i) => (
              <li key={x.id}><span className="adm-avatar">{i + 1}</span><div><p>{x.title}</p><small>{nice(x.theme)} · {x.status}</small></div><b>{fmt(x.views)}<small> views</small></b></li>
            ))}
          </ul>
          {!data.topViewed.length && <p className="adm-empty">No portfolio views yet.</p>}
        </Panel>
        <Panel title="Latest users" action={<Link className="adm-link" href="/admin/users">View all</Link>}>
          <ul className="adm-list">
            {data.recentUsers.map((x) => (
              <li key={x.id}><span className="adm-avatar">{(x.full_name || "S").slice(0, 1).toUpperCase()}</span><div><p>{x.full_name || "Student"}</p><small>{x.id.slice(0, 8)}…</small></div><time>{new Date(x.created_at).toLocaleDateString()}</time></li>
            ))}
          </ul>
          {!data.recentUsers.length && <p className="adm-empty">No users yet.</p>}
        </Panel>
        <Panel title="Latest portfolios" action={<Link className="adm-link" href="/admin/portfolios">Review</Link>}>
          <ul className="adm-list">
            {data.recentPortfolios.map((x) => (
              <li key={x.id}><span className="adm-avatar">{(x.title || "P").slice(0, 1).toUpperCase()}</span><div><p>{x.title}</p><small>{x.ownerName} · {nice(x.theme)}</small></div><span className={`adm-chip ${x.status === "published" ? "ok" : ""}`}>{x.status}</span></li>
            ))}
          </ul>
          {!data.recentPortfolios.length && <p className="adm-empty">No portfolios yet.</p>}
        </Panel>
      </div>
      </div>}
      {tab === "growth" && <div className="dash-pane">
      <div className="adm-grid adm-thirds">
        <Panel title="Signup to published" note={`${data.conversion.registrationToCreation}% create, ${data.conversion.creationToPublish}% of those publish`}>
          <Funnel conv={data.conversion} />
          <div className="adm-pair">
            <div><b>{fmt(t.usersWithPortfolio)}</b><span>Portfolio creators</span></div>
            <div><b>{fmt(t.publishedOwners)}</b><span>Published creators</span></div>
          </div>
        </Panel>
        <Panel title="Active users" note="Unique accounts with a recent sign-in"
          action={<Segmented label="Activity window" value={windowDays} onChange={(v) => setWindowDays(v as 7 | 30 | 90)} options={[[7, "7d"], [30, "30d"], [90, "90d"]]} />}>
          <p className="adm-big"><CountUp value={active} /><span>{pct(active, t.users)}% of users in {windowDays} days</span></p>
          <ActivityRings t={t} />
        </Panel>
        <Panel title="Growth and retention" note="Based on recorded cloud activity">
          <p className="adm-big">{data.userGrowthRate > 0 ? "+" : ""}{data.userGrowthRate}%<span>Registration growth vs last month</span></p>
          <div className="adm-ring"><Ring value={data.retentionRate} label="User retention" /><p>User retention<small>Cohort estimate</small></p></div>
          <div className="adm-ring"><Ring value={data.completionRate} label="Portfolio completion" /><p>Portfolio completion<small>Average score</small></p></div>
        </Panel>
      </div>

      </div>}
      {tab === "activity" && <div className="dash-pane">
      <div className="adm-grid adm-even">
        <MonthlyBars data={data} />
        <Panel title="Activity heatmap" note="Darker means busier for that metric"><Heatmap months={months} rows={series} /></Panel>
      </div>

      <div className="adm-grid"><Panel title="Performance scorecard" note="Publishing, creation, downloads and retention"><Scorecard d={data} /></Panel></div>

      </div>}
    </>
  );
}

export default function AdminDashboard() {
  const [data, setData] = useState<M | null>(null), [error, setError] = useState(""), [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const r = await fetch("/api/admin/metrics", { cache: "no-store" }), j = await r.json();
      if (!r.ok) throw new Error(j.error || "Could not load analytics");
      setData(j);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load analytics"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); const timer = window.setInterval(() => { void load(); }, 30000); return () => window.clearInterval(timer); }, [load]);

  return (
    <AdminShell title="Platform intelligence" subtitle="A live operational picture of the Portify BD ecosystem.">
      <div className="adm">
        <section className="adm-hero">
          <div>
            <p className="adm-live"><i />{data ? `Live data, updated ${new Date(data.generatedAt).toLocaleTimeString()}` : "Connecting to live data"}</p>
            <h2>Platform at a glance</h2>
            <p className="adm-sub">Users, portfolios, theme choices and engagement in one control room.</p>
            <div className="adm-actions">
              <button type="button" onClick={() => void load()} disabled={loading} className={loading ? "spin" : ""}><Icon d={ICONS.refresh} />{loading ? "Refreshing…" : "Refresh"}</button>
              <Link href="/admin/users">Users</Link>
              <Link href="/admin/portfolios">Portfolios</Link>
            </div>
          </div>
          <div className="adm-queue">
            <div><span><Icon d={ICONS.flag} /></span><b>{data ? fmt(data.pendingReports) : "–"}</b><p>Pending reports<small>Require moderation review</small></p></div>
            <div><span><Icon d={ICONS.check} /></span><b>{data ? fmt(data.pendingVerifications) : "–"}</b><p>Verification queue<small>User requests to review</small></p></div>
          </div>
        </section>

        {error && (
          <div className="adm-error" role="alert">
            <b>Analytics connection needs attention</b><p>{error}</p>
            <p>Run <code>supabase/role-based-portals-and-cloud-sync.sql</code> after the core and admin migrations. Also configure <code>SUPABASE_SERVICE_ROLE_KEY</code> and <code>PORTIFY_ADMIN_EMAILS</code> in the server environment.</p>
          </div>
        )}
        {data && <Dashboard data={data} />}
        {loading && !data && <div className="adm-grid adm-metrics">{Array.from({ length: 8 }, (_, i) => <div key={i} className="adm-skeleton" />)}</div>}
      </div>
    </AdminShell>
  );
}
