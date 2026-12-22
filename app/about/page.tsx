import Link from "next/link";
import { PublicPage } from "@/components/public/public-shell";

export default function About() {
  return <PublicPage eyebrow="About Portify BD" title="More than a portfolio. A workspace for your next step." description="Portify BD is designed as an all-in-one user career management platform, bringing professional presentation, career preparation and personal productivity into one connected experience.">
    <div className="grid gap-5 md:grid-cols-2">
      <article className="rounded-3xl border bg-white p-7"><h2 className="text-xl font-extrabold">Our mission</h2><p className="mt-3 leading-7 text-slate-600">Help users and early-career professionals organize their growth, communicate their strengths and prepare for future opportunities with accessible digital tools.</p></article>
      <article className="rounded-3xl border bg-white p-7"><h2 className="text-xl font-extrabold">Who it is for</h2><p className="mt-3 leading-7 text-slate-600">Users, graduates and early-career professionals who want one place to manage portfolios, resumes, career resources, study focus and personal notes.</p></article>
      <article className="rounded-3xl border bg-white p-7 md:col-span-2"><h2 className="text-xl font-extrabold">One journey, connected tools</h2><p className="mt-3 leading-7 text-slate-600">From building a portfolio and preparing a resume to planning your work and tracking focus, Portify BD brings together tools that support different stages of user and career development.</p></article>
    </div>
    <Link href="/features" className="mt-8 inline-flex rounded-xl bg-brand-700 px-6 py-3 font-bold text-white">Explore the platform →</Link>
  </PublicPage>;
}
