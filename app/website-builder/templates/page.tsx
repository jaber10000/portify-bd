import Link from "next/link";
import {Suspense} from "react";
import {connection} from "next/server";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {isConfiguredAdminEmail} from "@/lib/auth/portal";
import TemplateGallery from "@/components/website-builder/template-gallery";
async function Content(){await connection();const s=await createClient();const{data,error}=await s.auth.getClaims();if(error||!data?.claims)redirect("/login?next=/website-builder/templates");if(isConfiguredAdminEmail(String(data.claims.email||"")))redirect("/admin");return <main className="min-h-screen bg-slate-50 px-5 py-10"><div className="mx-auto max-w-6xl"><Link href="/dashboard" className="text-sm font-bold text-brand-700">← Dashboard</Link><p className="mt-8 text-xs font-black uppercase tracking-[.2em] text-brand-700">WEBSITE PORTFOLIO BUILDER</p><h1 className="mt-2 text-3xl font-black">Choose a portfolio website design</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Seven different layouts, each with sample content you can replace. Open a live preview, pick one, then make it yours in the editor. This is separate from resume creation.</p><div className="mt-8"><TemplateGallery/></div><Link href="/website-builder" className="mt-8 inline-block text-sm font-bold text-brand-700">Or start with a blank custom portfolio →</Link></div></main>}
export default function WebsiteTemplatesPage(){return <Suspense fallback={<div className="p-10 text-center">Loading templates…</div>}><Content/></Suspense>}
