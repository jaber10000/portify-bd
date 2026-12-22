export type Shape = "square" | "rounded" | "circle";
export type FavOpts = { shape: Shape; padding: number; bg: string | null; fit: "contain" | "cover" };
export type Source = { kind: "image"; img: HTMLImageElement } | { kind: "text"; text: string; color: string };

export const SIZES = [16, 32, 48, 180, 192, 512] as const;
export const ICO_SIZES = [16, 32, 48];

export function render(src: Source, size: number, o: FavOpts): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d")!; g.imageSmoothingQuality = "high";
  const r = o.shape === "circle" ? size / 2 : o.shape === "rounded" ? size * 0.22 : 0;
  g.beginPath(); if (r) g.roundRect(0, 0, size, size, r); else g.rect(0, 0, size, size); g.clip();
  if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, size, size); }
  const pad = (size * o.padding) / 100, box = size - pad * 2;
  if (src.kind === "image") {
    const w = src.img.naturalWidth, h = src.img.naturalHeight, k = (o.fit === "cover" ? Math.max : Math.min)(box / w, box / h);
    // Step down in halves for sharper small sizes.
    const dw = w * k, dh = h * k;
    let cur: CanvasImageSource = src.img, cw = w, ch = h;
    while (cw / 2 >= dw && ch / 2 >= dh && cw > 2 && ch > 2) { const t = document.createElement("canvas"); t.width = Math.max(1, Math.round(cw / 2)); t.height = Math.max(1, Math.round(ch / 2)); const tg = t.getContext("2d")!; tg.imageSmoothingQuality = "high"; tg.drawImage(cur, 0, 0, t.width, t.height); cur = t; cw = t.width; ch = t.height; }
    g.drawImage(cur, (size - dw) / 2, (size - dh) / 2, dw, dh);

  } else {
    g.fillStyle = src.color; g.textAlign = "center"; g.textBaseline = "middle";
    const t = (src.text || "?").slice(0, 2); g.font = `800 ${box * (t.length > 1 ? 0.62 : 0.82)}px system-ui, "Segoe UI", sans-serif`;
    g.fillText(t, size / 2, size / 2 + box * 0.04);
  }
  return c;
}

export const toPng = (c: HTMLCanvasElement) => new Promise<Uint8Array>((res, rej) => c.toBlob(async b => (b ? res(new Uint8Array(await b.arrayBuffer())) : rej(new Error("Could not create the image."))), "image/png"));

/** ICO file holding PNG images (supported by every current browser). */
export function makeIco(images: { size: number; png: Uint8Array }[]): Blob {
  const head = new DataView(new ArrayBuffer(6 + 16 * images.length));
  head.setUint16(0, 0, true); head.setUint16(2, 1, true); head.setUint16(4, images.length, true);
  let offset = 6 + 16 * images.length;
  images.forEach((im, i) => {
    const p = 6 + 16 * i;
    head.setUint8(p, im.size >= 256 ? 0 : im.size); head.setUint8(p + 1, im.size >= 256 ? 0 : im.size); head.setUint8(p + 2, 0); head.setUint8(p + 3, 0);
    head.setUint16(p + 4, 1, true); head.setUint16(p + 6, 32, true); head.setUint32(p + 8, im.png.length, true); head.setUint32(p + 12, offset, true);
    offset += im.png.length;
  });
  return new Blob([head.buffer as ArrayBuffer, ...images.map(i => i.png as BlobPart)], { type: "image/x-icon" });
}

export const SNIPPET = `<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">`;

export const manifest = (name: string, color: string) => JSON.stringify({ name, short_name: name.slice(0, 12), icons: [{ src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" }, { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" }], theme_color: color, background_color: "#ffffff", display: "standalone" }, null, 2);
