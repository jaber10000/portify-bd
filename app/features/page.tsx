import Link from "next/link";
import { PublicPage } from "@/components/public/public-shell";

const items = [
  ["Portfolio & Profile Management", "Create a professional profile and organize your education, experience, projects, skills and achievements."],
  ["Resume / CV Builder", "Prepare a structured resume that presents your background and strengths clearly."],
  ["Career Development Toolkit", "Access practical resources to support internship preparation, job readiness and career planning."],
  ["Focus Mate & Productivity", "Track focus sessions, build productive routines and review your focus insights."],
  ["Notes & Personal Workspace", "Capture ideas, organize study notes and keep useful information in one place."],
  ["User Dashboard & Analytics", "Manage your workspace and review available portfolio and productivity activity."],
  ["Portfolio Themes & Publishing", "Choose a portfolio design, preview your information and share it when publishing is configured."],
  ["Admin Control Center", "Provide administrators with user management, platform oversight and available activity insights."],
  ["AI Resume Analyzer", "Upload a CV for ATS compatibility estimates, missing skill insights, grammar checks and improvement recommendations."],
  ["AI Portfolio Review", "Review a public portfolio for missing sections, project highlights and recruiter-perspective feedback."],
];

export default function Features() {
  return <PublicPage eyebrow="Platform features" title="A connected workspace for your user and career journey." description="Portify BD combines career preparation, personal organization and professional presentation tools in one platform.">
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map(([title, desc], i) => <article key={title} className="rounded-3xl border border-slate-200 bg-white p-6"><span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-100 text-sm font-black text-brand-700">0{i + 1}</span><h2 className="mt-5 text-lg font-extrabold">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{desc}</p></article>)}</div>
    <Link href="/register" className="mt-8 inline-flex rounded-xl bg-brand-700 px-6 py-3 font-bold text-white">Start your journey →</Link>
  </PublicPage>;
}
