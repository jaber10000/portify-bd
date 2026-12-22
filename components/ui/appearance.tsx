"use client";
import { useEffect, useState } from "react";

export type Appearance = "light" | "dark";
export const APPEARANCE_KEY = "portify-appearance";

export function setAppearance(mode: Appearance) {
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
  try { localStorage.setItem(APPEARANCE_KEY, mode); } catch { /* storage can be unavailable */ }
  window.dispatchEvent(new CustomEvent("portify-appearance", { detail: mode }));
}

export function useAppearance() {
  const [mode, setMode] = useState<Appearance>("light");
  useEffect(() => {
    setMode(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    const sync = (e: Event) => setMode((e as CustomEvent<Appearance>).detail);
    window.addEventListener("portify-appearance", sync);
    return () => window.removeEventListener("portify-appearance", sync);
  }, []);
  return mode;
}

export default function AppearanceToggle() {
  const mode = useAppearance();
  const next: Appearance = mode === "dark" ? "light" : "dark";
  return (
    <button type="button" className="appearance-fab no-print" onClick={() => setAppearance(next)} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}>
      <svg key={mode} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        {mode === "dark" ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" /></> : <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />}
      </svg>
    </button>
  );
}
