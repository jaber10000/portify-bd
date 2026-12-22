import { NextResponse } from "next/server";

type AiFeature = "resume" | "portfolio";

export async function enforceAiQuota(supabase: any, feature: AiFeature) {
  const { data, error } = await supabase.rpc("consume_portify_ai_quota", { p_feature: feature });
  if (error) {
    console.error("[Portify BD][AI quota] Could not reserve request", {
      code: error.code,
      message: error.message,
      details: error.details,
    });
    return NextResponse.json({
      error: "AI usage protection is not installed yet. Run supabase/ai-free-tier-usage.sql in Supabase SQL Editor, then try again.",
    }, { status: 503 });
  }

  const quota = Array.isArray(data) ? data[0] : data;
  if (!quota?.allowed) {
    const seconds = Math.max(1, Number(quota?.retry_after_seconds) || 60);
    const reason = String(quota?.reason || "limit");
    const message = reason === "user_cooldown" || reason === "project_cooldown"
      ? `Please wait ${seconds} seconds before starting another AI analysis.`
      : reason === "user_daily_limit"
        ? `You have used your 2 AI analyses for the last 24 hours. Try again in about ${Math.ceil(seconds / 3600)} hour(s).`
        : `Portify BD has reached its safe daily Gemini Free Tier allowance. Please try again in about ${Math.ceil(seconds / 3600)} hour(s).`;
    return NextResponse.json({ error: message, retryAfterSeconds: seconds, reason }, {
      status: 429,
      headers: { "Retry-After": String(seconds), "Cache-Control": "no-store" },
    });
  }
  return null;
}
