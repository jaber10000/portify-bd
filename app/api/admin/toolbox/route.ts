import { NextResponse } from "next/server";
import { adminDb } from "@/lib/auth/admin-db";
import { TOOLS, isToolId } from "@/lib/toolbox/config";
import { cleanReading, cleanReminders, cleanSave, cleanTyping, cleanVaultSummary } from "@/lib/toolbox/clean";
import { pct, summarize } from "@/lib/toolbox/summary";

const noStore = { "Cache-Control": "no-store" };

type Row = { user_id: string; tool: string; data: unknown; uses: number | null; last_used: string | null; updated_at: string };

async function names(db: NonNullable<Awaited<ReturnType<typeof adminDb>>["db"]>, ids: string[]) {
  const name = new Map<string, string>(), email = new Map<string, string>();
  if (ids.length) {
    const { data } = await db.from("profiles").select("id,full_name").in("id", ids);
    for (const p of (data || []) as { id: string; full_name: string | null }[]) name.set(p.id, p.full_name || "");
  }
  const list = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
  for (const u of list.data?.users || []) email.set(u.id, u.email || "");
  return { name, email };
}

export async function GET(req: Request) {
  const guard = await adminDb();
  if (!guard.db) return guard.response;
  const db = guard.db;
  const url = new URL(req.url);
  const user = url.searchParams.get("user");

  // One person's saved data. Items they marked private are replaced with a placeholder.
  if (user) {
    const { data, error } = await db.from("tool_state").select("tool,data,uses,last_used,updated_at").eq("user_id", user);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const rows = (data || []) as Omit<Row, "user_id">[];
    const save = cleanSave(rows.find(r => r.tool === "savebox")?.data).items.map(i => i.private ? { ...i, title: i.title ? `${i.title.slice(0, 1)}…` : "Private item", body: "", tags: [], redacted: true } : { ...i, redacted: false });
    const reminders = cleanReminders(rows.find(r => r.tool === "reminders")?.data).items;
    const readingData = cleanReading(rows.find(r => r.tool === "reading")?.data);
    // Reading: titles and progress are visible to administrators; notes, highlights and the PDF files are not.
    const reading = readingData.books.map(b => ({ id: b.id, title: b.title, author: b.author, kind: b.kind, status: b.status, percent: pct(b), page: b.page, total: b.total, furthest: b.furthest, rating: b.rating, marks: b.marks.length, lastReadAt: b.lastReadAt, startedAt: b.startedAt, finishedAt: b.finishedAt })).sort((a, b) => (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0));
    const typing = cleanTyping(rows.find(r => r.tool === "typing")?.data).runs.slice(-30).reverse();
    const vault = cleanVaultSummary(rows.find(r => r.tool === "vault")?.data);
    const usage = rows.map(r => ({ tool: r.tool, uses: Number(r.uses || 0), lastUsed: r.last_used }));
    const who = await names(db, [user]);
    return NextResponse.json({ id: user, name: who.name.get(user) || "", email: who.email.get(user) || "", save, reminders, usage, reading, readingLog: readingData.log.slice(-30), typing, vault }, { headers: noStore });
  }

  const { data: rows, error } = await db.from("tool_state").select("user_id,tool,data,uses,last_used,updated_at").limit(5000);
  if (error) return NextResponse.json({ error: error.message, setup: /tool_state|relation|schema cache/i.test(error.message) }, { status: 500 });
  const { data: cfg } = await db.from("platform_settings").select("config").eq("id", 1).maybeSingle();
  const enabledMap = ((cfg?.config as { toolbox?: Record<string, boolean> } | null)?.toolbox) || {};
  const all = (rows || []) as Row[];
  const now = Date.now();

  const stats = TOOLS.map(t => {
    const mine = all.filter(r => r.tool === t.id);
    const last = mine.map(r => r.last_used).filter(Boolean).sort().pop() || null;
    let items = 0, extra = 0;
    for (const r of mine) {
      if (t.id === "savebox") items += cleanSave(r.data).items.length;
      if (t.id === "typing") items += cleanTyping(r.data).runs.length;
      if (t.id === "reading") items += cleanReading(r.data).books.length;
      if (t.id === "vault") items += cleanVaultSummary(r.data).total;
      if (t.id === "reminders") { const l = cleanReminders(r.data).items; items += l.length; extra += l.filter(i => !i.doneAt && i.due < now).length; }
    }
    return { id: t.id, enabled: enabledMap[t.id] !== false, users: mine.length, uses: mine.reduce((s, r) => s + Number(r.uses || 0), 0), items, overdue: extra, lastUsed: last };
  });

  const ids = [...new Set(all.map(r => r.user_id))];
  const who = await names(db, ids);
  const users = ids.map(uid => {
    const mine = all.filter(r => r.user_id === uid);
    const s = cleanSave(mine.find(r => r.tool === "savebox")?.data).items, r = cleanReminders(mine.find(x => x.tool === "reminders")?.data).items;
    return {
      id: uid, name: who.name.get(uid) || "", email: who.email.get(uid) || "",
      tools: mine.filter(x => Number(x.uses || 0) > 0).map(x => x.tool), uses: mine.reduce((a, x) => a + Number(x.uses || 0), 0),
      typingBest: Math.max(0, ...cleanTyping(mine.find(x => x.tool === "typing")?.data).runs.map(x => x.wpm)), books: cleanReading(mine.find(x => x.tool === "reading")?.data).books.length, vaultItems: cleanVaultSummary(mine.find(x => x.tool === "vault")?.data).total,
      saved: s.length, reminders: r.length, open: r.filter(i => !i.doneAt).length, overdue: r.filter(i => !i.doneAt && i.due < now).length,
      lastUsed: mine.map(x => x.last_used).filter(Boolean).sort().pop() || null,
    };
  }).sort((a, b) => String(b.lastUsed || "").localeCompare(String(a.lastUsed || "")));

  // Cross-user tracking for the dedicated reading and typing views.
  const readers = ids.map(uid => {
    const sm = summarize("reading", all.find(r => r.user_id === uid && r.tool === "reading")?.data);
    const books = cleanReading(all.find(r => r.user_id === uid && r.tool === "reading")?.data).books;
    if (!sm || sm.kind !== "reading" || !books.length) return null;
    return { id: uid, name: who.name.get(uid) || "", email: who.email.get(uid) || "", books: sm.books, finished: sm.finished, reading: sm.reading, pages: sm.pages, percent: sm.percent, week: sm.week, streak: sm.streak, lastReadAt: books.reduce((m, b) => Math.max(m, b.lastReadAt ?? 0), 0) || null };
  }).filter(Boolean) as { id: string; name: string; email: string; books: number; finished: number; reading: number; pages: number; percent: number; week: number; streak: number; lastReadAt: number | null }[];
  readers.sort((a, b) => (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0));
  const typists = ids.map(uid => { const sm = summarize("typing", all.find(r => r.user_id === uid && r.tool === "typing")?.data); if (!sm || sm.kind !== "typing" || !sm.tests) return null; return { id: uid, name: who.name.get(uid) || "", email: who.email.get(uid) || "", tests: sm.tests, best: sm.best, avg: sm.avg, acc: sm.acc }; }).filter(Boolean) as { id: string; name: string; email: string; tests: number; best: number; avg: number; acc: number }[];
  typists.sort((a, b) => b.best - a.best);
  const rd = readers.length ? { readers: readers.length, books: readers.reduce((a, r) => a + r.books, 0), finished: readers.reduce((a, r) => a + r.finished, 0), pages: readers.reduce((a, r) => a + r.pages, 0), avgPercent: Math.round(readers.reduce((a, r) => a + r.percent, 0) / readers.length) } : { readers: 0, books: 0, finished: 0, pages: 0, avgPercent: 0 };
  const ty = typists.length ? { typists: typists.length, tests: typists.reduce((a, t) => a + t.tests, 0), avgBest: Math.round(typists.reduce((a, t) => a + t.best, 0) / typists.length), top: typists[0].best } : { typists: 0, tests: 0, avgBest: 0, top: 0 };
  return NextResponse.json({ readers, typists, rd, ty, stats, users, totals: { users: ids.length, uses: stats.reduce((s, x) => s + x.uses, 0), saved: stats.find(s => s.id === "savebox")?.items || 0, reminders: stats.find(s => s.id === "reminders")?.items || 0 } }, { headers: noStore });
}

/** Turns a tool on or off for everyone. Only the toolbox key of the platform config is changed. */
export async function PATCH(req: Request) {
  const guard = await adminDb();
  if (!guard.db) return guard.response;
  let body: { tool?: unknown; enabled?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (!isToolId(body.tool) || typeof body.enabled !== "boolean") return NextResponse.json({ error: "tool and enabled are required" }, { status: 400 });
  const { data } = await guard.db.from("platform_settings").select("config").eq("id", 1).maybeSingle();
  const config = (data?.config || {}) as { toolbox?: Record<string, boolean> };
  const toolbox = { ...(config.toolbox || {}), [body.tool]: body.enabled };
  const { error } = await guard.db.from("platform_settings").upsert({ id: 1, config: { ...config, toolbox }, updated_at: new Date().toISOString() });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, toolbox });
}
