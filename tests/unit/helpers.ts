import fs from "node:fs";
import path from "node:path";
import { BrowserStore, MemoryStorage } from "@/lib/data/browser-store";
import { buildSeed, type SeedContent } from "@/lib/data/seed";
import { buildMock } from "@/lib/ai/mock";
import { SCHEMAS, type AiKind } from "@/lib/schemas/ai";
import type { AiClient } from "@/lib/ai/client";
import type { PipelineEnv } from "@/lib/pipeline/pipeline";
import type { Member } from "@/lib/data/types";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");

export const content: SeedContent = {
  evalInput: JSON.parse(read("evals", "acts-1-1-11", "input.json")),
  modules: { planning: JSON.parse(read("modules", "planning.json")), responsible_ai: JSON.parse(read("modules", "responsible_ai.json")) },
  templates: { policy: read("templates", "policy.md"), staff_guidance: read("templates", "staff_guidance.md"), leadership_summary: read("templates", "leadership_summary.md") },
};

export type Calls = { kind: AiKind; input: Record<string, unknown> }[];

/** An AI client that runs the mock builders and validates against the real schemas, like the server route does. */
export function mockAi(calls: Calls = [], override?: (kind: AiKind, input: Record<string, unknown>, n: number) => unknown): AiClient {
  const counts: Record<string, number> = {};
  return {
    async call(kind, input) {
      calls.push({ kind, input });
      counts[kind] = (counts[kind] ?? 0) + 1;
      const raw = override?.(kind, input, counts[kind]);
      if (raw instanceof Error) return { ok: false, error: raw.message };
      const data = raw ?? buildMock(kind, input);
      const parsed = SCHEMAS[kind].safeParse(data);
      if (!parsed.success) return { ok: false, error: parsed.error.message };
      return { ok: true, data: parsed.data as never };
    },
  };
}

export async function freshEnv(ai: AiClient = mockAi()): Promise<{ env: PipelineEnv; store: BrowserStore; member: (name: string) => Promise<Member> }> {
  const store = new BrowserStore(new MemoryStorage(), async () => buildSeed(content));
  const env: PipelineEnv = { store, ai, alignmentDebounceMs: 5 };
  return { env, store, member: async (name) => (await store.list("members")).find((m) => m.name.includes(name))! };
}
