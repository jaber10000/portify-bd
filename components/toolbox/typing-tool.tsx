"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cleanTyping } from "@/lib/toolbox/clean";
import { type TextMode, makeText } from "@/lib/toolbox/typing-text";
import type { TypingData, TypingRun } from "@/lib/toolbox/types";
import { useToolState } from "./use-tool-state";
import ToolShell from "./tool-shell";

const EMPTY: TypingData = { runs: [] };
const DURATIONS = [15, 30, 60, 120];
const MODES: { id: TextMode; label: string }[] = [{ id: "words", label: "Common words" }, { id: "sentences", label: "Sentences" }, { id: "punctuation", label: "Punctuation" }];
const level = (w: number) => (w >= 80 ? "Professional" : w >= 60 ? "Fast" : w >= 40 ? "Good" : w >= 25 ? "Average" : "Beginner");

function Trend({ runs }: { runs: TypingRun[] }) {
  const d = runs.slice(-30); if (d.length < 2) return <p className="tb-muted">Take at least two tests to see your trend.</p>;
  const max = Math.max(...d.map(r => r.wpm), 10), W = 560, H = 140, step = W / (d.length - 1);
  const pts = d.map((r, i) => `${(i * step).toFixed(1)},${(H - 14 - (r.wpm / max) * (H - 28)).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Speed over your last ${d.length} tests, from ${d[0].wpm} to ${d[d.length - 1].wpm} words per minute`} style={{ maxHeight: 170 }}>
      {[0.25, 0.5, 0.75, 1].map(f => <line key={f} x1="0" x2={W} y1={H - 14 - f * (H - 28)} y2={H - 14 - f * (H - 28)} stroke="var(--line)" strokeDasharray="3 5" />)}
      <polyline points={pts} fill="none" stroke="var(--color-brand-500)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {d.map((r, i) => <circle key={r.id} cx={i * step} cy={H - 14 - (r.wpm / max) * (H - 28)} r="3.5" fill="var(--color-brand-600)"><title>{`${r.wpm} WPM, ${r.acc}% accuracy`}</title></circle>)}
    </svg>
  );
}

