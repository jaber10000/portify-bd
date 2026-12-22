"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import FocusInsights from "@/components/focus/focus-insights";
import { fmtMin, localKey, shortDate, type FocusData } from "@/lib/focus-insights";

type Row = { id: string; name: string; email: string; syncedAt: string; summary: { todayMinutes: number; weekMinutes: number; totalMinutes: number; streak: number; completion30: number | null; lastActive: string } };
type List = { students: Row[]; totals: { students: number; activeToday: number; avgWeekMinutes: number; totalMinutes: number } };

export function AdminFocusList() {
  const [d, setD] = useState<List | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"recent" | "week" | "streak" | "total">("recent");
  useEffect(() => {
    fetch(`/api/admin/focus?today=${localKey()}`, { cache: "no-store" })
      .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setD(j); })
      .catch(e => setError(e.message || "Could not load focus insights"));
  }, []);
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = (d?.students || []).filter(s => !term || s.name.toLowerCase().includes(term) || s.email.toLowerCase().includes(term));
    const by = { recent: (s: Row) => s.summary.lastActive, week: (s: Row) => s.summary.weekMinutes, streak: (s: Row) => s.summary.streak, total: (s: Row) => s.summary.totalMinutes };
    return [...list].sort((a, b) => { const x = by[sort](a), y = by[sort](b); return typeof x === "string" ? String(y).localeCompare(x) : Number(y) - Number(x); });
  }, [d, q, sort]);

  if (error) return <p className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}. If the table is missing, run supabase/focus-insights.sql.</p>;
  if (!d) return <p className="rounded-xl bg-white p-6">Loading focus insights…</p>;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[{ l: "Users tracked", v: String(d.totals.students) }, { l: "Active today", v: String(d.totals.activeToday) }, { l: "Avg weekly focus", v: fmtMin(d.totals.avgWeekMinutes) }, { l: "Total focus time", v: fmtMin(d.totals.totalMinutes) }].map(c => <div key={c.l} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-semibold text-slate-500">{c.l}</p><p className="mt-2 text-2xl font-black">{c.v}</p></div>)}
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-black">User focus insights</h2>
          <div className="flex flex-wrap gap-2">
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name or email" className="rounded-lg border px-3 py-2 text-sm" />
            <select value={sort} onChange={e => setSort(e.target.value as typeof sort)} aria-label="Sort by" className="rounded-lg border px-2 py-2 text-sm"><option value="recent">Most recently active</option><option value="week">Most focus this week</option><option value="streak">Longest current streak</option><option value="total">Most focus overall</option></select>
          </div>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead><tr className="text-[11px] uppercase tracking-wide text-slate-400"><th className="py-2 font-semibold">User</th><th className="font-semibold">Today</th><th className="font-semibold">7 days</th><th className="font-semibold">Total</th><th className="font-semibold">Streak</th><th className="font-semibold">Tasks (30d)</th><th className="font-semibold">Last active</th><th /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(s => (
                <tr key={s.id}>
                  <td className="py-3"><p className="font-bold">{s.name || "Student"}</p><p className="text-[11px] text-slate-400">{s.email}</p></td>
                  <td>{fmtMin(s.summary.todayMinutes)}</td><td>{fmtMin(s.summary.weekMinutes)}</td><td>{fmtMin(s.summary.totalMinutes)}</td>
                  <td>{s.summary.streak}d</td><td>{s.summary.completion30 === null ? "-" : `${s.summary.completion30}%`}</td>
                  <td className="text-xs text-slate-500">{s.summary.lastActive ? shortDate(s.summary.lastActive) : "Never"}</td>
                  <td className="text-right"><Link href={`/admin/focus/${s.id}`} className="text-xs font-bold text-brand-700">View →</Link></td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={8} className="py-8 text-center text-sm text-slate-400">{d.students.length ? "No users match your search." : "No user has synced Focus Mate data yet."}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

type Detail = { user: { id: string; name: string; email: string }; data: FocusData | null; syncedAt: string | null };

export function AdminFocusStudent({ id, compact }: { id: string; compact?: boolean }) {
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch(`/api/admin/focus/${id}`, { cache: "no-store" })
      .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setD(j); })
      .catch(e => setError(e.message || "Could not load focus insights"));
  }, [id]);
  if (error) return <p className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>;
  if (!d) return <p className="rounded-xl bg-white p-6 text-sm">Loading focus insights…</p>;
  const empty = !d.data;
  return (
    <div className="space-y-4">
      {!compact && <Link href="/admin/focus" className="text-xs font-bold text-brand-700">← Back to focus insights</Link>}
      <section className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-5">
        <div><p className="text-[10px] font-black uppercase tracking-widest text-brand-700">FOCUS INSIGHTS</p><h2 className="mt-1 text-xl font-black">{d.user.name || "Student"}</h2><p className="text-sm text-slate-500">{d.user.email}</p></div>
        <div className="text-right text-[11px] text-slate-400">{d.syncedAt ? <>Last synced<br />{new Date(d.syncedAt).toLocaleString()}</> : "Not synced yet"}{compact && <><br /><Link href={`/admin/focus/${id}`} className="font-bold text-brand-700">Open full view →</Link></>}</div>
      </section>
      {empty ? <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">This user has not used Focus Mate yet.</p> : <FocusInsights data={d.data as FocusData} today={localKey()} name={d.user.name || d.user.email} />}
    </div>
  );
}
