"use client";

import { useRouter } from "next/navigation";
import { previousPage } from "./nav-history";

/** Back action. Returns to the page the visitor came from; otherwise goes to the fallback.
 *  forceFallback is used by dashboard headers to always return home. */
export default function PageBack({ fallback = "/", label = "Back", className = "", forceFallback = false }: { fallback?: string; label?: string; className?: string; forceFallback?: boolean }) {
  const router = useRouter();
  function goBack() {
    if (!forceFallback && previousPage()) router.back();
    else router.push(fallback);
  }
  const home = label === "Home";
  return (
    <button type="button" onClick={goBack} aria-label={home ? "Go to homepage" : "Go back"} title={home ? "Go to homepage" : "Go back"} className={`page-back ${className}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M11 6l-6 6 6 6" /></svg><span>{label}</span>
    </button>
  );
}
