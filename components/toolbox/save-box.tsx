"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { cleanSave } from "@/lib/toolbox/clean";
import type { SaveItem, SaveKind } from "@/lib/toolbox/types";
import { useToolState } from "./use-tool-state";
import ToolShell from "./tool-shell";

const KIND_LABEL: Record<SaveKind, string> = { text: "Text", link: "Link", code: "Code", temp: "Temporary" };
const EXPIRY: { l: string; ms: number }[] = [{ l: "1 hour", ms: 3_600_000 }, { l: "24 hours", ms: 86_400_000 }, { l: "7 days", ms: 604_800_000 }, { l: "30 days", ms: 2_592_000_000 }];
const LANGS = ["", "javascript", "typescript", "python", "html", "css", "sql", "bash", "json", "java", "c++", "php", "other"];
const newId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const isUrl = (s: string) => /^(https?:\/\/|www\.)\S+$/i.test(s.trim());
const safeHref = (s: string) => { const t = s.trim(); const u = /^https?:\/\//i.test(t) ? t : /^www\./i.test(t) ? `https://${t}` : ""; try { return u ? new URL(u).toString() : ""; } catch { return ""; } };
const looksLikeCode = (s: string) => /\n/.test(s) && (/[{};]\s*(\n|$)/.test(s) || /^\s{2,}\S/m.test(s) || /\b(function|const|let|def|import|SELECT|class)\b/.test(s)) || /=>|<\/?[a-z][^>]*>/.test(s) && s.length > 12;
const left = (t: number) => { const d = t - Date.now(); if (d <= 0) return "Expired"; const m = Math.round(d / 60000); return m < 60 ? `${m} min left` : m < 1440 ? `${Math.round(m / 60)} h left` : `${Math.round(m / 1440)} d left`; };
type Draft = { id?: string; kind: SaveKind; title: string; body: string; lang: string; tags: string; pinned: boolean; private: boolean; expiry: number };
const blank = (kind: SaveKind = "text"): Draft => ({ kind, title: "", body: "", lang: "", tags: "", pinned: false, private: false, expiry: EXPIRY[1].ms });

export default function SaveBox({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const { data, update, ready, sync } = useToolState("savebox", userId, { items: [] as SaveItem[] }, cleanSave);
  const [q, setQ] = useState(""), [kind, setKind] = useState<SaveKind | "all">("all"), [tag, setTag] = useState(""), [quick, setQuick] = useState(""), [temp, setTemp] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null), [flash, setFlash] = useState(""), [now, setNow] = useState(() => Date.now());
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 60_000); return () => window.clearInterval(t); }, []);
  // Expired temporary items are removed once the box has loaded.
  useEffect(() => { if (ready && data.items.some(i => i.expiresAt && i.expiresAt < now)) update(d => ({ items: d.items.filter(i => !(i.expiresAt && i.expiresAt < Date.now())) })); }, [ready, now]); // eslint-disable-line react-hooks/exhaustive-deps
  const say = (t: string) => { setFlash(t); window.setTimeout(() => setFlash(""), 1800); };

  const tags = useMemo(() => [...new Set(data.items.flatMap(i => i.tags))].sort(), [data.items]);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return data.items.filter(i => (kind === "all" || i.kind === kind) && (!tag || i.tags.includes(tag)) && (!s || `${i.title} ${i.body} ${i.tags.join(" ")}`.toLowerCase().includes(s)))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  }, [data.items, q, kind, tag]);

  function quickSave() {
    const body = quick.trim(); if (!body) return;
    const k: SaveKind = temp ? "temp" : isUrl(body) ? "link" : looksLikeCode(body) ? "code" : "text";
    const t = Date.now();
    update(d => ({ items: [{ id: newId(), kind: k, title: body.split("\n")[0].slice(0, 60), body, lang: "", tags: [], pinned: false, private: false, createdAt: t, updatedAt: t, expiresAt: temp ? t + EXPIRY[1].ms : null }, ...d.items] }));
    setQuick(""); say(`Saved as ${KIND_LABEL[k].toLowerCase()}`);
  }
  function commit() {
    if (!draft || !draft.body.trim()) return; const t = Date.now();
    const item: SaveItem = { id: draft.id || newId(), kind: draft.kind, title: draft.title.trim() || draft.body.trim().split("\n")[0].slice(0, 60), body: draft.body, lang: draft.kind === "code" ? draft.lang : "", tags: draft.tags.split(",").map(x => x.trim().toLowerCase()).filter(Boolean).slice(0, 12), pinned: draft.pinned, private: draft.private, createdAt: 0, updatedAt: t, expiresAt: draft.kind === "temp" ? t + draft.expiry : null };
    update(d => { const old = d.items.find(i => i.id === item.id); if (old) return { items: d.items.map(i => (i.id === item.id ? { ...item, createdAt: old.createdAt, expiresAt: draft.kind === "temp" && old.expiresAt && old.kind === "temp" && draft.expiry === -1 ? old.expiresAt : item.expiresAt } : i)) }; return { items: [{ ...item, createdAt: t }, ...d.items] }; });
    setDraft(null); say("Saved");
  }
  const edit = (i: SaveItem) => setDraft({ id: i.id, kind: i.kind, title: i.title, body: i.body, lang: i.lang, tags: i.tags.join(", "), pinned: i.pinned, private: i.private, expiry: i.expiresAt ? -1 : EXPIRY[1].ms });
  const patch = (id: string, p: Partial<SaveItem>) => update(d => ({ items: d.items.map(i => (i.id === id ? { ...i, ...p, updatedAt: Date.now() } : i)) }));
  const remove = (id: string) => { if (window.confirm("Delete this item? This cannot be undone.")) update(d => ({ items: d.items.filter(i => i.id !== id) })); };
  async function copy(i: SaveItem) { try { await navigator.clipboard.writeText(i.body); say("Copied"); } catch { say("Copy is not allowed here"); } }
  function exportAll() { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })); a.download = "quick-save-box.json"; a.click(); }
  async function importAll(f: File) { try { const incoming = cleanSave(JSON.parse(await f.text())).items; const have = new Set(data.items.map(i => i.id)); update(d => ({ items: [...incoming.filter(i => !have.has(i.id)), ...d.items] })); say(`Imported ${incoming.filter(i => !have.has(i.id)).length} items`); } catch { say("That file could not be read"); } }

  return (
    <ToolShell tool="savebox" isAdmin={isAdmin} sync={sync}>
      <div className="tb-card" style={{ marginBottom: 18 }}>
        <label className="tb-field"><span>Save something quickly</span>
          <textarea value={quick} onChange={e => setQuick(e.target.value)} onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") quickSave(); }} placeholder="Paste a link, a code snippet or a note. Press Ctrl+Enter to save." style={{ minHeight: 72 }} />
        </label>
        <div className="tb-row" style={{ marginTop: 10 }}>
          <button type="button" className="tb-btn" disabled={!quick.trim()} onClick={quickSave}>Save</button>
          <label className="tb-row" style={{ fontSize: 13 }}><input type="checkbox" checked={temp} onChange={e => setTemp(e.target.checked)} /> Temporary (deletes itself after 24 hours)</label>
          <button type="button" className="tb-btn is-ghost" style={{ marginLeft: "auto" }} onClick={() => setDraft(blank())}>New with details</button>
          <span className="tb-ok" role="status">{flash}</span>
        </div>
      </div>

      <div className="tb-row" style={{ marginBottom: 14 }}>
        <input type="search" aria-label="Search saved items" placeholder="Search your box" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 320 }} />
        <div className="tb-tabs" role="tablist">{(["all", "text", "link", "code", "temp"] as const).map(k => <button key={k} type="button" role="tab" aria-selected={kind === k} className={`tb-tab ${kind === k ? "is-on" : ""}`} onClick={() => setKind(k)}>{k === "all" ? "All" : KIND_LABEL[k]}</button>)}</div>
        {tags.length > 0 && <select aria-label="Filter by tag" value={tag} onChange={e => setTag(e.target.value)} style={{ maxWidth: 160 }}><option value="">All tags</option>{tags.map(t => <option key={t} value={t}>#{t}</option>)}</select>}
        <span className="tb-row" style={{ marginLeft: "auto" }}><button type="button" className="tb-btn is-ghost is-sm" disabled={!data.items.length} onClick={exportAll}>Export</button><button type="button" className="tb-btn is-ghost is-sm" onClick={() => file.current?.click()}>Import</button><input ref={file} type="file" hidden accept="application/json,.json" onChange={e => { const f = e.target.files?.[0]; if (f) importAll(f); e.target.value = ""; }} /></span>
      </div>

      {!ready ? <p className="tb-muted">Loading…</p> : shown.length === 0 ? (
        <div className="tb-card tb-empty"><h2>{data.items.length ? "Nothing matches" : "Your box is empty"}</h2><p>{data.items.length ? "Try a different search or filter." : "Paste a link, snippet or note above. Mark an item as private and administrators will only see that it exists."}</p></div>
      ) : (
        <div className="tb-list">
          {shown.map(i => {
            const href = i.kind === "link" ? safeHref(i.body) : "";
            return (
              <div className={`tb-item ${i.pinned ? "is-pinned" : ""}`} key={i.id}>
                <div className="tb-item-top">
                  <span className="tb-pill">{KIND_LABEL[i.kind]}</span><h3 title={i.title}>{i.pinned && "📌 "}{i.title}</h3>
                  {i.private && <span className="tb-pill">Private</span>}{i.expiresAt && <span className={`tb-due ${i.expiresAt - now < 3_600_000 ? "is-late" : ""}`}>{left(i.expiresAt)}</span>}
                </div>
                {i.kind === "code" ? <pre className="tb-code" tabIndex={0}>{i.body}</pre> : href ? <p className="tb-text"><a href={href} target="_blank" rel="noopener noreferrer">{i.body}</a></p> : <p className="tb-text">{i.body}</p>}
                {i.tags.length > 0 && <div className="tb-tags">{i.tags.map(t => <button type="button" key={t} className="tb-tag" onClick={() => setTag(t)}>#{t}</button>)}</div>}
                <div className="tb-acts" style={{ marginLeft: 0 }}>
                  <button type="button" className="tb-btn is-sm" onClick={() => copy(i)}>Copy</button>
                  {href && <a className="tb-btn is-ghost is-sm" href={href} target="_blank" rel="noopener noreferrer">Open</a>}
                  <button type="button" className="tb-btn is-ghost is-sm" onClick={() => patch(i.id, { pinned: !i.pinned })}>{i.pinned ? "Unpin" : "Pin"}</button>
                  <button type="button" className="tb-btn is-ghost is-sm" onClick={() => edit(i)}>Edit</button>
                  <button type="button" className="tb-btn is-danger is-sm" onClick={() => remove(i.id)}>Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {draft && (
        <div className="tb-modal-bg" role="dialog" aria-modal="true" aria-label={draft.id ? "Edit item" : "New item"} onMouseDown={e => { if (e.target === e.currentTarget) setDraft(null); }}>
          <div className="tb-modal tb-stack">
            <h2>{draft.id ? "Edit item" : "New item"}</h2>
            <div className="tb-tabs">{(["text", "link", "code", "temp"] as const).map(k => <button key={k} type="button" className={`tb-tab ${draft.kind === k ? "is-on" : ""}`} onClick={() => setDraft({ ...draft, kind: k })}>{KIND_LABEL[k]}</button>)}</div>
            <label className="tb-field"><span>Title (optional)</span><input type="text" value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></label>
            <label className="tb-field"><span>{draft.kind === "link" ? "Link" : draft.kind === "code" ? "Code" : "Content"}</span><textarea autoFocus value={draft.body} onChange={e => setDraft({ ...draft, body: e.target.value })} style={{ minHeight: 140, fontFamily: draft.kind === "code" ? "ui-monospace,Menlo,monospace" : undefined }} /></label>
            <div className="tb-row">
              {draft.kind === "code" && <label className="tb-field"><span>Language</span><select value={draft.lang} onChange={e => setDraft({ ...draft, lang: e.target.value })}>{LANGS.map(l => <option key={l} value={l}>{l || "Not set"}</option>)}</select></label>}
              {draft.kind === "temp" && <label className="tb-field"><span>Delete after</span><select value={draft.expiry} onChange={e => setDraft({ ...draft, expiry: +e.target.value })}>{draft.id && <option value={-1}>Keep current time</option>}{EXPIRY.map(x => <option key={x.ms} value={x.ms}>{x.l}</option>)}</select></label>}
              <label className="tb-field"><span>Tags (comma separated)</span><input type="text" value={draft.tags} onChange={e => setDraft({ ...draft, tags: e.target.value })} placeholder="work, interview" /></label>
            </div>
            <label className="tb-row" style={{ fontSize: 13 }}><input type="checkbox" checked={draft.pinned} onChange={e => setDraft({ ...draft, pinned: e.target.checked })} /> Pin to the top</label>
            <label className="tb-row" style={{ fontSize: 13 }}><input type="checkbox" checked={draft.private} onChange={e => setDraft({ ...draft, private: e.target.checked })} /> Private. Administrators cannot read this item.</label>
            <div className="tb-row" style={{ justifyContent: "flex-end" }}><button type="button" className="tb-btn is-ghost" onClick={() => setDraft(null)}>Cancel</button><button type="button" className="tb-btn" disabled={!draft.body.trim()} onClick={commit}>Save item</button></div>
          </div>
        </div>
      )}
    </ToolShell>
  );
}
