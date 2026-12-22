"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cleanVault, vaultSummary } from "@/lib/toolbox/clean";
import { delFile, getFile, putFile, readStoreZip } from "@/lib/toolbox/blob-store";
import { fmtSize } from "@/lib/toolbox/pdf-libs";
import { zipStore } from "@/lib/toolbox/zip";
import { type VaultCategory, type VaultData, type VaultItem, VAULT_CATEGORIES } from "@/lib/toolbox/types";
import { useToolState } from "./use-tool-state";
import ToolShell from "./tool-shell";

const EMPTY: VaultData = { items: [] };
const CAT: Record<VaultCategory, { label: string; icon: string; hint: string }> = {
  document: { label: "Documents", icon: "▤", hint: "Contracts, letters, statements" }, certificate: { label: "Certificates", icon: "✦", hint: "Degrees, courses, awards" },
  id: { label: "IDs", icon: "▣", hint: "NID, passport, student ID" }, link: { label: "Links", icon: "↗", hint: "Accounts, drives, portals" }, record: { label: "Records", icon: "▥", hint: "Medical, bank, other" },
};
const MAX_FILE = 25 * 1024 * 1024;
const rid = () => Math.random().toString(36).slice(2, 12);
const dayStr = (t: number | null) => (t ? new Date(t).toISOString().slice(0, 10) : "");
const daysLeft = (t: number) => Math.ceil((t - Date.now()) / 86400_000);
function save(blob: Blob, name: string) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

async function sha(pin: string, salt: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations: 150_000, hash: "SHA-256" }, key, 256);
  return Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, "0")).join("");
}

type Draft = Omit<VaultItem, "id" | "createdAt" | "updatedAt"> & { id?: string; file?: File | null; removeFile?: boolean };
const blank = (c: VaultCategory): Draft => ({ category: c, title: "", details: "", url: "", tags: [], expires: null, fileName: "", fileSize: 0, fileType: "", pinned: false });

