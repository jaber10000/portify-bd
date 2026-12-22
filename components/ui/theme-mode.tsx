"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePopoverStyle } from "@/components/ui/use-popover";
import { setAppearance, useAppearance } from "@/components/ui/appearance";

type Palette = "violet" | "emerald" | "ocean" | "rose" | "amber" | "slate";
const PALETTES: { id: Palette; label: string; color: string; soft: string }[] = [
  { id: "violet", label: "Violet", color: "#7c3aed", soft: "#eeeaff" },
  { id: "emerald", label: "Emerald", color: "#059669", soft: "#d1fae5" },
  { id: "ocean", label: "Ocean", color: "#0e7490", soft: "#cffafe" },
  { id: "rose", label: "Rose", color: "#e11d48", soft: "#ffe4e6" },
  { id: "amber", label: "Amber", color: "#d97706", soft: "#fef3c7" },
  { id: "slate", label: "Slate", color: "#475569", soft: "#e2e8f0" },
];
const PALETTE_KEY = "portify-color-theme";

export default function ThemeMode() {
  const [palette, setPalette] = useState<Palette>("violet");
  const [enabled, setEnabled] = useState<Palette[]>(PALETTES.map((p) => p.id));
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const popStyle = usePopoverStyle(open, anchor, 320);
  const [ready, setReady] = useState(false);
  const mode = useAppearance();
  const selected = useMemo(() => PALETTES.find((p) => p.id === palette) || PALETTES[0], [palette]);

  useEffect(() => {
    let savedPalette: Palette = "violet";
    try {
      const stored = localStorage.getItem(PALETTE_KEY) as Palette | null;
      if (stored && PALETTES.some((p) => p.id === stored)) savedPalette = stored;
    } catch { /* storage can be unavailable */ }

    const applyAccent = (nextPalette: Palette) => {
      const root = document.documentElement;
      root.dataset.accent = nextPalette;
    };

    fetch("/api/platform/config", { cache: "no-store" })
      .then((r) => r.ok ? r.json() : null)
      .then((config) => {
        const allowed = Array.isArray(config?.enabledColorThemes)
          ? PALETTES.map((p) => p.id).filter((id) => config.enabledColorThemes.includes(id))
          : PALETTES.map((p) => p.id);
        const active = allowed.length ? allowed : ["violet" as Palette];
        const configuredDefault = PALETTES.some((p) => p.id === config?.defaultColorTheme)
          ? config.defaultColorTheme as Palette : active[0];
        const nextPalette = active.includes(savedPalette) ? savedPalette : configuredDefault;
        try {
          if (!localStorage.getItem("portify-appearance") && (config?.defaultAppearance === "light" || config?.defaultAppearance === "dark")) {
            document.documentElement.dataset.theme = config.defaultAppearance; document.documentElement.style.colorScheme = config.defaultAppearance;
          }
        } catch { /* optional */ }
        setEnabled(active);
        setPalette(nextPalette);
        applyAccent(nextPalette);
        try { localStorage.setItem(PALETTE_KEY, nextPalette); } catch { /* optional */ }
      })
      .catch(() => { setPalette(savedPalette); applyAccent(savedPalette); })
      .finally(() => setReady(true));
  }, []);

  function choosePalette(next: Palette) {
    setPalette(next);
    const root = document.documentElement;
    root.dataset.accent = next;
    setOpen(false);
    try { localStorage.setItem(PALETTE_KEY, next); } catch { /* optional */ }
  }

  return (
    <div className="portify-theme-control relative">
      <button ref={anchor} type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="Choose color palette" title="Choose color palette" className="portify-theme-trigger">
        <span className="portify-theme-trigger-swatch" style={{ background: selected.color }} />
        <span className="hidden sm:inline">Colors</span>
        <span className="portify-theme-chevron" aria-hidden="true">⌄</span>
      </button>
      {open && popStyle && createPortal(<div className="portify-theme-popover" style={popStyle} role="dialog" aria-label="Choose appearance and color palette">
        <div className="flex items-center justify-between">
          <div><p className="text-sm font-extrabold">Appearance</p><p className="text-[11px] text-slate-500">Mode and accent color</p></div>
          <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100" aria-label="Close color palette">✕</button>
        </div>
        <div className="appearance-switch">{(["light", "dark"] as const).map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setAppearance(m)}>{m}</button>)}</div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {PALETTES.filter((p) => enabled.includes(p.id)).map((p) => <button key={p.id} type="button" onClick={() => choosePalette(p.id)} className={`flex items-center gap-2 rounded-xl border p-2 text-left text-xs font-bold transition ${palette === p.id ? "border-brand-400 bg-brand-50/70" : "border-slate-200 hover:bg-slate-50"}`}>
            <span className="grid h-7 w-7 place-items-center rounded-lg" style={{ background: p.soft }}><i className="h-3.5 w-3.5 rounded-full" style={{ background: p.color }} /></span>
            <span className="flex-1">{p.label}</span>{palette === p.id && <span className="text-brand-700">✓</span>}
          </button>)}
        </div>
        {!ready && <p className="mt-3 text-[10px] text-slate-400">Loading available palettes…</p>}
      </div>, document.body)}
    </div>
  );
}
