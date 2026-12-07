import Anthropic from "@anthropic-ai/sdk";
import { SCHEMAS, type AiKind } from "@/lib/schemas/ai";
import { fillPlaceholders, isTrackKind, loadPrompt, loadSharedSystem } from "./prompts";
import { buildMock } from "./mock";

export interface CallMeta {
  kind: string;
  input_tokens: number;
  output_tokens: number;
  ms: number;
  attempts: number;
  mock: boolean;
}
export type CallResult =
  | { ok: true; data: unknown; meta: CallMeta }
  | { ok: false; error: string; inputError?: boolean; meta: CallMeta };

export const isMockMode = () => process.env.MOCK_AI === "1" || !process.env.ANTHROPIC_API_KEY;

function stripFences(text: string): string {
  const t = text.trim();
  const m = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (m) return m[1];
  // Tolerate a short preamble: take from the first { to the last }
  const a = t.indexOf("{");
  const b = t.lastIndexOf("}");
  return a > 0 && b > a ? t.slice(a, b + 1) : t;
}

/** Parse and validate a model reply against the kind's schema. */
export function parseReply(kind: AiKind, text: string): { ok: true; data: unknown } | { ok: false; error: string; inputError?: string } {
  let json: unknown;
  try {
    json = JSON.parse(stripFences(text));
  } catch (e) {
    return { ok: false, error: `Reply was not valid JSON: ${(e as Error).message}` };
  }
  if (json && typeof json === "object" && "error" in json && Object.keys(json).length <= 2) {
    return { ok: false, error: String((json as { error: unknown }).error), inputError: String((json as { error: unknown }).error) };
  }
  const parsed = SCHEMAS[kind].safeParse(json);
  if (!parsed.success) {
    const msg = parsed.error.issues.slice(0, 8).map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
    return { ok: false, error: `Reply did not match the schema: ${msg}` };
  }
  return { ok: true, data: parsed.data };
}

/**
 * The call wrapper (spec 5.1). Loads the prompt file, fills placeholders from
 * the input, calls Anthropic (or returns a fixture in mock mode), validates,
 * and retries up to 2 more times on a parse or schema failure.
 */
export async function callModel(kind: AiKind, input: Record<string, unknown>): Promise<CallResult> {
  const started = Date.now();
  const meta: CallMeta = { kind, input_tokens: 0, output_tokens: 0, ms: 0, attempts: 0, mock: false };
  const finish = (): CallMeta => ({ ...meta, ms: Date.now() - started });

  if (isMockMode()) {
    meta.mock = true;
    meta.attempts = 1;
    const data = buildMock(kind, input);
    const parsed = SCHEMAS[kind].safeParse(data);
    if (!parsed.success) return { ok: false, error: `Mock fixture for ${kind} failed its schema: ${parsed.error.message}`, meta: finish() };
    return { ok: true, data: parsed.data, meta: finish() };
  }

  const missing: string[] = [];
  const own = loadPrompt(kind);
  const filled = fillPlaceholders(own, input, (k) => missing.push(k));
  if (missing.length) console.warn(`[ai] ${kind}: empty placeholders: ${[...new Set(missing)].join(", ")}`);

  // Track generators: shared_system.txt is the system prompt and the filled track
  // instructions travel with the input in the user message. Every other call uses
  // its own prompt file as the system prompt.
  const system = isTrackKind(kind) ? loadSharedSystem() : filled;
  const userBase = (isTrackKind(kind) ? `${filled}\n\nInput:\n` : "") + JSON.stringify(input, null, 2);

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
  let user = userBase;
  let lastError = "";
  for (let attempt = 1; attempt <= 3; attempt++) {
    meta.attempts = attempt;
    try {
      const res = await client.messages.create({ model, max_tokens: 8192, system, messages: [{ role: "user", content: user }] });
      meta.input_tokens += res.usage?.input_tokens ?? 0;
      meta.output_tokens += res.usage?.output_tokens ?? 0;
      const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
      const parsed = parseReply(kind, text);
      if (parsed.ok) return { ok: true, data: parsed.data, meta: finish() };
      if (parsed.inputError) return { ok: false, error: parsed.inputError, inputError: true, meta: finish() };
      lastError = parsed.error;
      user = `${userBase}\n\nYour previous reply failed validation: ${parsed.error}\nReturn only corrected JSON.`;
    } catch (e) {
      lastError = (e as Error).message;
      if (attempt === 3) break;
    }
  }
  return { ok: false, error: lastError || "Model call failed", meta: finish() };
}
