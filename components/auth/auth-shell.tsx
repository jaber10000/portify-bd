import Link from "next/link";
import BrandMark from "@/components/brand/brand-mark";
import PageBack from "@/components/navigation/page-back";

export default function AuthShell({ children, back = "/", title = "Your work, presented the way it deserves." }: { children: React.ReactNode; back?: string; title?: string }) {
  return (
    <main className="auth">
      <aside className="auth-art">
        <Link href="/" className="flex items-center gap-2.5 text-lg font-bold"><BrandMark size={34} />Portify BD</Link>
        <div className="auth-sheets" aria-hidden="true">
          {[0, 1, 2].map((n) => <div key={n} className="auth-sheet"><b /><i className="h" /><i className="a" /><i /><i /><i className="a" /><i /><i /></div>)}
        </div>
        <div><h2>{title}</h2><p className="mt-3 max-w-sm text-sm opacity-75">Portfolio, resume, focus and notes in one user workspace.</p></div>
      </aside>
      <section className="auth-main">
        <div className="absolute left-4 top-4"><PageBack fallback={back} /></div>
        <div className="auth-box">
          <Link href="/" className="mb-8 flex items-center gap-2 text-lg font-bold text-slate-900 lg:hidden"><BrandMark size={32} />Portify BD</Link>
          {children}
        </div>
      </section>
    </main>
  );
}
