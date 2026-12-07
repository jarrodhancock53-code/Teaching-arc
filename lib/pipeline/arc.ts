/** Arc draft, accept-proposal and coverage (spec 7.1). Proposals are never applied without a person accepting them. */
import type { PipelineEnv, Result } from "./pipeline";
import { getChurch } from "@/lib/data/store";
import type { Member, Week } from "@/lib/data/types";
import { can } from "@/lib/auth/can";
import { audit } from "@/lib/notify/notify";
import { sundaysBetween, todayIso } from "@/lib/data/helpers";
import { isInside, parseReference, sameRef } from "@/lib/checks/refs";
import type { ArcDraftResult, CoverageResult } from "@/lib/schemas/ai";
import { weekBriefStatus } from "./transitions";

type Proposal = ArcDraftResult["weeks"][number];

/** A week is protected from proposals once it has a big idea or is past planned. */
export const isProtectedWeek = (w: Pick<Week, "big_idea" | "status">) => !!w.big_idea.trim() || w.status !== "planned";

export interface DraftProgressEvent {
  /** Parts already finished, as week positions. */
  done: { from: number; to: number }[];
  /** The part being drafted now. */
  current: { from: number; to: number } | null;
  total: number;
}

/** Longest part, in weeks. Parts are 4 to 6 weeks and end where the text breaks naturally. */
export const MAX_PART_WEEKS = 6;
export const MIN_PART_WEEKS = 4;

/** How many Sundays to offer the next part. Aims at about 5, never more than 6, and avoids a tiny tail. */
export function partWindow(remaining: number): number {
  if (remaining <= MAX_PART_WEEKS) return remaining;
  const partsLeft = Math.ceil(remaining / MAX_PART_WEEKS);
  return Math.min(MAX_PART_WEEKS, Math.ceil(remaining / partsLeft) + 1);
}

/** True when two passages are the same or one sits inside the other. */
function overlaps(a: string, b: string): boolean {
  if (sameRef(a, b)) return true;
  const x = parseReference(a), y = parseReference(b);
  return !!x && !!y && (isInside(x, y) || isInside(y, x));
}

/** Merge helper: drop skipped refs that a later part did assign, and repeats. */
function tidySkipped(weeks: Proposal[], skipped: ArcDraftResult["skipped_passages"]) {
  const seen = new Set<string>();
  return skipped.filter((s) => {
    if (weeks.some((w) => overlaps(w.passage, s.ref)) || seen.has(s.ref)) return false;
    seen.add(s.ref);
    return true;
  });
}

const PART_INSTRUCTIONS =
  "This is one part of a longer block that is drafted in order, one part at a time. " +
  "Fill the offered Sundays in canonical order, continuing directly after previous_last_passage (null means start at the beginning of the block's passage range). " +
  "End at a natural literary break: use at least 4 of the offered Sundays (all of them if fewer remain) and at most all of them, and leave the rest empty for the next part. " +
  "Do not repeat any passage in must_skip or earlier_weeks, and do not reuse their working titles or big idea candidates. " +
  "Do not list passages that belong to later parts in skipped_passages. Keep the block theme and the arc goal in view.";

/**
 * Draft a block in parts (spec 7.1). One long arc_draft call can outlast the server's time limit, so the
 * block's Sundays are drafted 4 to 6 at a time, one call after another, and merged. Parts that finish are
 * saved as they finish. If a part fails the finished parts stay as proposals, and `resume: true` carries on
 * from the failed part without redoing the others.
 */
