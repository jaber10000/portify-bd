/** Read an API response without masking HTTP failures as JSON parse errors. */
export async function readJsonResponse<T = Record<string, unknown>>(response: Response, label = "API request"): Promise<T> {
  const raw = await response.text();
  let payload: unknown = {};

  if (raw.trim()) {
    try {
      payload = JSON.parse(raw);
    } catch {
      const preview = raw.replace(/\s+/g, " ").slice(0, 180);
      throw new Error(`${label} returned an invalid response (HTTP ${response.status}). ${preview || "The server response was not valid JSON."}`);
    }
  }

  if (!response.ok) {
    const detail = payload && typeof payload === "object" && "error" in payload
      ? String((payload as { error?: unknown }).error || "")
      : "";
    if (response.status === 431) {
      throw new Error("HTTP 431: Browser request headers/cookies are too large. Clear localhost site data and sign in again.");
    }
    throw new Error(`${label} failed (HTTP ${response.status}). ${detail || (raw.trim() ? "Please try again." : "The server returned an empty response.")}`);
  }

  if (!raw.trim()) throw new Error(`${label} returned an empty response (HTTP ${response.status}).`);
  return payload as T;
}
