"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { THEMES, type ThemeId } from "@/lib/portfolio";
import PortfolioNav from "./portfolio-nav";

const PRESETS = [
  { id: "blue", name: "Royal Blue", color: "#059669" },
  { id: "navy", name: "Navy", color: "#064e3b" },
  { id: "teal", name: "Teal", color: "#0f766e" },
  { id: "emerald", name: "Emerald", color: "#059669" },
  { id: "rose", name: "Crimson", color: "#be123c" },
  { id: "slate", name: "Slate", color: "#475569" },
];

const isPremium = (t: { tier?: string }) => String(t.tier || "").trim().toLowerCase() === "premium";

type ThemeOption = { id: string; name: string; description: string; preview_url?: string | null; tier?: string; category?: string };

const THEME_LOOKS: Record<string, { bg: string; accent: string; label: string; gradient: string; layout: "header" | "sidebar"; side?: string; sideDark?: boolean }> = {
  "pro-aurora": { bg: "#ffffff", accent: "#6d3fe0", label: "Designer", layout: "header", gradient: "linear-gradient(120deg,#1e1246,#6d3fe0,#0ea5e9)" },
  "pro-midnight": { bg: "#0b0b14", accent: "#a78bfa", label: "Designer", layout: "header", gradient: "#0b0b14" },
  "pro-timeline": { bg: "#ffffff", accent: "#0f766e", label: "Designer", layout: "header", gradient: "linear-gradient(135deg,#ecfdf5,#ccfbf1)" },
  "pro-editorial": { bg: "#ffffff", accent: "#9f1239", label: "Designer", layout: "header", gradient: "linear-gradient(135deg,#fff1f2,#f5e1e5)" },
  "pro-bento": { bg: "#ffffff", accent: "#4f46e5", label: "Designer", layout: "header", gradient: "linear-gradient(135deg,#eef2ff,#ddd6fe)" },
  "pro-terminal": { bg: "#0d1117", accent: "#56d364", label: "Designer", layout: "header", gradient: "#0d1117" },
  "ats-classic": { bg: "#ffffff", accent: "#047857", label: "Single column", layout: "header", gradient: "linear-gradient(135deg,#ecfdf5,#d1fae5)" },
  "ats-modern": { bg: "#ffffff", accent: "#0f766e", label: "Left sidebar", layout: "sidebar", side: "#0f766e", sideDark: true, gradient: "linear-gradient(135deg,#ecfdf5,#ccfbf1)" },
  "ats-executive": { bg: "#ffffff", accent: "#b45309", label: "Executive serif", layout: "sidebar", side: "#0f172a", sideDark: true, gradient: "linear-gradient(135deg,#f1f5f9,#e2e8f0)" },
  "ats-corporate": { bg: "#ffffff", accent: "#047857", label: "Recruiter friendly", layout: "sidebar", side: "#ecfdf5", gradient: "linear-gradient(135deg,#ecfdf5,#d1fae5)" },
  "ats-minimal": { bg: "#ffffff", accent: "#334155", label: "Quiet & spacious", layout: "header", gradient: "linear-gradient(135deg,#f8fafc,#e2e8f0)" },
  "ats-compact": { bg: "#ffffff", accent: "#be123c", label: "Space efficient", layout: "header", gradient: "linear-gradient(135deg,#fff1f2,#ffe4e6)" },
};

