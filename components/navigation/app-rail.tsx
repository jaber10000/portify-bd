"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import PremiumSidebar from "./premium-sidebar";
import { createClient } from "@/lib/supabase/client";

const STUDENT = ["/dashboard", "/profile", "/notes", "/focus", "/tools", "/ai-resume-analyzer", "/ai-portfolio-review", "/showcase", "/help", "/resume-builder", "/custom-resume", "/website-builder", "/create-portfolio", "/notifications", "/toolbox"];
const hit = (p: string, list: string[]) => list.some((x) => p === x || p.startsWith(`${x}/`));

/** One sidebar for every signed-in page. It rests as a slim rail, opens on hover, and stays open after a click. */
export default function AppRail() {
  const pathname = usePathname() || "/";
  const admin = pathname.startsWith("/admin") && pathname !== "/admin/login";
  const user = !admin && hit(pathname, STUDENT);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [phone, setPhone] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!user) return;
    let live = true;
    try { createClient().auth.getSession().then(({ data }) => { if (live) setSignedIn(!!data.session); }).catch(() => live && setSignedIn(false)); }
    catch { setSignedIn(false); }
    return () => { live = false; };
  }, [user]);

  const show = admin || (user && signedIn === true);
  useEffect(() => {
    const root = document.documentElement;
    if (show) root.dataset.rail = "1"; else delete root.dataset.rail;
    return () => { delete root.dataset.rail; };
  }, [show]);
  useEffect(() => {
    const sync = () => setPhone(window.innerWidth < 1024);
    sync(); window.addEventListener("resize", sync); return () => window.removeEventListener("resize", sync);
  }, []);
  useEffect(() => { setPinned(false); setHover(false); }, [pathname]);

  const enter = useCallback(() => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setHover(true), 70); }, []);
  const leave = useCallback(() => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setHover(false), 160); }, []);
  if (!show) return null;

  const open = pinned || hover;
  return (
    <>
      {open && pinned && <button type="button" aria-label="Close sidebar" className="rail-scrim no-print" onClick={() => setPinned(false)} />}
      <div className={`app-rail no-print ${open ? "is-open" : ""}`} onMouseEnter={enter} onMouseLeave={leave}
        onClick={(e) => { if (!open && !(e.target as HTMLElement).closest("a")) setPinned(true); }}>
        <PremiumSidebar role={admin ? "admin" : "student"} collapsed={!open} onToggle={() => setPinned((v) => !v)} onNavigate={() => { setPinned(false); setHover(false); }} />
      </div>
    </>
  );
}
