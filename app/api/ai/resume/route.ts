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
  const { data, error: dbError } = await supabase.from("ai_resume_analyses")
    .select("id,file_name,ats_score,analysis,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
  if (dbError) return NextResponse.json({ error: `Resume analysis database is not ready. Run supabase/ai-career-review.sql. ${dbError.message}` }, { status: 503 });
  return NextResponse.json({ history: data || [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (isConfiguredAdminEmail(user.email)) return NextResponse.json({ error: "Student account required." }, { status: 403 });
  try {
    const body = await request.json();
    const name = String(body?.fileName || "Resume").slice(0, 180);
    const mimeType = String(body?.mimeType || "");
    const data = String(body?.fileData || "");
    if (!["application/pdf", "text/plain"].includes(mimeType)) return NextResponse.json({ error: "Upload a PDF or plain-text CV." }, { status: 400 });
    if (!data || data.length > 2_800_000) return NextResponse.json({ error: "File is empty or exceeds the 2 MB Free Tier upload limit." }, { status: 413 });

    const prompt = `You are an experienced ATS evaluator and professional resume coach. Analyze the supplied CV. Be fair and evidence-based; never invent experience or guarantee ATS results. Return ONLY valid JSON with this exact structure:
{"atsScore":0,"summary":"...","strengths":["..."],"missingSkills":[{"skill":"...","reason":"...","priority":"High|Medium|Low"}],"grammarMistakes":[{"original":"...","suggestion":"...","reason":"..."}],"improvementSuggestions":[{"title":"...","detail":"...","priority":"High|Medium|Low"}],"sectionScores":[{"section":"Contact","score":0},{"section":"Summary","score":0},{"section":"Experience","score":0},{"section":"Skills","score":0},{"section":"Education","score":0},{"section":"Projects","score":0}],"keywordCoverage":{"matched":["..."],"missing":["..."]},"disclaimer":"ATS scores are estimates and vary by employer and system."}
Score 0-100. A job description was not provided, so clearly label missing skills and keyword gaps as general suggestions. Grammar examples must be exact CV snippets. Keep each list to at most 3 concise, actionable items. Do not repeat the full CV.`;

    let resumeText = "";
    if (mimeType === "text/plain") {
      resumeText = Buffer.from(data, "base64").toString("utf8").replace(/\0/g, "").trim().slice(0, 10_000);
      if (resumeText.length < 30) return NextResponse.json({ error: "The text CV is empty or unreadable." }, { status: 422 });
    }

    const quotaResponse = await enforceAiQuota(supabase, "resume");
    if (quotaResponse) return quotaResponse;

    const result = mimeType === "text/plain"
      ? await runGemini(`${prompt}\n\nCV TEXT (truncated to 10,000 characters):\n${resumeText}`)
      : await runGemini(prompt, { mimeType, data });
    const score = Math.max(0, Math.min(100, Number(result.atsScore) || 0));
    const { data: saved, error: saveError } = await supabase.from("ai_resume_analyses")
      .insert({ user_id: user.id, file_name: name, ats_score: score, analysis: result }).select("id,created_at").single();
    if (saveError) return NextResponse.json({ error: `Analysis succeeded but could not be saved. Run the AI review SQL migration. ${saveError.message}` }, { status: 503 });
    return NextResponse.json({ id: saved.id, createdAt: saved.created_at, analysis: result });
  } catch (e) { return apiError(e); }
}
