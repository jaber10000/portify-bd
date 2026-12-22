"use client";
import { useEffect, useId, useState } from "react";

/** Counts up to the value once; reduced-motion users see the value at once. */
export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(value); return; }
    let frame = 0; const start = performance.now();
    const tick = (now: number) => { const t = Math.min(1, (now - start) / 1100); setShown(Math.round(value * (1 - (1 - t) ** 3))); if (t < 1) frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown}{suffix}</>;
}

const polar = (cx: number, cy: number, r: number, deg: number): [number, number] => { const a = ((deg - 90) * Math.PI) / 180; return [Math.round((cx + Math.cos(a) * r) * 100) / 100, Math.round((cy + Math.sin(a) * r) * 100) / 100]; };

/** Robotic dial: a ring of 60 ticks that light up to the value, an inner track and a slow scanner sweep. */
export function Ring({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(100, value)), N = 60, lit = Math.round((v / 100) * N), id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 100" className="hud-dial" role="img" aria-label={`${label}: ${v}%`}>
      <defs><radialGradient id={`dl-${id}`}><stop offset="60%" stopColor="var(--color-brand-500)" stopOpacity="0" /><stop offset="100%" stopColor="var(--color-brand-500)" stopOpacity=".22" /></radialGradient></defs>
      <circle cx="50" cy="50" r="47" fill={`url(#dl-${id})`} />
      {Array.from({ length: N }, (_, i) => { const [x1, y1] = polar(50, 50, 38, (i / N) * 360), [x2, y2] = polar(50, 50, i % 5 === 0 ? 46 : 43.5, (i / N) * 360); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className={i < lit ? "on" : ""} style={{ animationDelay: `${i * 14}ms` }} />; })}
      <circle cx="50" cy="50" r="33" className="track" /><circle cx="50" cy="50" r="33" className="arc" pathLength={100} strokeDasharray={`${v} 100`} transform="rotate(-90 50 50)" />
      <g className="sweep"><line x1="50" y1="50" x2="50" y2="8" /></g>
      <text x="50" y="55" textAnchor="middle">{v}<tspan className="u">%</tspan></text>
    </svg>
  );
}

/** LED-style columns: each bar is a stack of small cells that light from the bottom. */
export function Bars({ items }: { items: { label: string; value: number }[] }) {
  const max = Math.max(1, ...items.map(i => i.value)), CELLS = 12;
  return (
    <div className="hud-led" role="img" aria-label={items.map(i => `${i.label} ${i.value}`).join(", ")}>
      {items.map((item, n) => {
        const lit = item.value > 0 ? Math.max(1, Math.round((item.value / max) * CELLS)) : 0;
        return (
          <div key={item.label}>
            <b>{item.value}</b>
            <span>{Array.from({ length: CELLS }, (_, c) => <i key={c} className={c < lit ? "on" : ""} style={{ animationDelay: `${n * 70 + c * 45}ms`, gridRowStart: CELLS - c }} />)}</span>
            <small>{item.label}</small>
          </div>
        );
      })}
    </div>
  );
}
