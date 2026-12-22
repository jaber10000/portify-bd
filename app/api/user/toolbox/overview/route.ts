import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { TOOLS } from "@/lib/toolbox/config";
import { summarize } from "@/lib/toolbox/summary";

/** The signed-in person's own activity across every toolbox tool, for the dashboard overview. */
export async function GET() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { data, error } = await supabase.from("tool_state").select("tool,data,uses,last_used").eq("user_id", auth.user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 503 });
  const rows = (data || []) as { tool: string; data: unknown; uses: number | null; last_used: string | null }[];
  const tools = TOOLS.map(t => { const r = rows.find(x => x.tool === t.id); return { id: t.id, uses: Number(r?.uses || 0), lastUsed: r?.last_used || null, summary: t.cloud && r ? summarize(t.id, r.data) : null }; });
  return NextResponse.json({ tools }, { headers: { "Cache-Control": "no-store" } });
}
