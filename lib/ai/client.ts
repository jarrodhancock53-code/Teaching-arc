import type { AiKind } from "@/lib/schemas/ai";
import type { DataStore } from "@/lib/data/store";

export type AiResult<T = unknown> =
  | { ok: true; data: T; mock?: boolean }
  | { ok: false; error: string; inputError?: boolean; rateLimited?: boolean };

/** What the pipeline needs from the AI layer. Tests pass a stub. */
export interface AiClient {
  call<T = unknown>(kind: AiKind, input: Record<string, unknown>): Promise<AiResult<T>>;
}

/** A readable message for a reply that is not JSON, such as Vercel's HTML or plain-text error pages. */
export function nonJsonError(status: number, raw: string): string {
  const code = raw.match(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+){1,}\b/)?.[0]; // e.g. FUNCTION_INVOCATION_TIMEOUT
  if (status === 504 || code === "FUNCTION_INVOCATION_TIMEOUT") {
    return `The server took too long to answer (HTTP ${status}${code ? `, ${code}` : ""}). Nothing was lost. Try again; long drafts are split into smaller parts.`;
  }
  return `The server sent an error that was not in the expected format (HTTP ${status}${code ? `, ${code}` : ""}). Try again, and tell an admin if it keeps happening.`;
}

/** Browser implementation: POST to /api/ai/[kind], then log a model_calls row in the store. */
export function createAiClient(store: DataStore): AiClient {
  return {
    async call<T>(kind: AiKind, input: Record<string, unknown>): Promise<AiResult<T>> {
      const started = Date.now();
      let result: AiResult<T>;
      let meta: { input_tokens?: number; output_tokens?: number; ms?: number; mock?: boolean } = {};
      try {
        const res = await fetch(`/api/ai/${kind}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ input }) });
        if (res.status === 401 && typeof window !== "undefined") {
          window.location.href = "/login";
          return { ok: false, error: "Password required" };
        }
        const raw = await res.text().catch(() => "");
        let body: { ok?: boolean; data?: unknown; meta?: typeof meta; error?: string; inputError?: boolean; rateLimited?: boolean } | null = null;
        try { body = raw ? JSON.parse(raw) : null; } catch { body = null; }
        if (!body) result = { ok: false, error: nonJsonError(res.status, raw) };
        else if (body.ok) {
          meta = body.meta ?? {};
          result = { ok: true, data: body.data as T, mock: !!body.meta?.mock };
        } else {
          meta = body.meta ?? {};
          result = { ok: false, error: body.error ?? `Request failed (${res.status})`, inputError: !!body.inputError, rateLimited: !!body.rateLimited };
        }
      } catch (e) {
        result = { ok: false, error: `Could not reach the server: ${(e as Error).message}` };
      }
      try {
        const [church] = await store.list("churches");
        if (church) {
          await store.insert("model_calls", {
            church_id: church.id,
            call_kind: kind,
            input_tokens: meta.input_tokens ?? 0,
            output_tokens: meta.output_tokens ?? 0,
            ms: meta.ms ?? Date.now() - started,
            ok: result.ok,
            error: result.ok ? null : result.error,
          });
        }
      } catch {
        /* logging must never break a call */
      }
      return result;
    },
  };
}
