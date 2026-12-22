import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdminEmail } from "@/lib/auth/portal";
import { runGemini, apiError } from "@/lib/ai/gemini";
import { enforceAiQuota } from "@/lib/ai/quota";

export const maxDuration = 120;

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (isConfiguredAdminEmail(user.email)) return NextResponse.json({ error: "Student account required." }, { status: 403 });
  const { data, error: dbError } = await supabase.from("ai_portfolio_reviews")
    .select("id,portfolio_url,portfolio_score,analysis,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
  if (dbError) return NextResponse.json({ error: `Portfolio review database is not ready. Run supabase/ai-career-review.sql. ${dbError.message}` }, { status: 503 });
  return NextResponse.json({ history: data || [] }, { headers: { "Cache-Control": "no-store" } });
}

function validPublicUrl(value: string) {
  let url: URL;
  try { url = new URL(value); } catch { return false; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host === "127.0.0.1" || host === "::1" || host.startsWith("10.") || host.startsWith("192.168.") || host.startsWith("169.254.") || /^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false;
  return true;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (isConfiguredAdminEmail(user.email)) return NextResponse.json({ error: "Student account required." }, { status: 403 });
  try {
    const body = await request.json();
    const portfolioUrl = String(body?.url || "").trim().slice(0, 1000);
    if (!validPublicUrl(portfolioUrl)) return NextResponse.json({ error: "Enter a publicly accessible http(s) portfolio URL." }, { status: 400 });
    const response = await fetch(portfolioUrl, { headers: { "User-Agent": "PortifyBD-PortfolioReview/1.0", "Accept": "text/html" }, redirect: "error", signal: AbortSignal.timeout(15000), cache: "no-store" });
    if (!response.ok) return NextResponse.json({ error: `Portfolio could not be opened (HTTP ${response.status}). Make sure it is published and publicly accessible.` }, { status: 422 });
    const type = response.headers.get("content-type") || "";
    if (!type.includes("text/html")) return NextResponse.json({ error: "The URL must point to a public HTML portfolio page." }, { status: 422 });
    const html = (await response.text()).slice(0, 100_000);
    const text = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<svg[\s\S]*?<\/svg>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").slice(0, 9_000);
    if (text.length < 120) return NextResponse.json({ error: "Not enough readable portfolio content was found. Try another public URL." }, { status: 422 });
    const prompt = `You are a senior technical recruiter and portfolio reviewer. Review only the supplied public portfolio text; do not assume unseen visuals, links, source code or performance. Return ONLY JSON:
{"portfolioScore":0,"recruiterSummary":"...","firstImpression":"...","missingSections":[{"section":"...","whyItMatters":"...","priority":"High|Medium|Low"}],"projectHighlights":[{"project":"...","whyHighlight":"...","howToImprove":"..."}],"projectFeedback":[{"project":"...","strength":"...","gap":"...","recommendation":"..."}],"recruiterFeedback":[{"category":"Clarity|Credibility|Technical depth|Presentation|Contact","rating":0,"feedback":"..."}],"actionPlan":[{"step":1,"title":"...","detail":"...","priority":"High|Medium|Low"}],"goodSignals":["..."],"limitations":["..."]}
Score 0-100. Be concise and specific. Limit each list to at most 3 items. If no projects are visible, say so; never invent details. Content:
${text}`;
    const quotaResponse = await enforceAiQuota(supabase, "portfolio");
    if (quotaResponse) return quotaResponse;
    const result = await runGemini(prompt);
    const score = Math.max(0, Math.min(100, Number(result.portfolioScore) || 0));
    const { data: saved, error: saveError } = await supabase.from("ai_portfolio_reviews")
      .insert({ user_id: user.id, portfolio_url: portfolioUrl, portfolio_score: score, analysis: result }).select("id,created_at").single();
    if (saveError) return NextResponse.json({ error: `Review succeeded but could not be saved. Run the AI review SQL migration. ${saveError.message}` }, { status: 503 });
    return NextResponse.json({ id: saved.id, createdAt: saved.created_at, analysis: result });
  } catch (e) { return apiError(e); }
}
