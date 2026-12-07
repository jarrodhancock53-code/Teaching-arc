import { NextResponse, type NextRequest } from "next/server";
import { GATE_COOKIE, cookieValid, gateEnabled } from "@/lib/gate";

// Site password gate (phase 1). Skipped when SITE_PASSWORD is unset.
export function proxy(req: NextRequest) {
  if (!gateEnabled()) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (pathname === "/login" || pathname === "/api/login") return NextResponse.next();
  if (cookieValid(req.cookies.get(GATE_COOKIE)?.value)) return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ ok: false, error: "Password required", gate: true }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