export default function ThemeSelector({ userId }: { userId: string }) {
  const [selected, setSelected] = useState<ThemeId>("ats-classic");
  const [preset, setPreset] = useState("blue");
  const [font, setFont] = useState("sans");
  const [hero, setHero] = useState("centered");
  const [animation, setAnimation] = useState("rise");
  const [layout, setLayout] = useState("standard");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sort, setSort] = useState("recommended");
  const [availableThemes, setAvailableThemes] = useState<ThemeOption[]>(THEMES.map(t=>({...t})));
  useEffect(() => { try { setFavorites(JSON.parse(localStorage.getItem(`portifyFavoriteThemes:${userId}`) || "[]")); } catch { setFavorites([]); }
    let alive=true; fetch("/api/themes",{cache:"no-store"}).then(r=>r.json()).then(d=>{if(alive&&Array.isArray(d.themes)){const rows=d.themes as (ThemeOption&{active?:boolean})[];const hidden=new Set(rows.filter(t=>t.active===false).map(t=>t.id));const merged=THEMES.filter(x=>!hidden.has(x.id)).map(x=>({...x,...rows.find(t=>t.id===x.id)}));if(merged.length)setAvailableThemes(merged);}}).catch(()=>undefined);
    fetch("/api/platform/config",{cache:"no-store"}).then(r=>r.json()).then(d=>{if(alive&&typeof d.defaultTheme==="string"&&THEMES.some(t=>t.id===d.defaultTheme))setSelected(d.defaultTheme);}).catch(()=>undefined);
    return()=>{alive=false};
  }, [userId]);
  function toggleFavorite(id: string) { const next = favorites.includes(id) ? favorites.filter(x => x !== id) : [...favorites, id]; setFavorites(next); localStorage.setItem(`portifyFavoriteThemes:${userId}`, JSON.stringify(next)); }
  const visibleThemes = useMemo(() => availableThemes.filter(theme => { const look = THEME_LOOKS[theme.id] || THEME_LOOKS["ats-classic"]; const text = `${theme.name} ${theme.description} ${look.label}`.toLowerCase(); return text.includes(query.toLowerCase()) && (category === "all" || look.layout === category) && (!favoritesOnly || favorites.includes(theme.id)); }).sort((a,b)=>sort==="name"?a.name.localeCompare(b.name):sort==="premium"?Number(isPremium(b))-Number(isPremium(a))||a.name.localeCompare(b.name):sort==="free"?Number(isPremium(a))-Number(isPremium(b))||a.name.localeCompare(b.name):0), [query, category, favoritesOnly, favorites, availableThemes, sort]);
  const premiumCount = visibleThemes.filter(isPremium).length;
  const freeCount = visibleThemes.length - premiumCount;
  const filtersActive = query !== "" || category !== "all" || favoritesOnly || sort !== "recommended";
  function resetFilters() { setQuery(""); setCategory("all"); setFavoritesOnly(false); setSort("recommended"); }
  const accent = useMemo(() => PRESETS.find((item) => item.id === preset)?.color || "#059669", [preset]);

  function handleContinue() {
    const design = { accentColor: accent, colorPreset: preset, fontFamily: font, heroLayout: hero, animationStyle: animation, layout };
    localStorage.setItem(`selectedPortfolioTheme:${userId}`, selected);
    localStorage.setItem(`selectedPortfolioDesign:${userId}`, JSON.stringify(design));
    window.location.href = `/create-portfolio/details?theme=${selected}`;
  }

  return (
    <>
      <PortfolioNav userId={userId} />
      <main className="min-h-screen bg-[#f6f7fb]">
        <section className="relative overflow-hidden bg-[#101820] px-4 pb-24 pt-12 text-white sm:px-6 sm:pt-16">
          <div className="relative mx-auto max-w-7xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[.22em] backdrop-blur"><i className="h-1.5 w-1.5 rounded-full bg-emerald-400"/>Portify BD Studio</span>
            <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-black tracking-tight sm:text-6xl">Choose your <span className="text-brand-300">ATS-ready</span> portfolio</h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-[#64748b] sm:text-base">Clean, recruiter-friendly layouts that both people and applicant tracking systems can read. Pick one, personalize it, and publish in minutes.</p>
            <ol className="mx-auto mt-8 flex max-w-xl items-center justify-center gap-2 text-xs font-bold sm:gap-3">
              {["Choose theme", "Add details", "Preview & publish"].map((label, i) => (
                <li key={label} className="flex items-center gap-2 sm:gap-3">
                  <span className={`flex items-center gap-2 rounded-full px-3 py-1.5 ${i === 0 ? "bg-white text-brand-900 shadow-lg" : "bg-white/10 text-[#64748b]"}`}><b className={`grid h-5 w-5 place-items-center rounded-full text-[10px] ${i === 0 ? "bg-brand-600 text-white" : "bg-white/20"}`}>{i + 1}</b><span className="hidden sm:inline">{label}</span></span>
                  {i < 2 && <span className="h-px w-4 bg-white/30 sm:w-8"/>}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <div className="relative mx-auto -mt-14 max-w-7xl px-4 pb-16 sm:px-6">
          <section className="mb-6 flex flex-col gap-4 overflow-hidden rounded-2xl border border-brand-100 bg-white p-5 shadow-[0_20px_50px_-24px_rgba(76,29,149,.35)] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-100 text-xl">📄</span><div><p className="text-sm font-extrabold text-[#101820]">Need a job-ready resume too?</p><p className="mt-0.5 text-xs leading-5 text-[#64748b]">Build an ATS-friendly resume with 10 layouts, a small profile photo, and editable accent colors.</p></div></div>
            <Link href="/resume-builder" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-brand-800 hover:shadow-lg">Open Resume Builder <span aria-hidden>→</span></Link>
          </section>

          <section data-reveal className="mb-8 flex flex-col gap-3 rounded-2xl border border-white/70 bg-white/80 p-3 shadow-[0_14px_40px_-28px_rgba(15,23,42,.35)] backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1"><span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#94a3b8]">⌕</span><label htmlFor="theme-search" className="sr-only">Search themes</label><input id="theme-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search themes by name or style..." className="w-full rounded-xl border border-transparent bg-[#f8fafc] py-3 pl-10 pr-4 text-sm outline-none transition focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100"/></div>
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#eef2f7] p-1">{[{id:"all",label:"All themes"},{id:"header",label:"Single column"},{id:"sidebar",label:"Left sidebar"}].map(c=><button key={c.id} type="button" onClick={()=>setCategory(c.id)} className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${category===c.id?"bg-white text-brand-700 shadow-sm":"text-[#64748b] hover:text-[#18252b]"}`}>{c.label}</button>)}<button type="button" onClick={()=>setFavoritesOnly(v=>!v)} className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${favoritesOnly?"bg-rose-600 text-white shadow-sm":"text-rose-600 hover:bg-white"}`}>♥ Favorites</button></div><label className="flex items-center gap-2 px-1 text-xs font-semibold text-[#64748b]">Sort <select value={sort} onChange={e=>setSort(e.target.value)} className="rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-2 text-xs font-semibold text-[#2f3358]"><option value="recommended">Recommended</option><option value="name">Name A–Z</option><option value="free">Free first</option><option value="premium">Premium first</option></select></label>
          </section>

          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-semibold text-[#64748b]"><p aria-live="polite">Showing <b className="text-[#18252b]">{visibleThemes.length}</b> of {availableThemes.length} themes<span className="mx-2 text-[#64748b]">·</span><span className="text-emerald-700">{freeCount} Free</span><span className="mx-2 text-[#64748b]">·</span><span className="text-brand-700">{premiumCount} Premium</span></p>{filtersActive&&<button type="button" onClick={resetFilters} className="rounded-lg px-2.5 py-1.5 text-brand-700 hover:bg-white">Reset filters ✕</button>}</div>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {visibleThemes.map((theme) => {
              const look = THEME_LOOKS[theme.id] || THEME_LOOKS["ats-classic"];
              const active = selected === theme.id;
              return (
                <article data-reveal key={theme.id} data-tier={isPremium(theme) ? "premium" : "free"} className={`theme-card group relative overflow-hidden rounded-3xl border bg-white/80 text-left backdrop-blur-xl ${active ? "is-selected border-brand-500" : "border-white/70"}`}>
                  <button type="button" onClick={() => setSelected(theme.id)} aria-pressed={active} className="block w-full text-left">
                    <div className="relative h-72 overflow-hidden p-5 sm:p-6" style={{ background: theme.preview_url ? `url(${theme.preview_url}) center / cover` : look.gradient }}>
                      <div className="theme-mock mx-auto h-full max-w-[290px] overflow-hidden rounded-xl border border-white/70 bg-white shadow-2xl" style={{ backgroundColor: look.bg, color: theme.id === "pro-midnight" || theme.id === "pro-terminal" ? "#f1f0fb" : "#172033" }}>
                        {look.layout === "sidebar" ? (
                          <div className="grid h-full grid-cols-[92px_1fr]">
                            <div className="flex flex-col items-start p-2.5 pt-4" style={{ background: look.side, color: look.sideDark ? "#fff" : "#172033" }}>
                              <div className="grid h-10 w-10 place-items-center rounded-lg bg-white/80 text-[11px] font-black text-[#475569] ring-2 ring-white/60">RA</div>
                              <div className="mt-3 w-full space-y-1"><div className="h-1 w-full rounded bg-current opacity-25"/><div className="h-1 w-3/4 rounded bg-current opacity-25"/><div className="h-1 w-5/6 rounded bg-current opacity-25"/></div>
                            </div>
                            <div className="p-3">
                              <div className="border-b pb-1.5 text-right" style={{ borderColor: look.accent }}><div className="text-[11px] font-black leading-tight">Rahim Ahmed</div><div className="text-[7px] font-semibold" style={{ color: look.accent }}>CS Student</div></div>
                              <div className="mb-1.5 mt-3 h-1.5 w-12 rounded-full" style={{ background: look.accent }}/>
                              <div className="h-1.5 w-full rounded bg-[#e2e8f0]"/><div className="mt-1 h-1.5 w-4/5 rounded bg-[#e2e8f0]"/><div className="mt-1 h-1.5 w-11/12 rounded bg-[#e2e8f0]"/>
                              <div className="mb-1.5 mt-3 h-1.5 w-10 rounded-full" style={{ background: look.accent }}/>
                              <div className="h-1.5 w-full rounded bg-[#e2e8f0]"/><div className="mt-1 h-1.5 w-3/4 rounded bg-[#e2e8f0]"/>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="flex items-center justify-between gap-2 px-3 py-3" style={{ borderBottom: `2px solid ${look.accent}` }}>
                              <div className="flex items-center gap-2"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#e2e8f0] text-[10px] font-black text-[#475569]">RA</div><div className="w-10 space-y-1"><div className="h-1 w-full rounded bg-[#cbd5e1]"/><div className="h-1 w-4/5 rounded bg-[#cbd5e1]"/></div></div>
                              <div className="text-right"><div className="text-[11px] font-black leading-tight">Rahim Ahmed</div><div className="text-[7px] font-semibold" style={{ color: look.accent }}>CS Student</div></div>
                            </div>
                            <div className="p-3">
                              <div className="mb-1.5 h-1.5 w-12 rounded-full" style={{ background: look.accent }}/>
                              <div className="h-1.5 w-full rounded bg-[#e2e8f0]"/><div className="mt-1 h-1.5 w-5/6 rounded bg-[#e2e8f0]"/>
                              <div className="mb-1.5 mt-4 h-1.5 w-10 rounded-full" style={{ background: look.accent }}/>
                              <div className="h-1.5 w-full rounded bg-[#e2e8f0]"/><div className="mt-1 h-1.5 w-4/5 rounded bg-[#e2e8f0]"/><div className="mt-1 h-1.5 w-2/3 rounded bg-[#e2e8f0]"/>
                            </div>
                          </div>
                        )}
                      </div>
                      <span className={`theme-tier ${isPremium(theme) ? "theme-tier--premium" : "theme-tier--free"}`}>{isPremium(theme) ? <><span aria-hidden>✦</span> Premium</> : <><span aria-hidden>●</span> Free</>}</span><span aria-hidden="true" className="theme-cta">{active ? "Selected ✓" : "Select this theme"}</span>
                      {active && <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-lg"><span aria-hidden>✓</span> Selected</span>}
                    </div>
                    <div className="p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-extrabold text-[#101820]">{theme.name}</h2><div className="flex flex-wrap gap-1.5"><span className="rounded-full bg-[#eef2f7] px-2.5 py-1 text-[10px] font-bold text-[#475569]">{look.label}</span><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">{theme.id.startsWith("pro-") ? "Visual" : "ATS friendly"}</span></div></div>
                      <p className="mt-2 text-sm leading-6 text-[#64748b]">{theme.description}</p>
                    </div>
                  </button>
                  <div className="flex items-center justify-between border-t border-[#eef2f7] bg-white px-5 py-3">
                    <button type="button" onClick={()=>toggleFavorite(theme.id)} aria-label={favorites.includes(theme.id)?"Remove from favorites":"Add to favorites"} className={`rounded-lg px-2 py-1 text-lg transition ${favorites.includes(theme.id)?"text-rose-600":"text-[#64748b] hover:text-rose-500"}`}>{favorites.includes(theme.id)?"♥":"♡"}</button>
                    <div className="flex gap-1.5">{[look.accent, "#e2e8f0", "#64748b"].map((color) => <span key={color} className="h-3 w-3 rounded-full ring-1 ring-black/5" style={{ backgroundColor: color }}/>)}</div>
                    <Link href={`/create-portfolio/preview?theme=${theme.id}`} className="text-sm font-bold text-brand-700 transition hover:text-brand-900">Preview demo ↗</Link>
                  </div>
                </article>
              );
            })}
          </div>
          {visibleThemes.length===0&&<div className="rounded-2xl border border-dashed border-[#cbd5e1] bg-white p-12 text-center"><p className="text-2xl">🔍</p><p className="mt-2 text-sm font-semibold text-[#2f3358]">No themes match your search</p><p className="mt-1 text-xs text-[#64748b]">Try another keyword or switch the filter.</p><button type="button" onClick={resetFilters} className="mt-4 rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white">Reset filters</button></div>}

          <section className="mt-12 overflow-hidden rounded-3xl border border-[#e2e8f0] bg-white shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eef2f7] bg-gradient-to-r from-brand-50 to-white p-6 sm:p-8"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-brand-600">Step 1 · Personalize</p><h2 className="mt-2 text-2xl font-extrabold text-[#101820]">Make it yours</h2><p className="mt-1 text-sm text-[#64748b]">These choices will be applied to your new portfolio.</p></div><span className="rounded-full bg-brand-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm">{availableThemes.find(t => t.id === selected)?.name || selected}</span></div>
            <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-2">
              <div>
                <p className="text-sm font-bold text-[#18252b]">Color preset</p>
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">{PRESETS.map(item => <button key={item.id} type="button" onClick={()=>setPreset(item.id)} aria-pressed={preset===item.id} className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${preset===item.id ? "border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-100" : "border-[#e2e8f0] text-[#475569] hover:border-[#cbd5e1] hover:bg-[#f8fafc]"}`}><span className="h-5 w-5 rounded-full shadow-inner ring-2 ring-white" style={{backgroundColor:item.color}}/>{item.name}</button>)}</div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-bold text-[#18252b]">Typography<select value={font} onChange={e=>setFont(e.target.value)} className="mt-2 w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-3 text-sm font-normal outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100"><option value="sans">Modern Sans</option><option value="serif">Editorial Serif</option><option value="mono">Developer Mono</option><option value="display">Display</option></select></label>
                <label className="text-sm font-bold text-[#18252b]">Hero layout<select value={hero} onChange={e=>setHero(e.target.value)} className="mt-2 w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-3 text-sm font-normal outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100"><option value="centered">Centered</option><option value="split">Split / Side-by-side</option><option value="minimal">Minimal left aligned</option><option value="editorial">Editorial wide</option></select></label>
                <label className="text-sm font-bold text-[#18252b]">Content width<select value={layout} onChange={e=>setLayout(e.target.value)} className="mt-2 w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-3 text-sm font-normal outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100"><option value="standard">Standard</option><option value="wide">Wide</option><option value="compact">Compact</option></select></label>
                <label className="text-sm font-bold text-[#18252b]">Motion<select value={animation} onChange={e=>setAnimation(e.target.value)} className="mt-2 w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-3 text-sm font-normal outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100"><option value="rise">Soft rise</option><option value="fade">Gentle fade</option><option value="none">No animation</option></select></label>
              </div>
            </div>
            <div className="flex flex-col gap-4 border-t border-[#eef2f7] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8" style={{backgroundColor: `${accent}10`}}>
              <div className="flex items-center gap-3"><span className="h-10 w-10 rounded-xl shadow-inner ring-4 ring-white" style={{backgroundColor:accent}}/><div><p className="text-sm font-bold text-[#101820]">Selected accent</p><p className="mt-0.5 text-xs text-[#64748b]">{accent} · {font} · {hero} hero · {layout} width</p></div></div>
              <button type="button" onClick={handleContinue} className="rounded-xl px-8 py-4 text-sm font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl" style={{backgroundColor:accent}}>Continue to portfolio details →</button>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
