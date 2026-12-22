"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

const KEY = "portify-nav-trail";
export const AUTH_PAGES = ["/login", "/login/user", "/register", "/admin/login"];
const read = (): string[] => { try { return JSON.parse(sessionStorage.getItem(KEY) || "[]"); } catch { return []; } };
const write = (v: string[]) => { try { sessionStorage.setItem(KEY, JSON.stringify(v.slice(-30))); } catch { /* optional */ } };
/** The page the visitor came from inside this app, or null when there is none worth returning to. */
export function previousPage(): string | null {
  const trail = read(); const prev = trail[trail.length - 2];
  return prev && !AUTH_PAGES.includes(prev) ? prev : null;
}

/** Remembers the in-app page trail so every Back button returns somewhere real. */
export default function NavHistory() {
  const pathname = usePathname();
  useEffect(() => {
    const trail = read(); const last = trail[trail.length - 1];
    if (last === pathname) return;
    if (trail[trail.length - 2] === pathname) trail.pop(); else trail.push(pathname);
    write(trail);
  }, [pathname]);
  return null;
}
