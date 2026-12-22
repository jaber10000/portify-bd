import Link from "next/link";
import BrandMark from "@/components/brand/brand-mark";
import UserNav from "@/components/home/user-nav";
import HeaderBack from "@/components/navigation/header-back";

const links = [
  ["Platform", "/features"], ["Portfolio Themes", "/templates"], ["User Showcase", "/showcase"], ["Career Tools", "/tools"], ["About", "/about"],
] as const;

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight text-[#101820]">
      <BrandMark size={32} />
      Portify BD
    </Link>
  );
}

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#e2e8f0] bg-white/85 backdrop-blur-xl"><div className="brand-bar" />
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5">
        <div className="flex items-center gap-4 lg:gap-10">
          <HeaderBack />
          <Logo />
          <nav className="hidden items-center gap-1 text-sm font-medium text-[#475569] lg:flex">
            {links.map(([label, href]) => <Link key={href} href={href} className="rounded-md px-3 py-2 transition hover:text-[#101820]">{label}</Link>)}
          </nav>
        </div>
        <UserNav />
      </div>
    </header>
  );
}

export function PublicFooter() {
  const col = "grid gap-3 text-sm text-[#475569] [&_a:hover]:text-[#101820]";
  const h = "text-sm font-semibold text-[#101820]";
  return (
    <footer className="bg-[#f8fafc]"><div className="brand-bar" />
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-6 text-[#64748b]">An all-in-one user career management platform for portfolios, resumes, career preparation and productivity.</p>
        </div>
        <div><h3 className={h}>Product</h3><div className={`mt-4 ${col}`}><Link href="/features">Platform features</Link><Link href="/templates">Portfolio themes</Link><Link href="/showcase">User showcase</Link></div></div>
        <div><h3 className={h}>Resources</h3><div className={`mt-4 ${col}`}><Link href="/help">Help center</Link><Link href="/blog">Blog</Link><Link href="/faq">FAQ</Link><Link href="/contact">Contact</Link></div></div>
        <div><h3 className={h}>Legal</h3><div className={`mt-4 ${col}`}><Link href="/privacy">Privacy policy</Link><Link href="/terms">Terms of service</Link><Link href="/admin/login">Admin login</Link></div></div>
      </div>
      <div className="border-t border-[#e2e8f0]"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-6 text-xs text-[#94a3b8]"><span>© Portify BD. All rights reserved.</span><span>Made in Bangladesh</span></div></div>
      <div className="ft-mark" aria-label="Developed by Md Abdullah Al Jaber"><span aria-hidden="true">Md Abdullah Al Jaber</span><small>Developer · Md Abdullah Al Jaber</small></div>
    </footer>
  );
}

export function PublicShell({ children }: { children: React.ReactNode }) { return <><PublicHeader />{children}<PublicFooter /></>; }

export function PublicPage({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children: React.ReactNode }) {
  return (
    <PublicShell>
      <main className="min-h-[65vh] bg-white">
        <div className="hero-wash border-b border-[#e2e8f0] px-5 py-16 sm:py-24">
          <div className="mx-auto max-w-5xl">
            <p className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">{eyebrow}</p>
            <h1 className="mt-3 max-w-3xl text-4xl font-semibold leading-[1.1] tracking-tight text-[#101820] sm:text-5xl">{title}</h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-[#475569]">{description}</p>
          </div>
        </div>
        <div className="mx-auto max-w-5xl px-5 py-14">{children}</div>
      </main>
    </PublicShell>
  );
}
