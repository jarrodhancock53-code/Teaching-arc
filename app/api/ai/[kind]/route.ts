import { NextResponse } from "next/server";
import { AI_KINDS, type AiKind } from "@/lib/schemas/ai";
import { callModel } from "@/lib/ai/call";
import { GATE_COOKIE, checkRate, cookieValid, gateEnabled } from "@/lib/gate";

// Vercel Hobby with Fluid Compute allows up to 300 s. Long block drafts are also split into chunks (lib/pipeline/arc.ts); chunking is the real fix.
export const maxDuration = 300;

function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "local").trim();
}

/** The browser sends the input; the server stores nothing. */
export async function POST(req: Request, ctx: { params: Promise<{ kind: string }> }) {
  const { kind } = await ctx.params;
  if (!(AI_KINDS as readonly string[]).includes(kind)) {
    return NextResponse.json({ ok: false, error: `Unknown call kind: ${kind}` }, { status: 404 });
  }
  if (gateEnabled()) {
    const cookie = req.headers.get("cookie")?.match(new RegExp(`${GATE_COOKIE}=([^;]+)`))?.[1];
    if (!cookieValid(cookie)) return NextResponse.json({ ok: false, error: "Password required", gate: true }, { status: 401 });
  }
  const rate = checkRate(clientIp(req));
  if (!rate.ok) {
    const mins = Math.ceil(rate.retryAfterSec / 60);
    return NextResponse.json(
      { ok: false, rateLimited: true, error: `This site has reached its hourly limit for AI drafts. Please try again in about ${mins} minute${mins === 1 ? "" : "s"}.` },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } },
    );
  }
  const body = (await req.json().catch(() => null)) as { input?: Record<string, unknown> } | null;
  if (!body?.input || typeof body.input !== "object") {
    return NextResponse.json({ ok: false, error: "Request body must be { input: {...} }" }, { status: 400 });
  }
  const result = await callModel(kind as AiKind, body.input);
  return NextResponse.json(result, { status: result.ok ? 200 : result.inputError ? 422 : 502 });
}
