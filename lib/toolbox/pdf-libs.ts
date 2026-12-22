/* eslint-disable @typescript-eslint/no-explicit-any */
/** Loads the PDF engines from /public/vendor (bundled with the app, so they work offline and need no npm install). */
let libPromise: Promise<any> | null = null;
let jsPromise: Promise<any> | null = null;

export function loadPdfLib(): Promise<any> {
  if ((window as any).PDFLib) return Promise.resolve((window as any).PDFLib);
  libPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "/vendor/pdf-lib.min.js"; s.async = true;
    s.onload = () => resolve((window as any).PDFLib);
    s.onerror = () => { libPromise = null; reject(new Error("Could not load the PDF engine. Check that public/vendor/pdf-lib.min.js was copied.")); };
    document.head.appendChild(s);
  });
  return libPromise;
}

export function loadPdfJs(): Promise<any> {
  jsPromise ??= (async () => {
    const mod = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ "/vendor/pdf.min.mjs" as string);
    mod.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
    return mod;
  })().catch(e => { jsPromise = null; throw new Error(`Could not load the PDF viewer engine. ${e instanceof Error ? e.message : ""}`); });
  return jsPromise;
}

export const fmtSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1048576).toFixed(2)} MB`);

/** "1-3, 5, 8-" to zero-based page indexes. Throws a readable message on bad input. */
export function parseRanges(input: string, total: number): number[] {
  const out: number[] = [];
  for (const raw of input.split(",").map(s => s.trim()).filter(Boolean)) {
    const m = raw.match(/^(\d+)?\s*-\s*(\d+)?$/) || raw.match(/^(\d+)$/);
    if (!m) throw new Error(`"${raw}" is not a valid page range. Use numbers like 1-3, 5, 8-10.`);
    const single = /^\d+$/.test(raw);
    const a = single ? +raw : m[1] ? +m[1] : 1, b = single ? +raw : m[2] ? +m[2] : total;
    if (a < 1 || b > total || a > b) throw new Error(`Pages must be between 1 and ${total} (got "${raw}").`);
    for (let i = a; i <= b; i++) out.push(i - 1);
  }
  if (!out.length) throw new Error("Enter at least one page.");
  return out;
}
