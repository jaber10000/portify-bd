"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { analyze, camel, fmtMin, sentenceCase, slugify, snake, stats, titleCase, type Issue } from "@/lib/toolbox/writing";
import ToolShell from "./tool-shell";

type Tab = "count" | "format" | "grammar";
const LIMITS = [{ l: "Tweet / X post", n: 280 }, { l: "LinkedIn headline", n: 220 }, { l: "SEO title", n: 60 }, { l: "Meta description", n: 160 }, { l: "SMS", n: 160 }, { l: "Resume summary", n: 600 }];
const OPS: { id: string; label: string; run: (t: string) => string }[] = [
  { id: "up", label: "UPPERCASE", run: t => t.toUpperCase() }, { id: "low", label: "lowercase", run: t => t.toLowerCase() },
  { id: "title", label: "Title Case", run: titleCase }, { id: "sent", label: "Sentence case", run: sentenceCase },
  { id: "space", label: "Fix spaces", run: t => t.replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/ +([,.;:!?])/g, "$1").trim() },
  { id: "blank", label: "Remove blank lines", run: t => t.split("\n").filter(l => l.trim()).join("\n") },
  { id: "dupes", label: "Remove duplicate lines", run: t => { const s = new Set<string>(); return t.split("\n").filter(l => { const k = l.trim().toLowerCase(); if (!k) return true; if (s.has(k)) return false; s.add(k); return true; }).join("\n"); } },
  { id: "sortaz", label: "Sort A to Z", run: t => t.split("\n").sort((a, b) => a.localeCompare(b)).join("\n") }, { id: "sortza", label: "Sort Z to A", run: t => t.split("\n").sort((a, b) => b.localeCompare(a)).join("\n") },
  { id: "rev", label: "Reverse lines", run: t => t.split("\n").reverse().join("\n") },
  { id: "num", label: "Number lines", run: t => t.split("\n").map((l, i) => `${i + 1}. ${l}`).join("\n") }, { id: "bullet", label: "Add bullets", run: t => t.split("\n").map(l => (l.trim() ? `• ${l.replace(/^[-*•]\s*/, "")}` : l)).join("\n") },
  { id: "join", label: "Join into one line", run: t => t.replace(/\s*\n\s*/g, " ").trim() },
  { id: "strip", label: "Remove HTML tags", run: t => t.replace(/<[^>]*>/g, "") }, { id: "punct", label: "Remove punctuation", run: t => t.replace(/[^\p{L}\p{N}\s]/gu, "") },
  { id: "quotes", label: "Curly quotes", run: t => t.replace(/(^|[\s(\[])"/g, "$1“").replace(/"/g, "”").replace(/(^|[\s(\[])'/g, "$1‘").replace(/'/g, "’") },
  { id: "slug", label: "slug-case", run: t => slugify(t) }, { id: "camel", label: "camelCase", run: camel }, { id: "snake", label: "snake_case", run: snake },
];

export default function WritingTool({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const key = `portify-tb:writing:${userId}`;
  const [text, setText] = useState(""), [tab, setTab] = useState<Tab>("count"), [undo, setUndo] = useState<string[]>([]), [limit, setLimit] = useState(LIMITS[0].n), [msg, setMsg] = useState("");
  const ready = useRef(false);
  useEffect(() => { try { setText(localStorage.getItem(key) || ""); } catch { /* ignore */ } ready.current = true; }, [key]);
  useEffect(() => { if (!ready.current) return; const t = window.setTimeout(() => { try { localStorage.setItem(key, text); } catch { /* full */ } }, 400); return () => window.clearTimeout(t); }, [text, key]);

  const s = useMemo(() => stats(text), [text]);
  const issues = useMemo<Issue[]>(() => (tab === "grammar" ? analyze(text) : []), [text, tab]);
  const flash = (t: string) => { setMsg(t); window.setTimeout(() => setMsg(""), 1800); };
  const apply = (next: string) => { if (next === text) return; setUndo(u => [...u.slice(-19), text]); setText(next); };
  const fixOne = (i: Issue) => { if (i.fix === undefined) return; apply(text.slice(0, i.start) + i.fix + text.slice(i.end)); };
  const fixAll = () => { const list = analyze(text).filter(i => i.fix !== undefined && i.end > i.start).sort((a, b) => b.start - a.start); let t = text, edge = Infinity; for (const i of list) { if (i.end > edge) continue; t = t.slice(0, i.start) + i.fix + t.slice(i.end); edge = i.start; } apply(t); flash("Applied the simple fixes"); };
  const jump = (i: Issue) => { const el = area.current; if (!el) return; el.focus(); el.setSelectionRange(i.start, Math.max(i.end, i.start)); };
  const area = useRef<HTMLTextAreaElement>(null);
  const copy = async () => { try { await navigator.clipboard.writeText(text); flash("Copied"); } catch { flash("Copy is not allowed here"); } };
  const fixable = issues.filter(i => i.fix !== undefined && i.end > i.start).length;
  const counts = { spell: issues.filter(i => i.type === "spell").length, grammar: issues.filter(i => i.type === "grammar").length, style: issues.filter(i => i.type === "style").length };

  return (
    <ToolShell tool="writing" isAdmin={isAdmin}>
      <div className="tb-two">
        <div className="tb-card">
          <h2>Your text</h2>
          <textarea ref={area} value={text} onChange={e => setText(e.target.value)} style={{ minHeight: 340 }} placeholder="Type or paste your writing here. It is saved on this device only." aria-label="Text to check" spellCheck />
          <div className="tb-row" style={{ marginTop: 12 }}>
            <button type="button" className="tb-btn is-ghost is-sm" disabled={!undo.length} onClick={() => { const p = undo[undo.length - 1]; setUndo(u => u.slice(0, -1)); setText(p); }}>Undo change</button>
            <button type="button" className="tb-btn is-ghost is-sm" disabled={!text} onClick={copy}>Copy</button>
            <button type="button" className="tb-btn is-ghost is-sm" disabled={!text} onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = "text.txt"; a.click(); }}>Download .txt</button>
            <button type="button" className="tb-btn is-danger is-sm" disabled={!text} onClick={() => { setUndo(u => [...u.slice(-19), text]); setText(""); }}>Clear</button>
            <span className="tb-ok" role="status">{msg}</span>
          </div>
        </div>
        <div className="tb-card">
          <div className="tb-tabs" role="tablist" style={{ marginBottom: 16 }}>{([["count", "Counter"], ["format", "Formatter"], ["grammar", "Grammar check"]] as const).map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={`tb-tab ${tab === id ? "is-on" : ""}`} onClick={() => setTab(id)}>{l}</button>)}</div>
          {tab === "count" && <div className="tb-stack">
            <div className="tb-stats">
              {([["Words", s.words], ["Characters", s.chars], ["No spaces", s.charsNoSpace], ["Sentences", s.sentences], ["Paragraphs", s.paragraphs], ["Lines", s.lines], ["Unique words", s.unique], ["Avg word length", s.avgWord]] as const).map(([l, v]) => <div className="tb-stat" key={l}><b>{v.toLocaleString()}</b><span>{l}</span></div>)}
              <div className="tb-stat"><b>{fmtMin(s.readMin)}</b><span>Reading time</span></div><div className="tb-stat"><b>{fmtMin(s.speakMin)}</b><span>Speaking time</span></div>
            </div>
            <div className="tb-stack">
              <label className="tb-field"><span>Check a limit</span><select value={limit} onChange={e => setLimit(+e.target.value)}>{LIMITS.map(l => <option key={l.l} value={l.n}>{l.l} ({l.n})</option>)}</select></label>
              <div className="tb-progress"><i style={{ width: `${Math.min(100, (s.chars / limit) * 100)}%`, background: s.chars > limit ? "#ef4444" : undefined }} /></div>
              <p className={s.chars > limit ? "tb-err" : "tb-muted"}>{s.chars > limit ? `${s.chars - limit} characters over the limit` : `${limit - s.chars} characters left`}</p>
            </div>
            {s.top.length > 0 && <div><p className="tb-label" style={{ marginBottom: 8 }}>Most used words</p><div className="tb-tags">{s.top.map(([w, n]) => <span className="tb-tag" key={w}>{w} · {n}</span>)}</div></div>}
            {s.longest > 0 && <p className="tb-muted">Longest sentence: {s.longest} words.</p>}
          </div>}
          {tab === "format" && <div className="tb-stack"><p className="tb-muted">Each button changes the text on the left. Use “Undo change” if you do not like the result.</p><div className="tb-ops">{OPS.map(o => <button key={o.id} type="button" className="tb-btn is-ghost is-sm" disabled={!text} onClick={() => apply(o.run(text))}>{o.label}</button>)}</div></div>}
          {tab === "grammar" && <div className="tb-stack">
            {!text.trim() ? <p className="tb-muted">Write or paste some text to check it.</p> : <>
              <div className="tb-row"><span className="tb-pill">{counts.spell} spelling</span><span className="tb-pill">{counts.grammar} grammar</span><span className="tb-pill">{counts.style} style</span><button type="button" className="tb-btn is-sm" style={{ marginLeft: "auto" }} disabled={!fixable} onClick={fixAll}>Fix {fixable} simple issues</button></div>
              {issues.length === 0 ? <p className="tb-ok">No common mistakes found. Read it aloud once more to be sure.</p> :
                <div className="tb-issues">{issues.map((i, n) => <div key={`${i.start}-${n}`} className={`tb-issue is-${i.type}`}><b>{i.title}</b>{i.end > i.start && <><code>{text.slice(i.start, Math.min(i.end, i.start + 60))}</code>{" "}</>}{i.message}
                  <div className="tb-row" style={{ marginTop: 8 }}>{i.end > i.start && <button type="button" className="tb-btn is-ghost is-sm" onClick={() => jump(i)}>Show</button>}{i.fix !== undefined && i.end > i.start && <button type="button" className="tb-btn is-sm" onClick={() => fixOne(i)}>Apply fix</button>}</div></div>)}</div>}
              <p className="tb-muted">This is a rule-based checker. It finds common spelling slips, repeated words, capitals, spacing and style habits, but it does not understand meaning. Always read your final text yourself.</p></>}
          </div>}
        </div>
      </div>
    </ToolShell>
  );
}
