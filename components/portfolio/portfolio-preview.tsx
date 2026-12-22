"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deletePortfolio, latestPortfolio, loadPortfolios, SAMPLE_PORTFOLIO, THEMES, publishPortfolio, unpublishPortfolio, syncPortfolioToCloud, getPortfolioAnalytics, getVisitorMessages, type Portfolio, type ThemeId, savePortfolio } from "@/lib/portfolio";
import PortfolioNav from "./portfolio-nav";
import ThemeTemplate from "./theme-templates";

export default function PortfolioPreview({
  userId,
  portfolioId,
  selectedTheme,
}: {
  userId: string;
  portfolioId?: string;
  selectedTheme?: ThemeId;
}) {
  // undefined = still loading, null = nothing saved to show
  const router = useRouter();
  const [draft, setDraft] = useState<Portfolio | null | undefined>(undefined);
  const [slug, setSlug] = useState("");
  const [notice, setNotice] = useState("");
  const [analytics, setAnalytics] = useState({ views: 0, days: [] as string[], devices: {} as Record<string,number> });
  const [inbox, setInbox] = useState<{name:string;email:string;body:string;createdAt:string}[]>([]);

  useEffect(() => {
    const list = loadPortfolios(userId);
    const found = portfolioId ? list.find((item) => item.id === portfolioId) : latestPortfolio(list);
    setDraft(found ?? null);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    setSlug(found?.slug || (found?.fullName || "my-portfolio").toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""));
    if (found?.slug) { setAnalytics(getPortfolioAnalytics(found.slug)); setInbox(getVisitorMessages(found.slug)); }
  }, [userId, portfolioId]);

  if (draft === undefined) {
    return <main className="p-10 text-center">Loading preview...</main>;
  }

  const theme = selectedTheme ?? draft?.theme ?? "ats-classic";
  // Browsing a theme (theme but no id) only borrows the latest data; it edits nothing.
  const browsing = !portfolioId && !!selectedTheme;
  const current = browsing ? null : draft;
  const idQuery = current ? `id=${encodeURIComponent(current.id)}&` : "";

  async function handlePublish() {
    if (!current) return;
    try { const updated = publishPortfolio(userId, current, slug); await syncPortfolioToCloud(updated); setDraft(updated); setNotice(`Portfolio published to the cloud. Public URL: ${window.location.origin}/p/${updated.slug}`); setAnalytics(getPortfolioAnalytics(updated.slug || "")); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Could not publish to the cloud. Save again and retry."); }
  }
  async function handleUnpublish() { if (!current) return; const updated = unpublishPortfolio(userId, current); try { await syncPortfolioToCloud(updated); setDraft(updated); setNotice("Portfolio unpublished from the cloud."); } catch (error) { setNotice(error instanceof Error ? error.message : "Could not unpublish from the cloud."); } }
  async function handleDownload() {
    if (current) {
      try { const response = await fetch("/api/portfolio/download", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ portfolioId: current.id, format: "pdf" }) }); if (!response.ok) { const result = await response.json().catch(()=>({})); setNotice(result.error || "Download will work, but cloud analytics could not record this export."); } } catch { setNotice("Download will work, but cloud analytics could not record this export."); }
    }
    window.print();
  }
  function handleCustomize(field: "accentColor" | "fontFamily" | "layout", value: string) { if (!current) return; const updated = { ...current, [field]: value, updatedAt: new Date().toISOString() }; savePortfolio(userId, updated); setDraft(updated); }
  function handleSeo(field: "seoTitle" | "seoDescription" | "ogImage", value: string) { if (!current) return; const updated = { ...current, [field]: value, updatedAt: new Date().toISOString() }; savePortfolio(userId, updated); setDraft(updated); }
  function handleDelete() {
    if (!current || !window.confirm(`Delete "${current.title}"? This cannot be undone.`)) return;
    deletePortfolio(userId, current.id);
    router.replace("/create-portfolio");
  }

  return (
    <main className="min-h-screen bg-[#eef2f7] text-[#101820]">
      <PortfolioNav userId={userId} activeId={current?.id} refresh={draft} />
      <header className="sticky top-0 z-10 border-b border-[#e2e8f0] bg-white">
        <div className="mx-auto max-w-5xl px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <Link href="/create-portfolio" className="text-sm font-semibold text-[#64748b] hover:text-[#101820]">All themes</Link>
            </div>
            <div className="flex items-center gap-3">
              {current && (
                <button type="button" onClick={handleDelete} className="text-sm font-semibold text-red-600 hover:text-red-700">
                  Delete
                </button>
              )}
              <Link
                href={`/create-portfolio/details?${idQuery}theme=${theme}`}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
              >
                {current ? "Edit portfolio" : "New with this theme"}
              </Link>
            </div>
          </div>

          <nav aria-label="Theme previews" className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {THEMES.map((item) => (
              <Link
                key={item.id}
                href={`/create-portfolio/preview?${idQuery}theme=${item.id}`}
                replace
                aria-current={item.id === theme ? "page" : undefined}
                className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold ${
                  item.id === theme
                    ? "border-brand-600 bg-brand-600 text-white"
                    : "border-[#e2e8f0] bg-white text-[#475569] hover:bg-[#f8fafc]"
                }`}
              >
                {item.name}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      {current && <section className="mx-auto mt-5 grid max-w-5xl gap-4 px-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
          <h2 className="font-bold">Theme customization</h2><p className="mt-1 text-xs text-[#64748b]">Changes save to this browser immediately.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="text-sm">Accent color<input aria-label="Accent color" type="color" value={current.accentColor || "#059669"} onChange={e=>handleCustomize("accentColor",e.target.value)} className="mt-2 h-10 w-full cursor-pointer rounded border"/></label>
            <label className="text-sm">Font<select className="mt-2 w-full rounded-lg border p-2" value={current.fontFamily || "sans"} onChange={e=>handleCustomize("fontFamily",e.target.value)}><option value="sans">Sans</option><option value="serif">Serif</option><option value="mono">Mono</option></select></label>
            <label className="text-sm">Layout<select className="mt-2 w-full rounded-lg border p-2" value={current.layout || "standard"} onChange={e=>handleCustomize("layout",e.target.value)}><option value="standard">Standard</option><option value="wide">Wide</option><option value="compact">Compact</option></select></label>
          </div>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
          <h2 className="font-bold">SEO & social preview</h2><div className="mt-2 rounded-lg bg-[#f8fafc] p-3 text-sm"><b>SEO readiness: {Math.round(([!!current.seoTitle,!!current.seoDescription,!!current.ogImage,!!current.fullName,!!current.headline,!!current.profileImage].filter(Boolean).length/6)*100)}%</b><p className="mt-1 text-xs text-[#64748b]">Add a title, concise description, social image, name, headline and profile photo.</p></div>
          <label className="mt-3 block text-sm">SEO title<input className="mt-1 w-full rounded-lg border p-2" value={current.seoTitle || ""} onChange={e=>handleSeo("seoTitle",e.target.value)} placeholder={current.fullName || "Your name"}/></label>
          <label className="mt-3 block text-sm">Meta description<textarea className="mt-1 w-full rounded-lg border p-2" rows={2} maxLength={160} value={current.seoDescription || ""} onChange={e=>handleSeo("seoDescription",e.target.value)} placeholder="A short description for search and social sharing"/></label>
          <label className="mt-3 block text-sm">Social preview image URL<input className="mt-1 w-full rounded-lg border p-2" type="url" value={current.ogImage || ""} onChange={e=>handleSeo("ogImage",e.target.value)} placeholder="https://..."/></label>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">Publishing</h2><p className="mt-1 text-xs text-[#64748b]">{current.status === "published" ? `Published · ${current.slug}` : "Currently saved as draft"}</p></div><div className="flex flex-wrap gap-2"><button onClick={handleDownload} className="rounded-lg border px-4 py-2 text-sm font-semibold">Download PDF / Print</button>{current.status === "published" ? <><button onClick={()=>{const url=`${window.location.origin}/p/${current.slug}`; navigator.clipboard?.writeText(url); setNotice("Preview URL copied (if clipboard permission is allowed).")}} className="rounded-lg border px-4 py-2 text-sm font-semibold">Copy share URL</button><button onClick={handleUnpublish} className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600">Unpublish</button></> : <button onClick={handlePublish} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white">Publish portfolio</button>}</div></div>
          {current.status !== "published" && <label className="mt-4 block max-w-md text-sm">Public URL slug<div className="mt-1 flex items-center gap-2"><span className="text-xs text-[#64748b]">/p/</span><input className="min-w-0 flex-1 rounded-lg border p-2" value={slug} onChange={e=>setSlug(e.target.value)} placeholder="your-name"/></div></label>}
          {notice && <p role="status" className="mt-3 rounded-lg bg-brand-50 p-3 text-sm text-brand-800">{notice}</p>}
          <p className="mt-3 text-xs text-amber-700">Prototype limitation: publish URLs, analytics and share data are stored in this browser. To make the site accessible to other people on the internet, connect Supabase Database/Storage and deploy the app with a domain.</p>
          {current.slug && <><p className="mt-2 text-sm">Local views recorded: <b>{analytics.views}</b></p><p className="mt-1 text-xs text-[#64748b]">Device estimate: desktop {analytics.devices.desktop||0} · mobile {analytics.devices.mobile||0} · tablet {analytics.devices.tablet||0}. These counts are local to this browser; visitor country is not collected.</p><div className="mt-4 border-t pt-4"><h3 className="font-semibold">Visitor messages ({inbox.length})</h3>{inbox.length ? <div className="mt-2 space-y-2">{inbox.map((m,i)=><div key={i} className="rounded-lg bg-[#f8fafc] p-3 text-sm"><b>{m.name}</b> · {m.email}<p className="mt-1">{m.body}</p><p className="mt-1 text-xs text-[#94a3b8]">{new Date(m.createdAt).toLocaleString()}</p></div>)}</div> : <p className="mt-1 text-xs text-[#64748b]">No messages recorded in this browser.</p>}</div></>}
          {current.slug && <p className="mt-2 text-sm">Planned custom subdomain: <b>{current.slug}.portifybd.com</b></p>}<p className="mt-2 text-xs text-[#64748b]">Wildcard subdomain routing is included in proxy.ts. Activate it only after deploying to a host and pointing *.portifybd.com DNS to that deployment. Public portfolio data still needs a shared database to work for other visitors.</p>
        </div>
      </section>}
      <div className="mx-auto max-w-5xl px-4 py-6">
        {!draft && (
          <p className="mb-4 rounded-xl bg-amber-50 p-3 text-center text-sm text-amber-800">
            This is sample data. Save your information to see your own portfolio here.
          </p>
        )}
        <div className="overflow-hidden rounded-2xl shadow-xl">
          <ThemeTemplate theme={theme} data={draft ?? SAMPLE_PORTFOLIO} />
        </div>
      </div>
    </main>
  );
}
