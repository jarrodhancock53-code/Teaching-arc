/** Arc draft, accept-proposal and coverage (spec 7.1). Proposals are never applied without a person accepting them. */
import type { PipelineEnv, Result } from "./pipeline";
import { getChurch } from "@/lib/data/store";
import type { Member, Week } from "@/lib/data/types";
import { can } from "@/lib/auth/can";
import { audit } from "@/lib/notify/notify";
import { sundaysBetween, todayIso } from "@/lib/data/helpers";
import type { ArcDraftResult, CoverageResult } from "@/lib/schemas/ai";
import { weekBriefStatus } from "./transitions";

type Proposal = ArcDraftResult["weeks"][number];

/** A week is protected from proposals once it has a big idea or is past planned. */
export const isProtectedWeek = (w: Pick<Week, "big_idea" | "status">) => !!w.big_idea.trim() || w.status !== "planned";

export async function draftBlock(env: PipelineEnv, blockId: string, actor: Member): Promise<Result<{ result: ArcDraftResult }>> {
  if (!can.runArcAI(actor)) return { ok: false, error: "You do not have permission to run the arc draft." };
  const store = env.store;
  const [block, church, [arc], weeks] = await Promise.all([store.get("blocks", blockId), getChurch(store), store.list("arcs"), store.list("weeks")]);
  if (!block || !arc) return { ok: false, error: "Block not found." };
  const interruptions = new Set(arc.interruptions.map((i) => i.date));
  const mine = weeks.filter((w) => w.block_id === blockId);
  const protectedDates = new Set(mine.filter(isProtectedWeek).map((w) => w.date));
  const available = sundaysBetween(block.start_date, block.end_date).filter((d) => !interruptions.has(d) && !protectedDates.has(d));
  const res = await env.ai.call<ArcDraftResult>("arc_draft", {
    profile: church.profile,
    arc: { subject: arc.subject, start_date: arc.start_date, end_date: arc.end_date, structure: arc.structure, goal: arc.goal },
    block: { name: block.name, start_date: block.start_date, end_date: block.end_date, passage_range: block.passage_range, theme: block.theme },
    available_sundays: available,
    interruption_dates: [...interruptions],
    must_include: [],
    // Passages already planned stay out of the proposal so nothing is duplicated.
    must_skip: mine.filter(isProtectedWeek).map((w) => w.passage),
  });
  if (!res.ok) return { ok: false, error: res.error };
  const existing = (await store.list("arc_drafts", { block_id: blockId }))[0];
  if (existing) await store.update("arc_drafts", existing.id, { result: res.data });
  else await store.insert("arc_drafts", { church_id: church.id, block_id: blockId, result: res.data });
  await audit(store, church.id, actor.id, "arc.draft", "block", blockId, { weeks: res.data.weeks.length });
  return { ok: true, result: res.data };
}

/** Accept one proposed week. Never overwrites a week with a big idea or one past planned. */
export async function acceptProposal(env: PipelineEnv, blockId: string, p: Proposal, actor: Member): Promise<Result<{ skipped?: boolean }>> {
  if (!can.editArc(actor)) return { ok: false, error: "You do not have permission to edit the arc." };
  const store = env.store;
  const church = await getChurch(store);
  const block = await store.get("blocks", blockId);
  if (!block) return { ok: false, error: "Block not found." };
  const existing = (await store.list("weeks")).find((w) => w.date === p.date);
  if (existing && isProtectedWeek(existing)) return { ok: true, skipped: true };
  const fields = { passage: p.passage, working_title: p.working_title, big_idea_candidates: p.big_idea_candidates, gospel_thread: p.gospel_thread, themes: p.themes, block_id: blockId };
  if (existing) await store.update("weeks", existing.id, fields);
  else {
    await store.insert("weeks", { church_id: church.id, date: p.date, big_idea: "", movements: [], gospel_moment: "", application: "", hard_question: "", preacher_notes: "", status: "planned", version: 0, locked_by: null, locked_at: null, ...fields });
  }
  await audit(store, church.id, actor.id, "arc.accept_week", "week", existing?.id ?? null, { date: p.date, passage: p.passage });
  return { ok: true };
}

export async function acceptAll(env: PipelineEnv, blockId: string, proposals: Proposal[], actor: Member) {
  let accepted = 0;
  let skipped = 0;
  for (const p of proposals) {
    const r = await acceptProposal(env, blockId, p, actor);
    if (r.ok && r.skipped) skipped++;
    else if (r.ok) accepted++;
  }
  return { accepted, skipped };
}

export async function runCoverage(env: PipelineEnv, scope: "block" | "arc", blockId: string | null, actor: Member): Promise<Result<{ report: CoverageResult }>> {
  if (!can.runArcAI(actor)) return { ok: false, error: "You do not have permission to run coverage." };
  const store = env.store;
  const [church, [arc], weeks] = await Promise.all([getChurch(store), store.list("arcs"), store.list("weeks")]);
  const inScope = weeks.filter((w) => scope === "arc" || w.block_id === blockId).sort((a, b) => a.date.localeCompare(b.date));
  const res = await env.ai.call<CoverageResult>("coverage_check", {
    scope,
    profile: church.profile,
    arc_goal: arc?.goal ?? "",
    lock_lead_weeks: church.rhythm.lock_lead_weeks,
    today: todayIso(),
    weeks: inScope.map((w) => ({
      date: w.date, passage: w.passage, big_idea: w.big_idea, big_idea_candidates: w.big_idea_candidates, gospel_moment: w.gospel_moment, themes: w.themes, status: w.status,
      brief_status: weekBriefStatus(w),
    })),
  });
  if (!res.ok) return { ok: false, error: res.error };
  const existing = (await store.list("coverage_reports")).find((r) => r.scope === scope && r.block_id === blockId);
  if (existing) await store.update("coverage_reports", existing.id, { report: res.data });
  else await store.insert("coverage_reports", { church_id: church.id, scope, block_id: blockId, report: res.data });
  return { ok: true, report: res.data };
}
