import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isToolId } from "@/lib/toolbox/config";
import { cleanReading, cleanReminders, cleanSave, cleanTyping, cleanVaultSummary } from "@/lib/toolbox/clean";

const MAX_BYTES = 2_500_000;
const noStore = { "Cache-Control": "no-store" };

async function who() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  return { supabase, user: error ? null : data.user };
}

export async function GET(req: Request) {
  const tool = new URL(req.url).searchParams.get("tool");
  if (!isToolId(tool)) return NextResponse.json({ error: "Unknown tool" }, { status: 400 });
  const { supabase, user } = await who();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { data, error } = await supabase.from("tool_state").select("data,client_updated_at").eq("user_id", user.id).eq("tool", tool).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 503 });
  return NextResponse.json({ data: data?.data && Object.keys(data.data).length ? data.data : null, updatedAt: Number(data?.client_updated_at || 0) }, { headers: noStore });
}

export async function PUT(req: Request) {
  const tool = new URL(req.url).searchParams.get("tool");
  if (!["savebox", "reminders", "typing", "reading", "vault"].includes(String(tool))) return NextResponse.json({ error: "This tool does not sync" }, { status: 400 });
  const { supabase, user } = await who();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  let body: { data?: unknown; updatedAt?: number };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const updatedAt = Number(body?.updatedAt);
  if (!body?.data || typeof body.data !== "object" || !Number.isFinite(updatedAt) || updatedAt <= 0) return NextResponse.json({ error: "Invalid data" }, { status: 400 });
  const clean = tool === "savebox" ? cleanSave(body.data) : tool === "reminders" ? cleanReminders(body.data) : tool === "typing" ? cleanTyping(body.data) : tool === "reading" ? cleanReading(body.data) : cleanVaultSummary(body.data);
  if (JSON.stringify(clean).length > MAX_BYTES) return NextResponse.json({ error: "Data is too large" }, { status: 413 });
  const { error } = await supabase.from("tool_state").upsert({ user_id: user.id, tool, data: clean, client_updated_at: Math.round(updatedAt), updated_at: new Date().toISOString() }, { onConflict: "user_id,tool", ignoreDuplicates: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 503 });
  return NextResponse.json({ ok: true });
}

/** Counts one visit to a tool so the admin page can show usage. Never stores what the person typed. */
export async function POST(req: Request) {
  let body: { tool?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (!isToolId(body.tool)) return NextResponse.json({ error: "Unknown tool" }, { status: 400 });
  const { supabase, user } = await who();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { data } = await supabase.from("tool_state").select("uses").eq("user_id", user.id).eq("tool", body.tool).maybeSingle();
  const now = new Date().toISOString();
  const { error } = data
    ? await supabase.from("tool_state").update({ uses: Number(data.uses || 0) + 1, last_used: now }).eq("user_id", user.id).eq("tool", body.tool)
    : await supabase.from("tool_state").insert({ user_id: user.id, tool: body.tool, uses: 1, last_used: now });
  if (error) return NextResponse.json({ error: error.message }, { status: 503 });
  return NextResponse.json({ ok: true });
}
