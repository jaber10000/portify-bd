import { NextResponse } from "next/server";

// Keep this on the lightweight model to reduce token use and stay conservative
// with Gemini API Free Tier quotas. Do not silently fall back to a larger model.
const MODEL = "gemini-3.5-flash-lite";
const MAX_ATTEMPTS = 2;
const RETRYABLE_STATUS = new Set([500, 502, 503, 504]);
const MAX_PROMPT_CHARS = 14_000;
const MAX_INLINE_BASE64_CHARS = 2_800_000; // approximately 2 MB before base64 encoding

class GeminiRequestError extends Error {
  status: number;
  retryable: boolean;
  retryAfterSeconds?: number;
  constructor(message: string, status: number, retryable: boolean, retryAfterSeconds?: number) {
    super(message);
    this.name = "GeminiRequestError";
    this.status = status;
    this.retryable = retryable;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function getRetryAfter(response: Response | null, payload?: any) {
  const header = response?.headers.get("retry-after");
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(Math.ceil(seconds), 60);
    const date = Date.parse(header);
    if (Number.isFinite(date)) return Math.min(Math.max(0, Math.ceil((date - Date.now()) / 1000)), 60);
  }
  const details = Array.isArray(payload?.error?.details) ? payload.error.details : [];
  for (const detail of details) {
    const raw = detail?.retryDelay;
    if (typeof raw === "string") {
      const match = raw.match(/^(\d+(?:\.\d+)?)s$/);
      if (match) return Math.min(Math.ceil(Number(match[1])), 60);
    }
  }
  return undefined;
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function runGemini(prompt: string, file?: { mimeType: string; data: string }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiRequestError("Gemini is not configured. Add GEMINI_API_KEY to .env.local.", 503, false);
  if (!prompt.trim() || prompt.length > MAX_PROMPT_CHARS) {
    throw new GeminiRequestError("The analysis input is too large. Please shorten the content and try again.", 413, false);
  }
  if (file && file.data.length > MAX_INLINE_BASE64_CHARS) {
    throw new GeminiRequestError("The PDF is too large for the Free Tier setup. Please upload a PDF under 2 MB.", 413, false);
  }

  const parts: Array<Record<string, unknown>> = [{ text: prompt }];
  if (file) parts.push({ inline_data: { mime_type: file.mimeType, data: file.data } });
  const requestBody = JSON.stringify({
    contents: [{ role: "user", parts }],
    generationConfig: {
      temperature: 0.1,
      topP: 0.8,
      maxOutputTokens: 1200,
      responseMimeType: "application/json",
    },
  });

  let lastError: GeminiRequestError | null = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: requestBody,
          signal: AbortSignal.timeout(30_000),
          cache: "no-store",
        },
      );
      const rawBody = await response.text();
      let payload: any = {};
      try { payload = rawBody ? JSON.parse(rawBody) : {}; }
      catch { payload = { raw: rawBody.slice(0, 1200) }; }

      if (!response.ok) {
        const providerMessage = String(payload?.error?.message || `Gemini request failed (${response.status} ${response.statusText}).`);
        const retryAfter = getRetryAfter(response, payload);
        const isQuotaError = response.status === 429 || /quota|rate.?limit|resource.?exhausted/i.test(providerMessage);
        const retryable = !isQuotaError && RETRYABLE_STATUS.has(response.status);
        const message = isQuotaError
          ? `Gemini Free Tier limit reached or requests are too frequent. Please wait${retryAfter ? ` about ${retryAfter} seconds` : " before trying again"}. Check your AI Studio rate limits if it continues. (${providerMessage.slice(0, 260)})`
          : response.status === 503 || response.status === 502
            ? "Gemini is temporarily busy. Please wait a little and try again."
            : providerMessage.slice(0, 500);
        console.error("[Portify BD][Gemini] Provider request failed", {
          model: MODEL, attempt, maxAttempts: MAX_ATTEMPTS, status: response.status,
          statusText: response.statusText, retryable, retryAfterSeconds: retryAfter,
          providerMessage: providerMessage.slice(0, 1000),
        });
        lastError = new GeminiRequestError(message, isQuotaError ? 429 : response.status, retryable, retryAfter);
        // Never automatically retry 429/quota errors: another call can consume more quota.
        if (retryable && attempt < MAX_ATTEMPTS) {
          await wait(Math.min(2500 * attempt, 5000));
          continue;
        }
        throw lastError;
      }

      const raw = payload?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("");
      if (!raw) {
        const reason = payload?.promptFeedback?.blockReason || payload?.candidates?.[0]?.finishReason || "empty response";
        console.error("[Portify BD][Gemini] Empty model response", { model: MODEL, attempt, reason });
        throw new GeminiRequestError(`Gemini returned no analysis (${reason}). Please try again later.`, 502, false);
      }
      try {
        return JSON.parse(raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
      } catch (error) {
        console.error("[Portify BD][Gemini] Invalid JSON response", {
          model: MODEL, error: error instanceof Error ? error.message : String(error), sample: raw.slice(0, 500),
        });
        throw new GeminiRequestError("Gemini returned an unreadable report. Please try again later.", 502, false);
      }
    } catch (error) {
      if (error instanceof GeminiRequestError) throw error;
      const detail = error instanceof Error ? error.message : String(error);
      const retryable = error instanceof TypeError || /timeout|timed out|network|fetch failed|aborted/i.test(detail);
      console.error("[Portify BD][Gemini] Network/timeout error", { model: MODEL, attempt, maxAttempts: MAX_ATTEMPTS, error: detail });
      lastError = new GeminiRequestError("Gemini could not be reached. Please wait a little and try again.", 502, retryable);
      if (retryable && attempt < MAX_ATTEMPTS) {
        await wait(2500);
        continue;
      }
      throw lastError;
    }
  }
  throw lastError || new GeminiRequestError("Gemini request failed. Please try again later.", 502, false);
}

export function apiError(error: unknown) {
  const message = error instanceof Error ? error.message : "Unexpected server error.";
  const known = error instanceof GeminiRequestError;
  const status = known ? error.status : message.includes("not configured") ? 503 : 500;
  return NextResponse.json({
    error: message,
    retryable: known ? error.retryable : false,
    retryAfterSeconds: known ? error.retryAfterSeconds ?? null : null,
    model: MODEL,
  }, { status, headers: status === 429 ? { "Retry-After": String((error as GeminiRequestError).retryAfterSeconds || 60) } : undefined });
}
