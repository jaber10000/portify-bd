import { NextResponse } from "next/server";
import { adminDb } from "@/lib/auth/admin-db";
import { isDayKey, plainPreview, redactForAdmin, summarize, type NotesData } from "@/lib/notes-insights";

export async function GET(req: Request) {
  const guard = await adminDb();
  if (!guard.db) return guard.response;
  const db = guard.db;
  // The admin's browser sends its own "today" so streaks use the same calendar day the student sees.
  const asked = new URL(req.url).searchParams.get("today") || "";
  const today = isDayKey(asked) ? asked : new Date().toISOString().slice(0, 10);

  const { data: rows, error } = await db.from("notes_state").select("user_id,data,updated_at").order("updated_at", { ascending: false }).limit(500);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const ids = (rows || []).map(r => r.user_id as string);
  const names = new Map<string, string>();
  if (ids.length) {
    const { data: profiles } = await db.from("profiles").select("id,full_name").in("id", ids);
    for (const p of (profiles || []) as { id: string; full_name: string | null }[]) names.set(p.id, p.full_name || "");
  }
  const emails = new Map<string, string>();
  const list = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
  for (const u of list.data?.users || []) emails.set(u.id, u.email || "");

  const students = (rows || []).map(r => ({
    id: r.user_id as string,
    name: names.get(r.user_id as string) || "",
    email: emails.get(r.user_id as string) || "",
    syncedAt: r.updated_at as string,
    summary: summarize((r.data || {}) as NotesData, today),
  }));

  // Latest edited notes across all students (private notes show only a placeholder).
  const recent = (rows || []).flatMap(r => {
    const who = names.get(r.user_id as string) || emails.get(r.user_id as string) || "Student";
    return redactForAdmin(r.data as NotesData).notes.filter(n => !n.trashedAt).map(n => ({ id: n.id, studentId: r.user_id as string, student: who, title: n.title || "Untitled", preview: plainPreview(n.body, 110), color: n.color, updatedAt: n.updatedAt, private: !!n.private }));
  }).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 12);

  const totals = {
    students: students.length,
    activeToday: students.filter(s => s.summary.lastActive === today).length,
    notes: students.reduce((s, x) => s + x.summary.total, 0),
    notesWeek: students.reduce((s, x) => s + x.summary.week, 0),
    words: students.reduce((s, x) => s + x.summary.words, 0),
  };
  return NextResponse.json({ students, totals, recent }, { headers: { "Cache-Control": "no-store" } });
}
