import { NextResponse } from "next/server";
import { gate } from "@/lib/toolbox/server-gate";
import { FetchBlocked, assertPublicHost, parsePublicUrl } from "@/lib/toolbox/safe-fetch";
import { deviceById } from "@/lib/toolbox/shot-devices";
import { ShotUnavailable, takeScreenshot } from "@/lib/toolbox/shot-engine";

export const maxDuration = 60;

export async function POST(req: Request) {
  const g = await gate("screenshot", { max: 30, weight: 1 });
  if ("response" in g) return g.response;
  let body: { url?: unknown; device?: unknown; fullPage?: unknown; format?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  try {
    const u = parsePublicUrl(String(body.url ?? ""));
    await assertPublicHost(u.hostname);
    const format = body.format === "jpeg" ? "jpeg" : "png";
    const { data, via } = await takeScreenshot({ url: u.toString(), device: deviceById(body.device), fullPage: body.fullPage !== false, format });
    return new NextResponse(new Uint8Array(data), { headers: { "Content-Type": format === "jpeg" ? "image/jpeg" : "image/png", "Cache-Control": "no-store", "X-Shot-Via": via } });
  } catch (e) {
    if (e instanceof FetchBlocked) return NextResponse.json({ error: e.message }, { status: 422 });
    if (e instanceof ShotUnavailable) return NextResponse.json({ error: "Screenshots are not available on this server. Ask the site owner to install puppeteer-core, or allow the external screenshot service." }, { status: 503 });
    return NextResponse.json({ error: e instanceof Error && e.message.length < 160 ? e.message : "The screenshot could not be taken." }, { status: 502 });
  }
}
