import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
import { toolById, type ToolId } from "@/lib/toolbox/config";
import ToolRouter from "./tool-router";

async function Content({ tool }: { tool: ToolId | "hub" }) {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const path = tool === "hub" ? "/toolbox" : toolById(tool).href;
  if (error || !data?.claims) redirect(`/login?next=${path}`);
  const claims = data.claims as { sub: string; email?: string };
  return <ToolRouter key={claims.sub} tool={tool} userId={claims.sub} isAdmin={isConfiguredAdminEmail(String(claims.email || ""))} />;
}

/** Server wrapper shared by every /toolbox page. Signed-in users and administrators can both open the tools. */
export default function ToolPage({ tool }: { tool: ToolId | "hub" }) {
  return <Suspense fallback={<div className="p-10 text-center" style={{ color: "var(--fg-3)" }}>Loading…</div>}><Content tool={tool} /></Suspense>;
}
