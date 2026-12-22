/** Small QR Code encoder (byte mode, versions 1 to 40, all four error-correction levels). No dependencies. */
export type Ecc = "L" | "M" | "Q" | "H";
const ECC_IDX: Record<Ecc, number> = { L: 0, M: 1, Q: 2, H: 3 };
const ECC_BITS: Record<Ecc, number> = { L: 1, M: 0, Q: 3, H: 2 };
const ECC_PER_BLOCK = [
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];
const NUM_BLOCKS = [
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];

function rawModules(v: number) {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
}
const dataCodewords = (v: number, e: Ecc) => Math.floor(rawModules(v) / 8) - ECC_PER_BLOCK[ECC_IDX[e]][v] * NUM_BLOCKS[ECC_IDX[e]][v];

function utf8(text: string): number[] { return Array.from(new TextEncoder().encode(text)); }

function rsDivisor(degree: number): number[] {
  const result = new Array(degree).fill(0); result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) { result[j] = mul(result[j], root); if (j + 1 < result.length) result[j] ^= result[j + 1]; }
    root = mul(root, 2);
  }
  return result;
}
function mul(x: number, y: number) { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; }
function rsRemainder(data: number[], div: number[]) {
  const result = div.map(() => 0);
  for (const b of data) { const f = b ^ (result.shift() as number); result.push(0); div.forEach((c, i) => { result[i] ^= mul(c, f); }); }
  return result;
}

export type QrCode = { size: number; version: number; modules: boolean[][] };

/** Encodes text into a QR matrix. Throws if the text is too long for the chosen level. */
export function encodeQr(text: string, ecc: Ecc = "M"): QrCode {
  const bytes = utf8(text);
  let version = 1;
  for (; ; version++) {
    if (version > 40) throw new Error("This text is too long for a QR code. Shorten it or lower the error correction.");
    const cap = dataCodewords(version, ecc) * 8, need = 4 + (version <= 9 ? 8 : 16) + bytes.length * 8;
    if (need <= cap) break;
  }
  const bits: number[] = [];
  const put = (val: number, len: number) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  put(4, 4); put(bytes.length, version <= 9 ? 8 : 16); bytes.forEach(b => put(b, 8));
  const capBits = dataCodewords(version, ecc) * 8;
  put(0, Math.min(4, capBits - bits.length)); put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capBits; pad ^= 0xec ^ 0x11) put(pad, 8);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));

  // Split into blocks, add error correction, interleave.
  const nb = NUM_BLOCKS[ECC_IDX[ecc]][version], el = ECC_PER_BLOCK[ECC_IDX[ecc]][version], raw = Math.floor(rawModules(version) / 8);
  const shortBlocks = nb - (raw % nb), shortLen = Math.floor(raw / nb);
  const blocks: number[][] = [], div = rsDivisor(el);
  for (let i = 0, k = 0; i < nb; i++) {
    const dat = data.slice(k, k + shortLen - el + (i < shortBlocks ? 0 : 1)); k += dat.length;
    const e = rsRemainder(dat, div);
    if (i < shortBlocks) dat.push(0);
    blocks.push(dat.concat(e));
  }
  const all: number[] = [];
  blocks[0].forEach((_, i) => blocks.forEach((b, j) => { if (i !== shortLen - el || j >= shortBlocks) all.push(b[i]); }));

  const size = version * 4 + 17;
  const m: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));
  const fn: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));
  const setFn = (x: number, y: number, dark: boolean) => { m[y][x] = dark; fn[y][x] = true; };
  const bit = (n: number, i: number) => ((n >>> i) & 1) !== 0;

  for (let i = 0; i < size; i++) { setFn(6, i, i % 2 === 0); setFn(i, 6, i % 2 === 0); }
  const finder = (cx: number, cy: number) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < size && y >= 0 && y < size) setFn(x, y, d !== 2 && d !== 4); } };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  const pos: number[] = [];
  if (version > 1) { const n = Math.floor(version / 7) + 2, step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (n * 2 - 2)) * 2; pos.push(6); for (let p = size - 7; pos.length < n; p -= step) pos.splice(1, 0, p); }
  pos.forEach((px, i) => pos.forEach((py, j) => { if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setFn(px + dx, py + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));

  const drawFormat = (mask: number) => {
    const d = (ECC_BITS[ecc] << 3) | mask; let rem = d;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits2 = ((d << 10) | rem) ^ 0x5412;
    for (let i = 0; i <= 5; i++) setFn(8, i, bit(bits2, i));
    setFn(8, 7, bit(bits2, 6)); setFn(8, 8, bit(bits2, 7)); setFn(7, 8, bit(bits2, 8));
    for (let i = 9; i < 15; i++) setFn(14 - i, 8, bit(bits2, i));
    for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, bit(bits2, i));
    for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, bit(bits2, i));
    setFn(8, size - 8, true);
  };
  drawFormat(0);
  if (version >= 7) {
    let rem = version; for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits2 = (version << 12) | rem;
    for (let i = 0; i < 18; i++) { const c = bit(bits2, i), a = size - 11 + (i % 3), b = Math.floor(i / 3); setFn(a, b, c); setFn(b, a, c); }
  }
  let k = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
      if (!fn[y][x] && k < all.length * 8) { m[y][x] = bit(all[k >>> 3], 7 - (k & 7)); k++; }
    }
  }
  const applyMask = (mask: number) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if (fn[y][x]) continue;
      const inv = [(x + y) % 2 === 0, y % 2 === 0, x % 3 === 0, (x + y) % 3 === 0, (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, ((x * y) % 2) + ((x * y) % 3) === 0, (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (((x + y) % 2) + ((x * y) % 3)) % 2 === 0][mask];
      if (inv) m[y][x] = !m[y][x];
    }
  };
  const penalty = () => {
    let p = 0, dark = 0;
    const lines: boolean[][] = [];
    for (let i = 0; i < size; i++) { lines.push(m[i]); lines.push(m.map(r => r[i])); }
    for (const line of lines) {
      let run = 1;
      for (let i = 1; i <= size; i++) { if (i < size && line[i] === line[i - 1]) run++; else { if (run >= 5) p += 3 + (run - 5); run = 1; } }
      const s = line.map(c => (c ? "1" : "0")).join("");
      for (const pat of ["10111010000", "00001011101"]) { let at = s.indexOf(pat); while (at !== -1) { p += 40; at = s.indexOf(pat, at + 1); } }
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if (m[y][x]) dark++;
      if (x + 1 < size && y + 1 < size && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3;
    }
    const total = size * size;
    return p + (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
  };
  let best = 0, bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) { applyMask(mask); drawFormat(mask); const s = penalty(); if (s < bestScore) { best = mask; bestScore = s; } applyMask(mask); }
  applyMask(best); drawFormat(best);
  return { size, version, modules: m };
}