export async function draftBlock(
  env: PipelineEnv,
  blockId: string,
  actor: Member,
  opts: { resume?: boolean; onProgress?: (e: DraftProgressEvent) => void } = {},
): Promise<Result<{ result: ArcDraftResult; complete: boolean; error?: string }>> {
  if (!can.runArcAI(actor)) return { ok: false, error: "You do not have permission to run the arc draft." };
  const store = env.store;
  const [block, church, [arc], weeks] = await Promise.all([store.get("blocks", blockId), getChurch(store), store.list("arcs"), store.list("weeks")]);
  if (!block || !arc) return { ok: false, error: "Block not found." };
  const interruptions = new Set(arc.interruptions.map((i) => i.date));
  const mine = weeks.filter((w) => w.block_id === blockId);
  const protectedWeeks = mine.filter(isProtectedWeek);
  const protectedDates = new Set(protectedWeeks.map((w) => w.date));
  const usable = (d: string) => !interruptions.has(d) && !protectedDates.has(d);

  const row = (await store.list("arc_drafts", { block_id: blockId }))[0];
  const resuming = !!opts.resume && !!row?.progress && !row.progress.complete;
  if (opts.resume && !resuming) return { ok: false, error: "There is no unfinished draft to continue." };

  const merged: ArcDraftResult = resuming ? structuredClone(row!.result) : { block: block.name, weeks: [], skipped_passages: [], block_summary: "" };
  const assigned = new Set(merged.weeks.map((w) => w.date));
  let remaining = resuming ? row!.progress!.remaining.filter((d) => usable(d) && !assigned.has(d)) : sundaysBetween(block.start_date, block.end_date).filter(usable);
  const total = resuming ? row!.progress!.total : remaining.length;
  const parts = resuming ? [...row!.progress!.parts] : [];
  const summaries = resuming ? [...row!.progress!.part_summaries] : [];
  let saved = resuming;
  let error: string | null = null;

  const save = async () => {
    const result: ArcDraftResult = {
      ...merged,
      skipped_passages: tidySkipped(merged.weeks, merged.skipped_passages),
      block_summary: `${merged.weeks.length} of ${total} weeks drafted in ${parts.length} part${parts.length === 1 ? "" : "s"}. ${summaries.join(" ")}`.trim(),
    };
    const progress = { total, remaining, parts, part_summaries: summaries, complete: remaining.length === 0 && !error, error };
    const existing = (await store.list("arc_drafts", { block_id: blockId }))[0];
    if (existing) await store.update("arc_drafts", existing.id, { result, progress });
    else await store.insert("arc_drafts", { church_id: church.id, block_id: blockId, result, progress });
    saved = true;
    return result;
  };

  for (let guard = 0; remaining.length > 0 && guard < total + 1; guard++) {
    const offered = remaining.slice(0, partWindow(remaining.length));
    const before = total - remaining.length;
    const from = before + 1;
    const to = before + offered.length;
    opts.onProgress?.({ done: [...parts], current: { from, to }, total });
    const earlier = merged.weeks.map((w) => ({ date: w.date, passage: w.passage, working_title: w.working_title, big_idea_candidates: w.big_idea_candidates }));
    const res = await env.ai.call<ArcDraftResult>("arc_draft", {
      profile: church.profile,
      arc: { subject: arc.subject, start_date: arc.start_date, end_date: arc.end_date, structure: arc.structure, goal: arc.goal },
      block: { name: block.name, start_date: block.start_date, end_date: block.end_date, passage_range: block.passage_range, theme: block.theme },
      available_sundays: offered,
      interruption_dates: [...interruptions],
      must_include: [],
      // Passages already planned, and everything an earlier part assigned, stay out so nothing repeats.
      must_skip: [...protectedWeeks.map((w) => w.passage), ...merged.weeks.map((w) => w.passage)],
      part: {
        number: parts.length + 1,
        position: `weeks ${from} to ${to} of ${total}`,
        last_part: remaining.length <= offered.length,
        block_theme: block.theme,
        arc_goal: arc.goal,
        previous_last_passage: merged.weeks.length ? merged.weeks[merged.weeks.length - 1].passage : null,
        earlier_weeks: earlier,
        instructions: PART_INSTRUCTIONS,
      },
    });
    if (!res.ok) { error = `Weeks ${from} to ${to}: ${res.error}`; break; }
    if (res.data.weeks.length === 0 && merged.weeks.length > 0) {
      // The passage range ran out before the Sundays did. That is the end of the draft, not a failure.
      summaries.push(`The passage range ended with ${remaining.length} Sunday${remaining.length === 1 ? "" : "s"} still open.`);
      merged.skipped_passages.push(...res.data.skipped_passages);
      remaining = [];
      await save();
      break;
    }
    // Keep only weeks on offered Sundays, in date order, that repeat nothing already drafted.
    const fresh: Proposal[] = [];
    for (const w of [...res.data.weeks].sort((a, b) => a.date.localeCompare(b.date))) {
      if (!offered.includes(w.date)) continue;
      if ([...merged.weeks, ...fresh].some((x) => overlaps(x.passage, w.passage))) continue;
      fresh.push(w);
    }
    if (!fresh.length) { error = `Weeks ${from} to ${to}: the draft came back with no new weeks.`; break; }
    merged.weeks.push(...fresh);
    merged.skipped_passages.push(...res.data.skipped_passages);
    const last = fresh[fresh.length - 1].date;
    remaining = remaining.filter((d) => d > last);
    parts.push({ from, to: before + fresh.length });
    if (res.data.block_summary) summaries.push(res.data.block_summary);
    await save(); // finished parts are kept even if a later one fails
  }

  if (!saved) return { ok: false, error: error ?? "There are no open Sundays in this block to draft." };
  const result = await save();
  await audit(store, church.id, actor.id, "arc.draft", "block", blockId, { weeks: result.weeks.length, parts: parts.length, complete: !error && remaining.length === 0 });
  return { ok: true, result, complete: !error && remaining.length === 0, ...(error ? { error } : {}) };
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
