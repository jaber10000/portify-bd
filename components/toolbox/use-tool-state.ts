"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ToolId } from "@/lib/toolbox/config";

export type SyncState = "loading" | "saved" | "saving" | "device";

/** Keeps a tool's data on this device and, when signed in with the table installed, in the cloud too.
 *  The newest copy wins. Cloud failures never lose data: it stays on the device and shows "This device". */
export function useToolState<T>(tool: ToolId, userId: string, empty: T, clean: (v: unknown) => T, cloudSync = true) {
  const key = `portify-tb:${tool}:${userId}`;
  const [data, setData] = useState<T>(empty);
  const [ready, setReady] = useState(false);
  const [sync, setSync] = useState<SyncState>("loading");
  const stamp = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const cloud = useRef(cloudSync);

  const push = useCallback(async (value: T, at: number) => {
    if (!cloud.current) { setSync("device"); return; }
    setSync("saving");
    try {
      const r = await fetch(`/api/user/toolbox?tool=${tool}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: value, updatedAt: at }) });
      if (!r.ok) throw new Error(String(r.status));
      setSync("saved");
    } catch { cloud.current = false; setSync("device"); }
  }, [tool]);

  useEffect(() => {
    let live = true;
    let local: { data: unknown; at: number } | null = null;
    try { const raw = localStorage.getItem(key); if (raw) local = JSON.parse(raw); } catch { /* ignore */ }
    const localAt = Number(local?.at || 0);
    if (local) { stamp.current = localAt; setData(clean(local.data)); }
    setReady(true);
    if (!cloudSync) { setSync("device"); return () => { live = false; window.clearTimeout(timer.current); }; }
    (async () => {
      try {
        const r = await fetch(`/api/user/toolbox?tool=${tool}`, { cache: "no-store" });
        if (!r.ok) throw new Error(String(r.status));
        const d = await r.json() as { data: unknown; updatedAt: number };
        if (!live) return;
        if (d.data && d.updatedAt > localAt) { stamp.current = d.updatedAt; setData(clean(d.data)); try { localStorage.setItem(key, JSON.stringify({ data: d.data, at: d.updatedAt })); } catch { /* ignore */ } setSync("saved"); }
        else if (local && localAt > Number(d.updatedAt || 0)) { await push(clean(local.data), localAt); }
        else setSync("saved");
      } catch { cloud.current = false; if (live) setSync("device"); }
    })();
    return () => { live = false; window.clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = useCallback((next: T | ((prev: T) => T)) => {
    setData(prev => {
      const value = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
      const at = Math.max(Date.now(), stamp.current + 1);
      stamp.current = at;
      try { localStorage.setItem(key, JSON.stringify({ data: value, at })); } catch { /* storage full */ }
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => push(value, at), 700);
      return value;
    });
  }, [key, push]);

  return { data, update, ready, sync };
}

/** Counts a visit for the admin usage view. Fire and forget. */
export function pingTool(tool: ToolId) {
  try {
    const k = `portify-tb:ping:${tool}`, last = Number(sessionStorage.getItem(k) || 0);
    if (Date.now() - last < 30 * 60_000) return;
    sessionStorage.setItem(k, String(Date.now()));
    fetch("/api/user/toolbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tool }) }).catch(() => {});
  } catch { /* ignore */ }
}
