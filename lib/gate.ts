import { createHash, timingSafeEqual } from "node:crypto";

export const GATE_COOKIE = "ta_gate";

export const gateEnabled = () => !!process.env.SITE_PASSWORD;

export function gateToken(password = process.env.SITE_PASSWORD ?? ""): string {
  return createHash("sha256").update(`teaching-arc:${password}`).digest("hex");
}

export function passwordMatches(candidate: string): boolean {
  const a = Buffer.from(gateToken(candidate));
  const b = Buffer.from(gateToken());
  return a.length === b.length && timingSafeEqual(a, b);
}

export function cookieValid(value: string | undefined): boolean {
  if (!value) return false;
  const a = Buffer.from(value);
  const b = Buffer.from(gateToken());
  return a.length === b.length && timingSafeEqual(a, b);
}

/** In-memory hourly counter per IP. Resets when the server instance restarts (documented in README). */
const hits = new Map<string, { count: number; resetAt: number }>();
export function hourlyLimit(): number {
  const n = Number(process.env.AI_HOURLY_LIMIT ?? 60);
  return Number.isFinite(n) && n > 0 ? n : 60;
}
export function checkRate(ip: string, now = Date.now()): { ok: boolean; remaining: number; retryAfterSec: number } {
  const limit = hourlyLimit();
  let e = hits.get(ip);
  if (!e || e.resetAt <= now) {
    e = { count: 0, resetAt: now + 3600_000 };
    hits.set(ip, e);
  }
  if (e.count >= limit) return { ok: false, remaining: 0, retryAfterSec: Math.ceil((e.resetAt - now) / 1000) };
  e.count += 1;
  return { ok: true, remaining: limit - e.count, retryAfterSec: 0 };
}
export function resetRateLimits() {
  hits.clear();
}