export type QrStyle = { dark: string; light: string; border: number; dots: "square" | "round"; transparent?: boolean };

export function qrSvg(qr: QrCode, px: number, s: QrStyle): string {
  const n = qr.size + s.border * 2, cell = px / n;
  let d = "";
  for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) {
    if (!qr.modules[y][x]) continue;
    const X = (x + s.border) * cell, Y = (y + s.border) * cell;
    if (s.dots === "round") { const r = cell / 2; d += `M${(X + r).toFixed(2)} ${Y.toFixed(2)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 .01 0z`; }
    else d += `M${X.toFixed(2)} ${Y.toFixed(2)}h${cell.toFixed(2)}v${cell.toFixed(2)}h-${cell.toFixed(2)}z`;
  }
  const bg = s.transparent ? "" : `<rect width="${px}" height="${px}" fill="${s.light}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${px} ${px}" width="${px}" height="${px}" shape-rendering="${s.dots === "round" ? "geometricPrecision" : "crispEdges"}">${bg}<path d="${d}" fill="${s.dark}"/></svg>`;
}

export function qrCanvas(qr: QrCode, canvas: HTMLCanvasElement, px: number, s: QrStyle) {
  const n = qr.size + s.border * 2, cell = px / n;
  canvas.width = px; canvas.height = px;
  const c = canvas.getContext("2d")!;
  c.clearRect(0, 0, px, px);
  if (!s.transparent) { c.fillStyle = s.light; c.fillRect(0, 0, px, px); }
  c.fillStyle = s.dark;
  for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) {
    if (!qr.modules[y][x]) continue;
    const X = (x + s.border) * cell, Y = (y + s.border) * cell;
    if (s.dots === "round") { c.beginPath(); c.arc(X + cell / 2, Y + cell / 2, cell / 2, 0, Math.PI * 2); c.fill(); }
    else c.fillRect(Math.floor(X), Math.floor(Y), Math.ceil(cell) + (cell % 1 ? 1 : 0), Math.ceil(cell) + (cell % 1 ? 1 : 0));
  }
}
