import { Suspense } from "react";
import Link from "next/link";
import { PublicShell } from "@/components/public/public-shell";
import StartJourneyLink from "@/components/home/start-journey-link";
import { Bars, Ring } from "@/components/ui/charts";
import { TOOLS, GROUPS } from "@/lib/toolbox/config";
import "./home.css";

const modules = [
  { n: "01", title: "Portfolio & Profile", desc: "Build a professional profile, organize your education, skills, projects and achievements, then present your work in one place.", href: "/create-portfolio", c: "bg-brand-50 text-brand-700", icon: "◈" },
  { n: "02", title: "Resume / CV Builder", desc: "Create and refine a structured resume that communicates your experience, strengths and career direction.", href: "/resume-builder", c: "bg-[#e4f7ee] text-brand-700", icon: "▤" },
  { n: "03", title: "Career Development Toolkit", desc: "Use practical career resources to prepare for internships, job applications and your next professional step.", href: "/tools", c: "bg-[#fff3d9] text-[#b45309]", icon: "↗" },
  { n: "04", title: "Focus Mate & Productivity", desc: "Build consistent study habits, track focus sessions and understand your productivity over time.", href: "/focus", c: "bg-[#ffe8ed] text-[#be123c]", icon: "◷" },
  { n: "05", title: "Notes & Personal Workspace", desc: "Keep important ideas, study notes and planning material organized in one convenient workspace.", href: "/notes", c: "bg-[#f1edff] text-[#6d45c0]", icon: "✎" },
  { n: "06", title: "Progress & Insights", desc: "Review your portfolio activity and focus insights to keep track of your ongoing development.", href: "/dashboard", c: "bg-[#eaf5ff] text-[#0369a1]", icon: "▥" },
  { n: "07", title: "AI Resume Analyzer", desc: "Review your CV with ATS estimates, skill gap insights and clear improvement actions.", href: "/ai-resume-analyzer", c: "bg-[#f1edff] text-[#6d45c0]", icon: "✦" },
  { n: "08", title: "AI Portfolio Review", desc: "Get recruiter-perspective feedback on your public portfolio and project presentation.", href: "/ai-portfolio-review", c: "bg-brand-50 text-brand-700", icon: "◈" },
];

const themes = [
  { id: "pro-aurora", name: "Aurora", bg: "linear-gradient(150deg,#1e1246,#7c3aed,#0ea5e9)", fg: "#fff" },
  { id: "pro-midnight", name: "Midnight", bg: "#0d0c19", fg: "#c4b5fd" },
  { id: "pro-editorial", name: "Editorial", bg: "#fdf0f2", fg: "#881337" },
  { id: "pro-terminal", name: "Terminal", bg: "#0d1117", fg: "#56d364" },
  { id: "pro-timeline", name: "Timeline", bg: "#e8f7f4", fg: "#0f766e" },
];
const tools = ["Portfolio and profile", "ATS resume", "Career toolkit", "Focus tracking", "Notes workspace", "Progress insights"];
const facts = [["8", "connected modules"], [String(TOOLS.length), "toolbox tools"], ["5+", "portfolio designs"], ["2", "themes: light and dark"]];
const steps = [
  { t: "Create your profile", d: "Add your education, skills, projects and achievements once. Everything else builds on it." },
  { t: "Publish and prepare", d: "Pick a portfolio design, export an ATS-friendly resume and use the career toolkit before you apply." },
  { t: "Track your progress", d: "Use focus sessions, notes and the dashboard to see what you finished and what is next." },
];