export default function VaultTool({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  // Details never leave this device (cloudSync off). Only counts are sent so administrators can see usage.
  const { data, update, ready } = useToolState<VaultData>("vault", userId, EMPTY, cleanVault, false);
  const [cat, setCat] = useState<VaultCategory | "all">("all");
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState<boolean | null>(null);
  const [pinSet, setPinSet] = useState(false);
  const [pin, setPin] = useState("");
  const [pinErr, setPinErr] = useState("");
  const [pinDialog, setPinDialog] = useState<"set" | "remove" | null>(null);
  const restore = useRef<HTMLInputElement>(null);
  const pinKey = `portify-tb:vault-pin:${userId}`;

  useEffect(() => { try { const has = !!localStorage.getItem(pinKey); setPinSet(has); setLocked(has && sessionStorage.getItem(`${pinKey}:ok`) !== "1"); } catch { setLocked(false); } }, [pinKey]);

  // Send counts only.
  const summary = useMemo(() => vaultSummary(data.items), [data.items]);
  useEffect(() => {
    if (!ready) return; const t = window.setTimeout(() => { fetch("/api/user/toolbox?tool=vault", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: summary, updatedAt: Date.now() }) }).catch(() => {}); }, 1500);
    return () => window.clearTimeout(t);
  }, [summary, ready]);

  async function unlock(e: React.FormEvent) {
    e.preventDefault(); setPinErr("");
    try { const { h, s } = JSON.parse(localStorage.getItem(pinKey) || "{}"); if ((await sha(pin, s)) === h) { sessionStorage.setItem(`${pinKey}:ok`, "1"); setLocked(false); setPin(""); } else setPinErr("That PIN is not right."); } catch { setPinErr("Could not check the PIN."); }
  }
  async function setPinNow(e: React.FormEvent) {
    e.preventDefault(); setPinErr("");
    if (pinDialog === "remove") { try { const { h, s } = JSON.parse(localStorage.getItem(pinKey) || "{}"); if ((await sha(pin, s)) !== h) { setPinErr("That PIN is not right."); return; } localStorage.removeItem(pinKey); setPinSet(false); setPinDialog(null); setPin(""); setMsg("PIN lock removed."); } catch { setPinErr("Could not remove the PIN."); } return; }
    if (!/^\d{4,8}$/.test(pin)) { setPinErr("Use 4 to 8 digits."); return; }
    const salt = rid() + rid(); localStorage.setItem(pinKey, JSON.stringify({ s: salt, h: await sha(pin, salt) })); sessionStorage.setItem(`${pinKey}:ok`, "1"); setPinSet(true); setPinDialog(null); setPin(""); setMsg("PIN lock is on. You will be asked for it each time you open the vault.");
  }

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return data.items.filter(i => (cat === "all" || i.category === cat) && (!s || [i.title, i.details, i.url, i.fileName, ...i.tags].join(" ").toLowerCase().includes(s))).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  }, [data.items, cat, q]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!draft) return; setError("");
    if (!draft.title.trim()) { setError("Give this item a title."); return; }
    if (draft.url && !/^https?:\/\//i.test(draft.url)) { setError("Links must start with http:// or https://"); return; }
    if (draft.file && draft.file.size > MAX_FILE) { setError(`That file is ${fmtSize(draft.file.size)}. The limit is ${fmtSize(MAX_FILE)}.`); return; }
    setBusy(true);
    try {
      const id = draft.id || rid(), now = Date.now(), old = data.items.find(i => i.id === id);
      let { fileName, fileSize, fileType } = draft;
      if (draft.file) { await putFile(userId, id, draft.file); fileName = draft.file.name; fileSize = draft.file.size; fileType = draft.file.type; }
      else if (draft.removeFile) { await delFile(userId, id).catch(() => {}); fileName = ""; fileSize = 0; fileType = ""; }
      const item: VaultItem = { id, category: draft.category, title: draft.title.trim(), details: draft.details, url: draft.url.trim(), tags: draft.tags, expires: draft.expires, fileName, fileSize, fileType, pinned: draft.pinned, createdAt: old?.createdAt ?? now, updatedAt: now };
      update(d => ({ items: old ? d.items.map(i => (i.id === id ? item : i)) : [item, ...d.items] })); setDraft(null);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save this item."); } finally { setBusy(false); }
  }
  async function remove(i: VaultItem) { if (!confirm(`Delete “${i.title}”${i.fileName ? " and its file" : ""}? This cannot be undone.`)) return; await delFile(userId, i.id).catch(() => {}); update(d => ({ items: d.items.filter(x => x.id !== i.id) })); }
  async function openFile(i: VaultItem, download: boolean) {
    try { const b = await getFile(userId, i.id); if (!b) { setError(`The file for “${i.title}” is not on this device. Vault files stay on the device where you added them. Edit the item to attach it again.`); return; }
      if (download) save(b, i.fileName); else { const u = URL.createObjectURL(b); window.open(u, "_blank", "noopener"); setTimeout(() => URL.revokeObjectURL(u), 60_000); } } catch (e) { setError(e instanceof Error ? e.message : "Could not open the file."); }
  }
  const backup = useCallback(async () => {
    setBusy(true); setError("");
    try {
      const files: { name: string; data: Uint8Array }[] = [{ name: "vault.json", data: new TextEncoder().encode(JSON.stringify(data)) }]; let missing = 0;
      for (const i of data.items) if (i.fileName) { const b = await getFile(userId, i.id); if (b) files.push({ name: `files/${i.id}`, data: new Uint8Array(await b.arrayBuffer()) }); else missing++; }
      save(zipStore(files), `vault-backup-${new Date().toISOString().slice(0, 10)}.zip`); setMsg(`Backup saved. Keep it somewhere safe: it is not encrypted.${missing ? ` ${missing} file(s) were not on this device and are not included.` : ""}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Backup failed."); } finally { setBusy(false); }
  }, [data, userId]);
  async function importBackup(f: File | undefined) {
    if (!f) return; setBusy(true); setError("");
    try {
      const entries = await readStoreZip(await f.arrayBuffer()), meta = entries.find(e => e.name === "vault.json"); if (!meta) throw new Error("This ZIP is not a vault backup.");
      const incoming = cleanVault(JSON.parse(new TextDecoder().decode(meta.data))).items; const have = new Set(data.items.map(i => i.id)); const add = incoming.filter(i => !have.has(i.id));
      for (const i of add) { const e = entries.find(x => x.name === `files/${i.id}`); if (e) await putFile(userId, i.id, new Blob([e.data as BlobPart], { type: i.fileType })); }
      update(d => ({ items: [...add, ...d.items] })); setMsg(`Restored ${add.length} item${add.length === 1 ? "" : "s"}${incoming.length - add.length ? ` (${incoming.length - add.length} already here)` : ""}.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not restore the backup."); } finally { setBusy(false); }
  }

  if (locked === null) return <ToolShell tool="vault" isAdmin={isAdmin}><div className="tb-card"><p className="tb-muted">Opening…</p></div></ToolShell>;
  if (locked) return (
    <ToolShell tool="vault" isAdmin={isAdmin}>
      <form className="tb-card tb-stack" onSubmit={unlock} style={{ maxWidth: 420 }}>
        <h2 style={{ margin: 0 }}>Vault is locked</h2><p className="tb-muted">Enter your PIN to open your vault.</p>
        <input type="password" inputMode="numeric" autoFocus aria-label="PIN" value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))} />
        {pinErr && <p className="tb-err" role="alert">{pinErr}</p>}
        <div><button type="submit" className="tb-btn">Unlock</button></div>
        <p className="tb-muted" style={{ fontSize: 12 }}>Forgot it? Clearing this site&apos;s data in your browser removes the lock, but also removes the vault items on this device.</p>
      </form>
    </ToolShell>
  );

  return (
    <ToolShell tool="vault" isAdmin={isAdmin}>
      <div className="tb-note">Your details and files are stored only in this browser on this device. Administrators see counts, never titles, notes, links or files. Make a backup now and then, because clearing browser data deletes the vault.</div>
      <div className="tb-stats" style={{ marginBottom: 16 }}>
        <div className="tb-stat"><b>{summary.total}</b>items</div><div className="tb-stat"><b>{summary.files}</b>files attached</div>
        <div className="tb-stat"><b style={summary.expiring ? { color: "#d97706" } : undefined}>{summary.expiring}</b>expiring in 30 days</div><div className="tb-stat"><b>{pinSet ? "On" : "Off"}</b>PIN lock</div>
      </div>
      <div className="tb-card tb-stack">
        <div className="tb-row">
          <div className="tb-tabs" role="tablist" aria-label="Categories"><button type="button" role="tab" aria-selected={cat === "all"} className={`tb-tab ${cat === "all" ? "is-on" : ""}`} onClick={() => setCat("all")}>All ({summary.total})</button>{VAULT_CATEGORIES.map(c => <button key={c} type="button" role="tab" aria-selected={cat === c} className={`tb-tab ${cat === c ? "is-on" : ""}`} onClick={() => setCat(c)}>{CAT[c].label} ({summary.counts[c]})</button>)}</div>
          <button type="button" className="tb-btn" style={{ marginLeft: "auto" }} onClick={() => { setError(""); setDraft(blank(cat === "all" ? "document" : cat)); }}>Add item</button>
        </div>
        <input type="search" aria-label="Search the vault" placeholder="Search title, notes, tags or file name" value={q} onChange={e => setQ(e.target.value)} />
        {error && !draft && <p className="tb-err" role="alert">{error}</p>}{msg && <p className="tb-ok" role="status">{msg}</p>}
        {list.length === 0 ? <div className="tb-empty"><h3>{data.items.length ? "Nothing matches" : "Your vault is empty"}</h3><p className="tb-muted">{data.items.length ? "Try another word or category." : "Add your first certificate, ID, document or important link."}</p></div> : (
          <div className="tb-list">{list.map(i => { const dl = i.expires ? daysLeft(i.expires) : null; return (
            <div className="tb-item" key={i.id}>
              <div className="tb-item-top"><span className="tb-pill">{CAT[i.category].icon} {CAT[i.category].label.replace(/s$/, "")}</span><h3>{i.pinned && "★ "}{i.title}</h3>
                {dl !== null && <span className={`tb-due ${dl < 0 ? "is-late" : ""}`} style={{ marginLeft: "auto" }}>{dl < 0 ? `Expired ${-dl} d ago` : dl === 0 ? "Expires today" : `Expires in ${dl} d`}</span>}</div>
              {i.details && <p className="tb-text" style={{ maxHeight: 90 }}>{i.details}</p>}
              {i.url && <a href={i.url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--color-brand-600)", wordBreak: "break-all", fontSize: 14 }}>{i.url}</a>}
              {i.tags.length > 0 && <div className="tb-tags">{i.tags.map(t => <span className="tb-tag" key={t}>#{t}</span>)}</div>}
              <div className="tb-row">
                {i.fileName && <><span className="tb-muted" style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>📎 {i.fileName} · {fmtSize(i.fileSize)}</span><button type="button" className="tb-btn is-ghost is-sm" onClick={() => openFile(i, false)}>Open</button><button type="button" className="tb-btn is-ghost is-sm" onClick={() => openFile(i, true)}>Download</button></>}
                <div className="tb-acts"><button type="button" className="tb-btn is-ghost is-sm" onClick={() => update(d => ({ items: d.items.map(x => (x.id === i.id ? { ...x, pinned: !x.pinned, updatedAt: Date.now() } : x)) }))}>{i.pinned ? "Unpin" : "Pin"}</button><button type="button" className="tb-btn is-ghost is-sm" onClick={() => { setError(""); setDraft({ ...i, file: null }); }}>Edit</button><button type="button" className="tb-btn is-danger is-sm" onClick={() => remove(i)}>Delete</button></div>
              </div>
            </div>); })}</div>
        )}
      </div>
      <div className="tb-card tb-stack" style={{ marginTop: 18 }}>
        <h3 style={{ margin: 0 }}>Protect and back up</h3>
        <div className="tb-row">
          {pinSet ? <><button type="button" className="tb-btn is-ghost" onClick={() => { setPin(""); setPinErr(""); setPinDialog("remove"); }}>Remove PIN</button><button type="button" className="tb-btn is-ghost" onClick={() => { sessionStorage.removeItem(`${pinKey}:ok`); setLocked(true); }}>Lock now</button></> : <button type="button" className="tb-btn is-ghost" onClick={() => { setPin(""); setPinErr(""); setPinDialog("set"); }}>Set a PIN lock</button>}
          <button type="button" className="tb-btn is-ghost" disabled={busy || !data.items.length} onClick={backup}>Download backup (ZIP)</button>
          <button type="button" className="tb-btn is-ghost" disabled={busy} onClick={() => restore.current?.click()}>Restore from backup</button>
          <input ref={restore} type="file" hidden accept=".zip" onChange={e => { importBackup(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        <p className="tb-muted" style={{ fontSize: 12.5 }}>The PIN keeps other people from opening the vault on this device. It does not encrypt the data, so do not rely on it if someone has full access to your computer. Backups are not encrypted either.</p>
      </div>

      {draft && (
        <div className="tb-modal-bg" role="dialog" aria-modal="true" aria-label={draft.id ? "Edit item" : "New item"} onMouseDown={e => { if (e.target === e.currentTarget) setDraft(null); }}>
          <form className="tb-modal tb-stack" onSubmit={submit}>
            <h2>{draft.id ? "Edit item" : "New vault item"}</h2>
            <div className="tb-row">
              <label className="tb-field"><span>Category</span><select value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value as VaultCategory })}>{VAULT_CATEGORIES.map(c => <option key={c} value={c}>{CAT[c].label.replace(/s$/, "")} · {CAT[c].hint}</option>)}</select></label>
              <label className="tb-field"><span>Expiry date (optional)</span><input type="date" value={dayStr(draft.expires)} onChange={e => setDraft({ ...draft, expires: e.target.value ? new Date(e.target.value + "T12:00:00").getTime() : null })} /></label>
            </div>
            <label className="tb-field"><span>Title</span><input value={draft.title} maxLength={160} autoFocus onChange={e => setDraft({ ...draft, title: e.target.value })} /></label>
            <label className="tb-field"><span>Notes and details (ID numbers, reference numbers, where the paper is kept)</span><textarea rows={4} value={draft.details} onChange={e => setDraft({ ...draft, details: e.target.value })} /></label>
            <label className="tb-field"><span>Link (optional)</span><input type="url" inputMode="url" placeholder="https://" value={draft.url} onChange={e => setDraft({ ...draft, url: e.target.value })} /></label>
            <label className="tb-field"><span>Tags, separated by commas</span><input value={draft.tags.join(", ")} onChange={e => setDraft({ ...draft, tags: e.target.value.split(",").map(t => t.trim().replace(/^#/, "")).filter(Boolean).slice(0, 10) })} /></label>
            <label className="tb-field"><span>Attach a file (PDF, image or document, up to {fmtSize(MAX_FILE)})</span><input type="file" onChange={e => setDraft({ ...draft, file: e.target.files?.[0] ?? null, removeFile: false })} /></label>
            {draft.fileName && !draft.file && !draft.removeFile && <div className="tb-row"><span className="tb-muted">Current file: {draft.fileName}</span><button type="button" className="tb-btn is-danger is-sm" onClick={() => setDraft({ ...draft, removeFile: true })}>Remove file</button></div>}
            {draft.removeFile && <p className="tb-muted">The file will be removed when you save.</p>}
            <label className="tb-row"><input type="checkbox" checked={draft.pinned} onChange={e => setDraft({ ...draft, pinned: e.target.checked })} /> Pin to the top</label>
            {error && <p className="tb-err" role="alert">{error}</p>}
            <div className="tb-row"><button type="submit" className="tb-btn" disabled={busy}>{busy ? "Saving…" : "Save item"}</button><button type="button" className="tb-btn is-ghost" onClick={() => setDraft(null)}>Cancel</button></div>
          </form>
        </div>
      )}
      {pinDialog && (
        <div className="tb-modal-bg" role="dialog" aria-modal="true" aria-label="PIN lock" onMouseDown={e => { if (e.target === e.currentTarget) setPinDialog(null); }}>
          <form className="tb-modal tb-stack" style={{ width: "min(380px,100%)" }} onSubmit={setPinNow}>
            <h2>{pinDialog === "set" ? "Set a PIN" : "Remove the PIN"}</h2>
            <label className="tb-field"><span>{pinDialog === "set" ? "Choose 4 to 8 digits" : "Enter your current PIN"}</span><input type="password" inputMode="numeric" autoFocus value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))} /></label>
            {pinErr && <p className="tb-err" role="alert">{pinErr}</p>}
            <div className="tb-row"><button type="submit" className="tb-btn">{pinDialog === "set" ? "Turn on PIN lock" : "Remove PIN"}</button><button type="button" className="tb-btn is-ghost" onClick={() => setPinDialog(null)}>Cancel</button></div>
          </form>
        </div>
      )}
    </ToolShell>
  );
}
