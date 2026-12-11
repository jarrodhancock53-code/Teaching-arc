/** Generate a brief for one week (a proposal a planner reviews). It fills empty fields only and never overwrites what a person wrote. */
import type { PipelineEnv, Result } from "./pipeline";
import { getChurch } from "@/lib/data/store";
import type { Member, Week } from "@/lib/data/types";
import { can } from "@/lib/auth/can";
import { audit } from "@/lib/notify/notify";
import { parseReference } from "@/lib/checks/refs";
import type { BriefGenerateResult } from "@/lib/schemas/ai";
import { weekBriefStatus } from "./transitions";

export const BRIEF_FIELDS = ["big idea", "movements", "gospel moment", "application"] as const;

export async function generateBrief(
  env: PipelineEnv,
  weekId: string,
  actor: Member,
): Promise<Result<{ filled: string[]; kept: string[]; flags: string[]; mock: boolean }>> {
  if (!can.runArcAI(actor)) return { ok: false, error: "You do not have permission to generate a brief." };
  const store = env.store;
  const week = await store.get("weeks", weekId);
  if (!week) return { ok: false, error: "Week not found." };
  if (week.status === "locked") return { ok: false, error: "This week is locked. Unlock it before changing the brief." };
  if (!parseReference(week.passage)) return { ok: false, error: "Add a valid passage first, such as Acts 1:1-11." };

  const present = {
    "big idea": !!week.big_idea.trim(),
    // One movement is a start, not a finished list (the standard is 2 to 4). It is kept, and generated ones are added after it.
    movements: week.movements.length >= 2,
    "gospel moment": !!week.gospel_moment.trim(),
    application: !!week.application.trim(),
  };
  const kept = BRIEF_FIELDS.filter((f) => present[f]);
  if (kept.length === BRIEF_FIELDS.length) return { ok: false, error: "Nothing to fill in. Every part of this brief already has text." };

  const [church, blocks, [arc]] = await Promise.all([getChurch(store), store.list("blocks"), store.list("arcs")]);
  const block = blocks.find((b) => b.id === week.block_id);
  const res = await env.ai.call<BriefGenerateResult>("brief_generate", {
    profile: church.profile,
    arc: { goal: arc?.goal ?? "" },
    block: { name: block?.name ?? "", theme: block?.theme ?? "" },
    week: {
      date: week.date,
      passage: week.passage,
      working_title: week.working_title,
      big_idea_candidates: week.big_idea_candidates,
      gospel_thread: week.gospel_thread,
      themes: week.themes,
      big_idea: week.big_idea,
      movements: week.movements,
      gospel_moment: week.gospel_moment,
      application: week.application,
    },
  });
  if (!res.ok) return { ok: false, error: res.error };

  const d = res.data;
  const patch: Partial<Week> = {};
  if (!present["big idea"] && d.big_idea.trim()) patch.big_idea = d.big_idea.trim();
  if (!present.movements) {
    const have = new Set(week.movements.map((m) => m.ref.trim().toLowerCase()));
    const added = d.movements.filter((m) => !have.has(m.ref.trim().toLowerCase()));
    if (added.length) patch.movements = [...week.movements, ...added].slice(0, 4);
  }
  if (!present["gospel moment"] && d.gospel_moment.trim()) patch.gospel_moment = d.gospel_moment.trim();
  if (!present.application && d.application.trim()) patch.application = d.application.trim();
  const filled = BRIEF_FIELDS.filter((f) => ({ "big idea": "big_idea", movements: "movements", "gospel moment": "gospel_moment", application: "application" } as const)[f] in patch);
  if (!filled.length) return { ok: false, error: "The model did not return anything to fill in. Try again." };

  const next = { ...week, ...patch };
  await store.update("weeks", weekId, { ...patch, status: weekBriefStatus({ ...next, status: "planned" }) });
  await audit(store, church.id, actor.id, "brief.generate", "week", weekId, { filled: [...filled] });
  return { ok: true, filled: [...filled], kept: [...kept], flags: d.flags, mock: !!res.mock };
}
