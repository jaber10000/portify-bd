/** Soft floating bubbles behind the whole app. Pure CSS, fixed positions (no randomness, so server and client match). */
const ORBS = [
  { x: 6, y: 12, s: 360, d: 46, c: "a" }, { x: 78, y: 4, s: 420, d: 58, c: "b" }, { x: 92, y: 62, s: 300, d: 52, c: "a" }, { x: 30, y: 78, s: 380, d: 64, c: "b" }, { x: 58, y: 40, s: 240, d: 40, c: "c" },
];
const BUBBLES = [
  { x: 8, s: 26, d: 26, t: 0 }, { x: 17, s: 14, d: 19, t: 6 }, { x: 27, s: 38, d: 34, t: 12 }, { x: 36, s: 18, d: 22, t: 3 }, { x: 47, s: 30, d: 30, t: 9 }, { x: 56, s: 12, d: 18, t: 14 },
  { x: 66, s: 34, d: 36, t: 5 }, { x: 74, s: 20, d: 24, t: 11 }, { x: 83, s: 44, d: 40, t: 2 }, { x: 91, s: 16, d: 20, t: 8 }, { x: 96, s: 28, d: 28, t: 15 }, { x: 3, s: 20, d: 23, t: 10 },
];
export default function Ambient() {
  return (
    <div className="ambient no-print" aria-hidden="true">
      {ORBS.map((o, i) => <span key={`o${i}`} className={`amb-orb c-${o.c}`} style={{ left: `${o.x}%`, top: `${o.y}%`, width: o.s, height: o.s, animationDuration: `${o.d}s`, animationDelay: `-${i * 7}s` }} />)}
      {BUBBLES.map((b, i) => <span key={`b${i}`} className="amb-bubble" style={{ left: `${b.x}%`, width: b.s, height: b.s, animationDuration: `${b.d}s`, animationDelay: `-${b.t}s` }} />)}
    </div>
  );
}
