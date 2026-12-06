import { NextResponse } from "next/server";
import { GATE_COOKIE, gateEnabled, gateToken, passwordMatches } from "@/lib/gate";

export async function POST(req: Request) {
  if (!gateEnabled()) return NextResponse.json({ ok: true });
  const body = (await req.json().catch(() => ({}))) as { password?: string };
  if (!body.password || !passwordMatches(body.password)) {
    return NextResponse.json({ ok: false, error: "That password is not right." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(GATE_COOKIE, gateToken(), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return res;
}
