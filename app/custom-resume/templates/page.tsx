import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
const themes = [
 { id: "ats-classic", name: "Classic", desc: "Clean single-column resume with clear sections.", tone: "bg-slate-900" },
 { id: "ats-modern", name: "Modern", desc: "Contemporary sidebar layout with a strong profile area.", tone: "bg-emerald-800" },
 { id: "ats-executive", name: "Executive", desc: "Polished layout for leadership and experienced professionals.", tone: "bg-amber-800" },
 { id: "ats-corporate", name: "Corporate", desc: "Structured, professional and recruiter-friendly.", tone: "bg-indigo-800" },
 { id: "ats-minimal", name: "Minimal", desc: "Elegant typography and generous whitespace.", tone: "bg-slate-600" },
 { id: "ats-compact", name: "Compact", desc: "Space-efficient layout for detailed experience.", tone: "bg-rose-800" },
 { id: "pro-aurora", name: "Aurora", desc: "Gradient hero with a round photo.", tone: "bg-slate-900" },
 { id: "pro-midnight", name: "Midnight", desc: "Dark layout with soft violet cards.", tone: "bg-slate-900" },
 { id: "pro-timeline", name: "Timeline", desc: "Experience and education on a clear timeline.", tone: "bg-slate-900" },
 { id: "pro-editorial", name: "Editorial", desc: "Serif magazine style with side headings.", tone: "bg-slate-900" },
 { id: "pro-bento", name: "Bento", desc: "Tiled dashboard-style showcase.", tone: "bg-slate-900" },
 { id: "pro-terminal", name: "Terminal", desc: "Dark monospace look for developers.", tone: "bg-slate-900" },
];
async function Content(){ await connection(); const supabase=await createClient(); const {data,error}=await supabase.auth.getClaims(); if(error||!data?.claims) redirect("/login?next=/custom-resume/templates"); if(isConfiguredAdminEmail(String(data.claims.email||""))) redirect("/admin"); return <main className="min-h-screen bg-slate-50 px-5 py-10"><div className="mx-auto max-w-6xl"><Link href="/dashboard" className="text-sm font-bold text-brand-700">← Dashboard</Link><p className="mt-8 text-xs font-black uppercase tracking-[.2em] text-brand-700">CUSTOM RESUME BUILDER</p><h1 className="mt-2 text-3xl font-black">Choose a resume template</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Use your personal, education, experience, skills and project information to create a customized resume. This is separate from the ATS Resume Builder.</p><div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{themes.map(t=><article key={t.id} className="overflow-hidden rounded-2xl border bg-white shadow-sm"><div className={`${t.tone} p-5`}><div className="mx-auto aspect-[3/4] max-w-[150px] rounded-lg bg-white p-4 shadow-xl"><div className="h-2 w-2/3 rounded bg-slate-800"/><div className="mt-2 h-1 w-1/2 rounded bg-slate-300"/><div className="mt-5 h-1 w-full rounded bg-slate-200"/><div className="mt-2 h-1 w-5/6 rounded bg-slate-200"/><div className="mt-5 h-1 w-1/3 rounded bg-slate-500"/><div className="mt-2 h-1 w-full rounded bg-slate-200"/><div className="mt-2 h-1 w-4/5 rounded bg-slate-200"/></div></div><div className="p-5"><h2 className="font-extrabold">{t.name}</h2><p className="mt-2 min-h-10 text-xs leading-5 text-slate-500">{t.desc}</p><Link href={`/custom-resume?theme=${t.id}`} className="mt-4 block rounded-xl bg-slate-950 px-4 py-3 text-center text-sm font-bold text-white hover:bg-brand-700">Use this template →</Link></div></article>)}</div></div></main> }
export default function CustomResumeTemplatesPage(){return <Suspense fallback={<div className="p-10 text-center">Loading resume templates…</div>}><Content/></Suspense>}
