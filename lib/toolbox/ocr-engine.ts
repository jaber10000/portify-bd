/* eslint-disable @typescript-eslint/no-explicit-any */
/** Tesseract OCR engine loaded from /public/vendor/ocr (bundled, so it works offline and needs no npm install). */
let loader: Promise<any> | null = null;
export function loadTesseract(): Promise<any> {
  if ((window as any).Tesseract) return Promise.resolve((window as any).Tesseract);
  loader ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "/vendor/ocr/tesseract.min.js"; s.async = true;
    s.onload = () => resolve((window as any).Tesseract);
    s.onerror = () => { loader = null; reject(new Error("Could not load the OCR engine. Check that public/vendor/ocr was copied.")); };
    document.head.appendChild(s);
  });
  return loader;
}

export type OcrLang = "eng" | "ben" | "both";
export const LANG_LABEL: Record<OcrLang, string> = { eng: "English", ben: "Bangla (বাংলা)", both: "Bangla and English" };

export async function makeWorker(lang: OcrLang, onProgress: (p: number, status: string) => void): Promise<any> {
  const T = await loadTesseract();
  const langs = lang === "both" ? ["ben", "eng"] : [lang];
  return T.createWorker(langs, 1, {
    workerPath: "/vendor/ocr/worker.min.js",
    corePath: "/vendor/ocr/tesseract-core-simd-lstm.wasm.js",
    langPath: "/vendor/ocr",
    workerBlobURL: false,
    gzip: true,
    logger: (m: { status: string; progress: number }) => onProgress(m.progress ?? 0, m.status),
  });
}

/** Grayscale, stretch contrast and resize so that small phone photos and big scans both read well. */
export function prepare(src: HTMLCanvasElement | HTMLImageElement, clean: boolean): HTMLCanvasElement {
  const w0 = "naturalWidth" in src ? src.naturalWidth : src.width, h0 = "naturalHeight" in src ? src.naturalHeight : src.height;
  const longest = Math.max(w0, h0);
  const k = longest < 1400 ? Math.min(3, 1800 / longest) : longest > 4200 ? 4200 / longest : 1;
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = "high"; ctx.drawImage(src, 0, 0, c.width, c.height);
  if (!clean) return c;
  const img = ctx.getImageData(0, 0, c.width, c.height), d = img.data, hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) { const g = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0; d[i] = d[i + 1] = d[i + 2] = g; hist[g]++; }
  const total = c.width * c.height; let lo = 0, hi = 255, acc = 0;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > total * 0.01) { lo = i; break; } }
  acc = 0; for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > total * 0.01) { hi = i; break; } }
  if (hi - lo > 20) { const sc = 255 / (hi - lo); for (let i = 0; i < d.length; i += 4) { const v = Math.max(0, Math.min(255, (d[i] - lo) * sc)); d[i] = d[i + 1] = d[i + 2] = v; } }
  ctx.putImageData(img, 0, 0);
  return c;
}
