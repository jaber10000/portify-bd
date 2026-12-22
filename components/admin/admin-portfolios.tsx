"use client";
import { useCallback, useEffect, useState } from "react";
import AdminShell from "./admin-shell";

type PortfolioRow = { id: string; owner_id: string; ownerName: string; title: string; slug: string | null; theme: string; status: string; created_at: string; updated_at: string; downloads: number; views:number; completion:number; is_featured:boolean };

export default function AdminPortfolios() {
  const [rows, setRows] = useState<PortfolioRow[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [theme, setTheme] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [themeOptions, setThemeOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams(); if (query.trim()) params.set("q", query.trim()); if (status !== "all") params.set("status", status); if (theme !== "all") params.set("theme", theme); params.set("page", String(page));
      const response = await fetch(`/api/admin/portfolios?${params}`, { cache: "no-store" });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Could not load portfolios");
      setRows(result.portfolios || []); setTotal(result.total || 0);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load portfolios"); }
    finally { setLoading(false); }
  }, [query, status, theme, page]);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 250); return () => window.clearTimeout(timer); }, [load]);
  useEffect(() => { fetch("/api/admin/management?kind=themes",{cache:"no-store"}).then(r=>r.ok?r.json():{items:[]}).then(d=>setThemeOptions((d.items||[]).map((t:any)=>t.id))).catch(()=>undefined); }, []);
  async function moderate(row: PortfolioRow, action: "unpublish" | "republish" | "delete" | "feature" | "unfeature") {
    const verb = action === "delete" ? "permanently delete" : action === "unpublish" ? "unpublish" : action === "republish" ? "republish" : action === "feature" ? "feature" : "remove from featured";
    if (action === "delete" && !window.confirm(`Are you sure you want to ${verb} “${row.title}”?`)) return;
    setBusy(row.id);
    try {
      const response = await fetch("/api/admin/portfolios", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: row.id, action }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Action failed");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Action failed"); }
    finally { setBusy(""); }
  }
  return <AdminShell title="Portfolio moderation" subtitle="Search, inspect and moderate every cloud portfolio."><main className="text-slate-900">
    <div className="mx-auto max-w-[1450px]">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-extrabold uppercase tracking-[.18em] text-brand-700">Portify BD · Administration</p><h1 className="mt-2 text-3xl font-black tracking-tight">Portfolio management</h1><p className="mt-2 text-sm text-slate-500">Review every cloud portfolio, check its owner and downloads, and moderate published content.</p></div><a href="/admin" className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">← Overview</a></div>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5"><div><h2 className="font-extrabold">All portfolios</h2><p className="mt-1 text-xs text-slate-500">Showing up to 200 latest cloud records</p></div><div className="flex flex-wrap gap-2"><input aria-label="Search portfolios" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} placeholder="Search title or owner…" className="w-52 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-400"/><select aria-label="Filter by theme" value={theme} onChange={e => { setTheme(e.target.value); setPage(1); }} className="rounded-xl border border-slate-200 px-3 py-2 text-sm"><option value="all">All themes</option>{Array.from(new Set([...themeOptions,...rows.map(r=>r.theme)])).map(t=><option key={t} value={t}>{t}</option>)}</select><select aria-label="Filter by status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }} className="rounded-xl border border-slate-200 px-3 py-2 text-sm"><option value="all">All statuses</option><option value="published">Published</option><option value="draft">Draft</option><option value="unpublished">Unpublished</option></select><button onClick={() => void load()} className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white hover:bg-brand-800">Refresh</button></div></div>
        {error && <p className="m-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{error}</p>}
        <div className="overflow-x-auto"><table className="w-full min-w-[920px] text-left text-sm"><thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3">Portfolio</th><th className="px-4 py-3">Owner</th><th className="px-4 py-3">Theme</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Views / Downloads</th><th className="px-4 py-3">Completion</th><th className="px-4 py-3">Created</th><th className="px-5 py-3">Moderation</th></tr></thead><tbody className="divide-y divide-slate-100">{rows.map(row => <tr key={row.id} className="hover:bg-slate-50/70"><td className="px-5 py-4"><p className="max-w-56 truncate font-bold text-slate-900">{row.title}</p><p className="mt-1 max-w-56 truncate text-[11px] text-slate-400">{row.slug ? `/p/${row.slug}` : "No public URL"}</p></td><td className="px-4 py-4"><span className="font-semibold text-slate-700">{row.ownerName}</span><span className="mt-1 block text-[10px] text-slate-400">{row.owner_id.slice(0, 8)}…</span></td><td className="px-4 py-4 capitalize text-slate-600">{row.theme.replaceAll("-", " ")}</td><td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${row.status === "published" ? "bg-emerald-50 text-emerald-700" : row.status === "unpublished" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"}`}>{row.status}</span></td><td className="px-4 py-4 text-xs font-bold tabular-nums">{row.views.toLocaleString()} / {row.downloads.toLocaleString()}</td><td className="px-4 py-4"><span className="font-bold">{row.completion}%</span><div className="mt-1 h-1.5 w-20 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-brand-500" style={{width:`${row.completion}%`}}/></div></td><td className="px-4 py-4 text-xs text-slate-500">{new Date(row.created_at).toLocaleDateString()}</td><td className="px-5 py-4"><div className="flex items-center gap-2"><a href={`/admin/portfolios/${row.id}`} className="rounded-lg border px-2.5 py-1.5 text-xs font-bold text-brand-700">Preview</a><button disabled={busy === row.id} onClick={() => void moderate(row, row.is_featured ? "unfeature" : "feature")} className="rounded-lg border px-2.5 py-1.5 text-xs font-bold">{row.is_featured ? "Unfeature" : "Feature"}</button>{row.status === "published" ? <button disabled={busy === row.id} onClick={() => void moderate(row, "unpublish")} className="rounded-lg border border-amber-200 px-2.5 py-1.5 text-xs font-bold text-amber-700 disabled:opacity-50">Unpublish</button> : <button disabled={busy === row.id} onClick={() => void moderate(row, "republish")} className="rounded-lg border border-emerald-200 px-2.5 py-1.5 text-xs font-bold text-emerald-700 disabled:opacity-50">Republish</button>}<button disabled={busy === row.id} onClick={() => void moderate(row, "delete")} className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-bold text-rose-700 disabled:opacity-50">Delete</button></div></td></tr>)}{!loading && rows.length === 0 && <tr><td colSpan={8} className="px-5 py-14 text-center text-sm text-slate-400">No cloud portfolios match this filter.</td></tr>}</tbody></table></div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4"><p className="text-xs text-slate-500">Showing {total ? (page-1)*50+1 : 0}–{Math.min(page*50,total)} of {total} portfolios</p><div className="flex gap-2"><button disabled={page<=1||loading} onClick={()=>setPage(p=>p-1)} className="rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-40">Previous</button><span className="px-2 py-2 text-xs font-bold text-slate-500">Page {page} / {Math.max(1,Math.ceil(total/50))}</span><button disabled={page>=Math.ceil(total/50)||loading} onClick={()=>setPage(p=>p+1)} className="rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-40">Next</button></div></div>
        {loading && <p className="border-t border-slate-100 px-5 py-4 text-xs text-slate-400">Loading platform records…</p>}
      </section>
      <p className="mt-4 text-xs leading-5 text-slate-400">Management actions affect cloud records only. Deleting a portfolio cannot be undone. Older browser-only drafts are not visible here until they are saved again after cloud sync is enabled.</p>
    </div>
  </main></AdminShell>;
}
