"use client";
import { useEffect, useState, type CSSProperties, type RefObject } from "react";

/** Places a dropdown inside the screen, opening toward whichever side has room. */
export function usePopoverStyle(open: boolean, trigger: RefObject<HTMLElement | null>, width = 360): CSSProperties | undefined {
  const [style, setStyle] = useState<CSSProperties>();
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const el = trigger.current; if (!el) return;
      const r = el.getBoundingClientRect(), vw = window.innerWidth, gap = 10;
      const edge = document.documentElement.dataset.rail ? (vw < 1024 ? 70 : 92) : gap;
      const w = Math.min(width, vw - edge - gap);
      const spaceRight = vw - r.left, spaceLeft = r.right;
      // Prefer aligning the panel's right edge to the button; flip to the left edge when that runs off screen.
      let left = spaceLeft >= w ? r.right - w : spaceRight >= w ? r.left : vw - w - gap;
      left = Math.max(edge, Math.min(left, vw - w - gap));
      setStyle({ position: "fixed", left, right: "auto", top: r.bottom + 10, width: w, maxHeight: `calc(100vh - ${Math.round(r.bottom + 24)}px)` });
    };
    place();
    window.addEventListener("resize", place); window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open, trigger, width]);
  return open ? style : undefined;
}
