export type Swatch = { hex: string; rgb: [number, number, number]; share: number };

export const toHex = ([r, g, b]: [number, number, number]) => "#" + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("").toUpperCase();
export function toHsl([r, g, b]: [number, number, number]): [number, number, number] {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}
export const luminance = ([r, g, b]: [number, number, number]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
export const readable = (rgb: [number, number, number]) => (luminance(rgb) > 0.4 ? "#111827" : "#ffffff");
export const nameOf = (hsl: [number, number, number]) => {
  const [h, s, l] = hsl; if (l < 12) return "Black"; if (l > 92) return "White"; if (s < 10) return l < 35 ? "Dark grey" : l > 70 ? "Light grey" : "Grey";
  const n = h < 15 || h >= 345 ? "Red" : h < 40 ? "Orange" : h < 65 ? "Yellow" : h < 160 ? "Green" : h < 200 ? "Teal" : h < 255 ? "Blue" : h < 290 ? "Purple" : "Pink";
  return (l < 30 ? "Dark " : l > 75 ? "Light " : "") + n.toLowerCase().replace(/^./, c => (l < 30 || l > 75 ? c : c.toUpperCase())) ;
};

/** Median-cut quantisation over a down-sampled image. Transparent pixels are ignored. */
export function extract(data: Uint8ClampedArray, k: number): Swatch[] {
  const px: [number, number, number][] = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 128) px.push([data[i], data[i + 1], data[i + 2]]);
  if (!px.length) return [];
  const total = px.length; let boxes: [number, number, number][][] = [px];
  while (boxes.length < k) {
    let bi = -1, best = 0;
    boxes.forEach((b, i) => { if (b.length < 2) return; const r = range(b); const score = Math.max(r[0], r[1], r[2]) * Math.sqrt(b.length); if (score > best) { best = score; bi = i; } });
    if (bi < 0) break;
    const b = boxes[bi], r = range(b), ch = r.indexOf(Math.max(...r));
    b.sort((x, y) => x[ch] - y[ch]); const mid = Math.floor(b.length / 2);
    boxes.splice(bi, 1, b.slice(0, mid), b.slice(mid));
  }
  let sw: Swatch[] = boxes.map(b => { const avg = [0, 1, 2].map(c => Math.round(b.reduce((a, p) => a + p[c], 0) / b.length)) as [number, number, number]; return { rgb: avg, hex: toHex(avg), share: b.length / total }; });
  // Merge near-duplicates so the palette is not full of almost-identical shades.
  const out: Swatch[] = [];
  for (const s of sw.sort((a, b) => b.share - a.share)) { const m = out.find(o => dist(o.rgb, s.rgb) < 22); if (m) m.share += s.share; else out.push({ ...s }); }
  return out.sort((a, b) => b.share - a.share);
}
const range = (b: [number, number, number][]) => [0, 1, 2].map(c => { let lo = 255, hi = 0; for (const p of b) { if (p[c] < lo) lo = p[c]; if (p[c] > hi) hi = p[c]; } return hi - lo; });
const dist = (a: [number, number, number], b: [number, number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