export default function Home() {
  return (
    <PublicShell>
      <main className="hm">
        <div className="hm-wrap hm-hero">
          <div className="hm-glow" aria-hidden="true" />
          <div className="hm-hero-copy relative">
            <h1>Build your skills. Shape your future. Own your journey.</h1>
            <p className="hm-lead">Portify BD brings your portfolio, resume, career resources, study focus and personal workspace together, from user life to your professional career.</p>
            <div className="hm-actions">
              <Suspense fallback={<Link href="/login" className="hm-primary">Start your journey</Link>}><StartJourneyLink className="hm-primary">Start your journey</StartJourneyLink></Suspense>
              <Link href="/features" className="hm-ghost">Explore platform</Link>
            </div>
            <ul className="hm-chips"><li>Portfolio</li><li>ATS resume</li><li>Career toolkit</li><li>Focus tracking</li><li>Notes</li><li>Dark and light</li></ul>
          </div>
          <div className="relative">
            <div className="hm-board" role="img" aria-label="Sample preview of the user dashboard">
              <small>Sample dashboard preview</small>
              <div className="hm-tiles">{[["Portfolios", "3"], ["Published", "2"], ["Skills", "12"]].map(([k, v]) => <div key={k} className="hm-tile"><small>{k}</small><b>{v}</b></div>)}</div>
              <div className="hm-panel hm-chart">
                <small>Profile views</small>
                <svg viewBox="0 0 400 110" className="mt-2 w-full">
                  <path className="f" d="M0 90C40 80 60 40 100 52S160 88 205 60 270 22 310 44 370 30 400 8V110H0Z" />
                  <path className="l" pathLength={100} d="M0 90C40 80 60 40 100 52S160 88 205 60 270 22 310 44 370 30 400 8" />
                </svg>
              </div>
              <div className="hm-row">
                <div className="hm-panel"><Ring value={86} label="Sample completion" /></div>
                <div className="hm-panel"><Bars items={[{ label: "Skills", value: 9 }, { label: "Projects", value: 5 }, { label: "Awards", value: 3 }, { label: "Study", value: 7 }, { label: "Notes", value: 6 }]} /></div>
              </div>
            </div>
            <div className="hm-float a" aria-hidden="true">Resume ready to download</div>
            <div className="hm-float b" aria-hidden="true">Portfolio published</div>
          </div>
        </div>

        <div className="hm-marquee" role="presentation" aria-hidden="true"><div className="hm-track">{[0, 1, 2, 3].map((n) => <div className="hm-set" key={n}>{tools.map((t) => <span key={t}>{t}</span>)}</div>)}</div></div>

        <div className="hm-wrap hm-block hm-about">
          <div>
            <h2>One place for your portfolio, resume and everyday career work</h2>
            <p>Portify BD is a career management platform built for students and early professionals in Bangladesh and beyond. Instead of keeping a CV in one app, notes in another and a portfolio somewhere else, you manage everything from a single account.</p>
            <p>Build a public portfolio with a design you choose, create an ATS-friendly resume, prepare with career resources, focus with study sessions, keep notes and watch your progress on a clear dashboard. A built-in toolbox adds everyday helpers such as PDF, Excel, OCR, QR codes and website checks.</p>
          </div>
          <dl className="hm-facts">{facts.map(([n, l]) => <div key={l}><dt>{n}</dt><dd>{l}</dd></div>)}</dl>
        </div>

        <div className="hm-wrap hm-block">
          <h2>Everything you need to manage your user and career journey</h2>
          <div className="hm-bento">
            {modules.map((m) => <Link href={m.href} key={m.n} className="hm-module" data-reveal><span>{m.icon}</span><h3>{m.title}</h3><p>{m.desc}</p></Link>)}
          </div>
        </div>

        <div className="hm-wrap hm-block">
          <h2>A free toolbox for the work around your career</h2>
          <p className="hm-sub">Most tools run in your browser, so your files stay on your device.</p>
          <div className="hm-tb">
            {GROUPS.map((g) => (
              <div key={g.id} className="hm-tbg">
                <h3>{g.title}</h3><p>{g.note}</p>
                <div>{TOOLS.filter((t) => t.group === g.id).map((t) => <Link key={t.id} href={t.href}><span aria-hidden="true">{t.icon}</span>{t.short}</Link>)}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="hm-wrap hm-block">
          <h2>How Portify BD works</h2>
          <ol className="hm-steps">{steps.map((st, i) => <li key={st.t} data-reveal><b>{i + 1}</b><h3>{st.t}</h3><p>{st.d}</p></li>)}</ol>
        </div>

        <div className="hm-wrap hm-block">
          <h2>Pick a portfolio style that fits you</h2>
          <div className="hm-themes">
            {themes.map((t) => <Link key={t.id} href={`/create-portfolio/preview?theme=${t.id}`} className="hm-theme" style={{ background: t.bg, color: t.fg }} data-reveal><i className="h" /><i className="s" /><i /><i /><i className="s" /><i /><b>{t.name}</b></Link>)}
          </div>
        </div>

        <div className="hm-wrap">
          <div className="hm-cta">
            <h2>Make your learning, work and ambitions count</h2>
            <Suspense fallback={<Link href="/login">Get started free</Link>}><StartJourneyLink className="">Get started free</StartJourneyLink></Suspense>
          </div>
        </div>
      </main>
    </PublicShell>
  );
}