export default function TypingTool({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const { data, update, sync } = useToolState<TypingData>("typing", userId, EMPTY, cleanTyping);
  const [mode, setMode] = useState<TextMode>("words");
  const [secs, setSecs] = useState(60);
  const [text, setText] = useState("");
  const [typed, setTyped] = useState("");
  const [state, setState] = useState<"idle" | "run" | "done">("idle");
  const [left, setLeft] = useState(60);
  const [result, setResult] = useState<TypingRun | null>(null);
  const keys = useRef({ total: 0, bad: 0 });
  const startAt = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const typedRef = useRef("");

  const fresh = useCallback(() => { window.clearInterval(timer.current); setText(makeText(mode)); setTyped(""); typedRef.current = ""; setState("idle"); setLeft(secs); setResult(null); keys.current = { total: 0, bad: 0 }; if (box.current) box.current.scrollTop = 0; }, [mode, secs]);
  useEffect(() => { fresh(); }, [fresh]);
  useEffect(() => () => window.clearInterval(timer.current), []);

  const correctChars = (t: string) => { let c = 0; for (let i = 0; i < t.length; i++) if (t[i] === text[i]) c++; return c; };

  const finish = useCallback((full: string) => {
    window.clearInterval(timer.current);
    const elapsed = Math.max(1, Math.min(secs, (Date.now() - startAt.current) / 1000)), good = correctChars(full), mins = elapsed / 60;
    const run: TypingRun = { id: Math.random().toString(36).slice(2, 10), at: Date.now(), wpm: Math.round(good / 5 / mins), raw: Math.round(full.length / 5 / mins), acc: keys.current.total ? Math.round(((keys.current.total - keys.current.bad) / keys.current.total) * 100) : 100, mistakes: keys.current.bad, chars: full.length, secs: Math.round(elapsed), mode: `${mode}-${secs}` };
    setResult(run); setState("done"); update(d => ({ runs: [...d.runs, run].slice(-300) }));
  }, [secs, mode, text, update]); // eslint-disable-line react-hooks/exhaustive-deps

  function onChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    if (state === "done") return;
    let v = e.target.value.replace(/\n/g, " ");
    if (v.length > text.length) v = v.slice(0, text.length);
    const prev = typedRef.current;
    if (state === "idle" && v.length) {
      setState("run"); startAt.current = Date.now();
      timer.current = window.setInterval(() => { const l = Math.max(0, secs - Math.floor((Date.now() - startAt.current) / 1000)); setLeft(l); if (l <= 0) finish(typedRef.current); }, 250);
    }
    if (v.length > prev.length) for (let i = prev.length; i < v.length; i++) { keys.current.total++; if (v[i] !== text[i]) keys.current.bad++; }
    typedRef.current = v; setTyped(v);
    if (v.length >= text.length) finish(v);
    const cur = box.current?.querySelector<HTMLElement>(".ty-cur"); if (cur && box.current) { const b = box.current; if (cur.offsetTop > b.scrollTop + b.clientHeight - 48) b.scrollTop = cur.offsetTop - 40; }
  }

  const live = useMemo(() => { if (state !== "run") return { wpm: 0, acc: 100 }; const el = Math.max(1, (Date.now() - startAt.current) / 1000); return { wpm: Math.round(correctChars(typed) / 5 / (el / 60)), acc: keys.current.total ? Math.round(((keys.current.total - keys.current.bad) / keys.current.total) * 100) : 100 }; }, [typed, left, state]); // eslint-disable-line react-hooks/exhaustive-deps
  const runs = data.runs, best = runs.length ? Math.max(...runs.map(r => r.wpm)) : 0, avg = runs.length ? Math.round(runs.reduce((a, r) => a + r.wpm, 0) / runs.length) : 0, accAvg = runs.length ? Math.round(runs.reduce((a, r) => a + r.acc, 0) / runs.length) : 0;
  const isBest = result && result.wpm >= best && runs.length > 1 && result.wpm > Math.max(0, ...runs.slice(0, -1).map(r => r.wpm));

  return (
    <ToolShell tool="typing" isAdmin={isAdmin} sync={sync}>
      <div className="tb-card tb-stack" onClick={() => input.current?.focus()}>
        <div className="tb-row">
          <div className="tb-tabs" role="tablist" aria-label="Text type">{MODES.map(m => <button key={m.id} type="button" role="tab" aria-selected={mode === m.id} className={`tb-tab ${mode === m.id ? "is-on" : ""}`} onClick={e => { e.stopPropagation(); setMode(m.id); }}>{m.label}</button>)}</div>
          <div className="tb-tabs" role="tablist" aria-label="Test length">{DURATIONS.map(d => <button key={d} type="button" role="tab" aria-selected={secs === d} className={`tb-tab ${secs === d ? "is-on" : ""}`} onClick={e => { e.stopPropagation(); setSecs(d); }}>{d}s</button>)}</div>
        </div>
        <div className="tb-stats" aria-live="off">
          <div className="tb-stat"><b>{state === "run" ? left : secs}<small>s</small></b>time left</div>
          <div className="tb-stat"><b>{state === "run" ? live.wpm : result ? result.wpm : 0}</b>WPM</div>
          <div className="tb-stat"><b>{state === "run" ? live.acc : result ? result.acc : 100}<small>%</small></b>accuracy</div>
          <div className="tb-stat"><b>{state === "idle" ? 0 : state === "run" ? keys.current.bad : result?.mistakes}</b>mistakes</div>
        </div>
        <div ref={box} className="ty-box" role="img" aria-label="Typing text. Start typing to begin.">
          {text.split("").map((ch, i) => { const t = typed[i]; const cls = i < typed.length ? (t === ch ? "ty-ok" : "ty-bad") : i === typed.length ? "ty-cur" : ""; return <span key={i} className={cls}>{ch}</span>; })}
        </div>
        <textarea ref={input} className="ty-input" aria-label="Type here" value={typed} onChange={onChange} disabled={state === "done"} autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder={state === "idle" ? "Click here and start typing. The timer starts with your first key." : ""} />
        <div className="tb-row"><button type="button" className="tb-btn" onClick={e => { e.stopPropagation(); fresh(); setTimeout(() => input.current?.focus(), 0); }}>{state === "done" ? "Try again" : "New text"}</button>{state === "run" && <button type="button" className="tb-btn is-ghost" onClick={e => { e.stopPropagation(); finish(typedRef.current); }}>Finish now</button>}</div>
        {result && (
          <div className="tb-item" role="status">
            <div className="tb-row"><h3 style={{ margin: 0 }}>{result.wpm} WPM · {level(result.wpm)}</h3>{isBest && <span className="tb-pill">New personal best</span>}</div>
            <p className="tb-muted">Accuracy {result.acc}%, {result.mistakes} mistake{result.mistakes === 1 ? "" : "s"}, {result.chars} characters in {result.secs} seconds. Raw speed (every key) was {result.raw} WPM. A word is counted as 5 characters.</p>
          </div>
        )}
      </div>

      <div className="tb-two" style={{ marginTop: 18 }}>
        <div className="tb-card tb-stack"><h3 style={{ margin: 0 }}>Your progress</h3>
          <div className="tb-stats"><div className="tb-stat"><b>{best}</b>best WPM</div><div className="tb-stat"><b>{avg}</b>average WPM</div><div className="tb-stat"><b>{accAvg}<small>%</small></b>average accuracy</div><div className="tb-stat"><b>{runs.length}</b>tests taken</div></div>
          <Trend runs={runs} />
        </div>
        <div className="tb-card tb-stack"><div className="tb-row"><h3 style={{ margin: 0 }}>History</h3>{runs.length > 0 && <button type="button" className="tb-btn is-danger is-sm" style={{ marginLeft: "auto" }} onClick={() => { if (confirm("Delete all your typing history?")) update({ runs: [] }); }}>Clear history</button>}</div>
          {runs.length === 0 ? <p className="tb-muted">Your finished tests will be listed here.</p> : (
            <div className="tb-scroll" style={{ maxHeight: 300, overflow: "auto" }}><table className="tb-table"><thead><tr><th>When</th><th>WPM</th><th>Accuracy</th><th>Mistakes</th><th>Test</th></tr></thead>
              <tbody>{[...runs].reverse().slice(0, 50).map(r => <tr key={r.id}><td>{new Date(r.at).toLocaleString([], { dateStyle: "short", timeStyle: "short" })}</td><td><b>{r.wpm}</b></td><td>{r.acc}%</td><td>{r.mistakes}</td><td>{r.mode.replace("-", " · ")}s</td></tr>)}</tbody></table></div>
          )}
        </div>
      </div>
    </ToolShell>
  );
}
