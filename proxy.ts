import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const response = await updateSession(request);

  const host = (request.headers.get("host") || "")
    .split(":")[0]
    .toLowerCase();

  const rootDomain = "portifybd.com";

  if (host.endsWith(`.${rootDomain}`)) {
    const subdomain = host.slice(0, -(rootDomain.length + 1));

    if (
      subdomain &&
      subdomain !== "www" &&
      !subdomain.includes(".")
    ) {
      const url = request.nextUrl.clone();

      url.pathname = `/p/${encodeURIComponent(subdomain)}`;

      const rewritten = NextResponse.rewrite(url);

      response.cookies.getAll().forEach((cookie) => {
        rewritten.cookies.set(cookie);
      });

      return rewritten;
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};