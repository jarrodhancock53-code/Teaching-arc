/**
 * Lock pipeline (spec 5.3), run inline from the browser in phase 1.
 * Phase 2 moves generateTrack and runAlignment into jobs without changing these inputs.
 * Nothing here approves, locks or sends anything without a named human action passed in as `actor`.
 */
import type { AiClient } from "@/lib/ai/client";
import type { DataStore } from "@/lib/data/store";
import { getChurch } from "@/lib/data/store";
import type { Block, Draft, Member, Track, Week } from "@/lib/data/types";
import { briefProblems } from "@/lib/checks/brief";
import { hardFails, runChecks, type CheckContext, type CheckResult } from "@/lib/checks/checks";
import { can } from "@/lib/auth/can";
import { audit, notify } from "@/lib/notify/notify";
import { canLock, finalDraftStatus, isActiveDraft, lockedWeek, stalePatch, unlockedWeek } from "./transitions";
import type { AlignmentResult, AiKind, ReviewResult, TrackContent } from "@/lib/schemas/ai";

export interface PipelineEnv {
  store: DataStore;
  ai: AiClient;
  alignmentDebounceMs?: number;
}
export type Result<T = unknown> = ({ ok: true } & T) | { ok: false; error: string; missing?: string[] };

const nowIso = () => new Date().toISOString();
const kindFor = (key: string): AiKind | null =>
  (({ sunday: "track_sunday", kids: "track_kids", students: "track_students", groups: "track_groups" }) as Record<string, AiKind>)[key] ?? null;

/** In-flight drafts in this browser tab. A draft marked generating but not listed here was interrupted. */
export const activeRuns = new Set<string>();

export async function sundayMode(env: PipelineEnv, track: Track): Promise<"research_only" | "outline" | "disabled"> {
  const church = await getChurch(env.store);
  const base = church.ai_settings.sermon_mode;
  if (base === "disabled") return "disabled";
  return track.sermon_mode ?? (base === "research_only" ? "research_only" : "outline");
}

export async function shouldGenerate(env: PipelineEnv, t: Track): Promise<boolean> {
  if (!t.enabled || !t.generates || t.ai_draft_scope === "none") return false;
  if (!kindFor(t.key)) return false;
  if (t.key === "sunday" && (await sundayMode(env, t)) === "disabled") return false;
  return true;
}

async function trackInput(env: PipelineEnv, week: Week, track: Track) {
  const church = await getChurch(env.store);
  const [weeks, blocks] = await Promise.all([env.store.list("weeks"), env.store.list("blocks")]);
  const sorted = weeks.filter((w) => w.block_id !== undefined).sort((a, b) => a.date.localeCompare(b.date));
  const i = sorted.findIndex((w) => w.id === week.id);
  const block = blocks.find((b) => b.id === week.block_id);
  const mode = track.key === "sunday" ? await sundayMode(env, track) : null;
  return {
    profile: church.profile,
    church: { groups_cadence: church.groups_cadence, name: church.name },
    week: {
      date: week.date,
      block: block?.name ?? "",
      passage: week.passage,
      big_idea: week.big_idea,
      movements: week.movements,
      gospel_moment: week.gospel_moment,
      application: week.application,
      hard_question: week.hard_question,
      themes: week.themes,
      preacher_notes: week.preacher_notes,
      previous_week: i > 0 ? { passage: sorted[i - 1].passage } : null,
      next_week: i >= 0 && i < sorted.length - 1 ? { passage: sorted[i + 1].passage } : null,
    },
    track: {
      key: track.key,
      age_range: track.age_range,
      alignment: track.alignment,
      translation: track.translation,
      ai_draft_scope: track.ai_draft_scope,
      sermon_mode: mode === "disabled" ? null : mode,
    },
  };
}

async function checkCtx(env: PipelineEnv, week: Week, track: Track): Promise<CheckContext> {
  const mode = track.key === "sunday" ? await sundayMode(env, track) : null;
  return { passage: week.passage, mode: mode === "disabled" ? null : mode, briefMovements: week.movements };
}

/** Run the automated checks again for a draft's current content (also used after owner edits). */
export async function recheck(env: PipelineEnv, draft: Draft): Promise<CheckResult[]> {
  const [week, track] = await Promise.all([env.store.get("weeks", draft.week_id), env.store.get("tracks", draft.track_id)]);
  if (!week || !track || !draft.content) return [];
  return runChecks(draft.content, await checkCtx(env, week, track));
}

// ---------------------------------------------------------------- lock

export async function lockWeek(env: PipelineEnv, weekId: string, actor: Member): Promise<Result<{ run: Promise<void> }>> {
  if (!can.lockWeek(actor)) return { ok: false, error: "You do not have permission to lock a week." };
  const week = await env.store.get("weeks", weekId);
  if (!week) return { ok: false, error: "Week not found." };
  if (week.status === "locked") return { ok: false, error: "This week is already locked." };
  const missing = briefProblems(week);
  if (missing.length) return { ok: false, error: "The brief does not meet the standard yet.", missing };
  // brief_ready is derived; make sure it is set before locking.
  const ready: Week = { ...week, status: "brief_ready" };
  if (!canLock(ready)) return { ok: false, error: "The brief is not ready." };
  const church = await getChurch(env.store);
  const locked = lockedWeek(ready, actor.id, nowIso());
  await env.store.update("weeks", week.id, { status: locked.status, version: locked.version, locked_by: locked.locked_by, locked_at: locked.locked_at });
  for (const d of await env.store.list("drafts", { week_id: week.id })) {
    if (d.status !== "stale") await env.store.update("drafts", d.id, stalePatch());
  }
  await audit(env.store, church.id, actor.id, "week.lock", "week", week.id, { version: locked.version, passage: week.passage });

  const tracks = await env.store.list("tracks");
  const created: Draft[] = [];
  for (const t of tracks) {
    if (!(await shouldGenerate(env, t))) continue;
    created.push(
      await env.store.insert("drafts", {
        church_id: church.id,
        week_id: week.id,
        track_id: t.id,
        week_version: locked.version,
        status: "queued",
        content: null,
        auto_checks: null,
        review: null,
        attempts: 0,
        owner_edits: { history: [] },
        approved_by: null,
        approved_at: null,
        exported_at: null,
        export_doc_id: null,
      }),
    );
  }
  // Tracks run in parallel; the UI follows progress through the store.
  const run = Promise.all(created.map((d) => generateTrack(env, d.id))).then(() => undefined);
  return { ok: true, run };
}

// ---------------------------------------------------------------- generate_track

interface GenOpts {
  ownerNote?: string;
  actorId?: string | null;
}

async function callTrack(env: PipelineEnv, kind: AiKind, input: Record<string, unknown>) {
  return env.ai.call<TrackContent>(kind, input);
}

const failureLines = (c: CheckResult[]) => c.map((x) => `${x.label}: ${x.detail}`);

/** True if the draft was made stale (unlock, relock) while the model was working. */
async function superseded(env: PipelineEnv, draftId: string): Promise<boolean> {
  const d = await env.store.get("drafts", draftId);
  return !d || d.status === "stale";
}

export async function generateTrack(env: PipelineEnv, draftId: string, opts: GenOpts = {}): Promise<void> {
  activeRuns.add(draftId);
  try {
    await generateTrackInner(env, draftId, opts);
  } finally {
    activeRuns.delete(draftId);
  }
}

async function generateTrackInner(env: PipelineEnv, draftId: string, opts: GenOpts): Promise<void> {
  const store = env.store;
  let draft = await store.get("drafts", draftId);
  if (!draft || draft.status === "stale") return;
  const [week, track] = await Promise.all([store.get("weeks", draft.week_id), store.get("tracks", draft.track_id)]);
  if (!week || !track) return;
  const church = await getChurch(store);
  const kind = kindFor(track.key)!;
  const baseInput = (await trackInput(env, week, track)) as Record<string, unknown>;
  if (opts.ownerNote) baseInput.owner_note = opts.ownerNote;
  const ctx = await checkCtx(env, week, track);

  // Every write is skipped if the draft went stale meanwhile (unlock or relock), in one atomic step.
  const setDraft = async (patch: Partial<Draft>) => {
    draft = await store.update("drafts", draftId, patch, { unless: { status: "stale" } });
    return draft;
  };
  const fail = async (error: string) => {
    if (await superseded(env, draftId)) return;
    await setDraft({ status: "failed", owner_edits: { ...draft!.owner_edits, last_error: error } });
    const admins = (await store.list("members")).filter((m) => m.roles.includes("admin")).map((m) => m.id);
    await notify(store, church.id, [track.owner_member_id, ...admins], { kind: "draft_failed", entity: "draft", entity_id: draftId, message: `${track.name} draft for ${week.passage} failed: ${error}` });
  };

  await setDraft({ status: "generating", attempts: 0 });

  // 1. generate
  let attempts = 1;
  let res = await callTrack(env, kind, baseInput);
  await setDraft({ attempts });
  if (!res.ok) return fail(res.error);
  if (await superseded(env, draftId)) return;
  let content = res.data;
  let checks = runChecks(content, ctx);

  // 3. one regeneration if any automated check is a hard fail
  if (hardFails(checks).length) {
    attempts = 2;
    res = await callTrack(env, kind, { ...baseInput, fix_these: failureLines(hardFails(checks)) });
    await setDraft({ attempts });
    if (!res.ok) return fail(res.error);
    if (await superseded(env, draftId)) return;
    content = res.data;
    checks = runChecks(content, ctx);
  }
  await setDraft({ content, auto_checks: checks });

  const review = async (c: TrackContent): Promise<ReviewResult | null> => {
    const r = await env.ai.call<ReviewResult>("second_pass_review", { draft_id: draftId, profile: baseInput.profile, week: baseInput.week, track: baseInput.track, draft: c });
    return r.ok ? { ...r.data, draft_id: draftId } : null;
  };

  // 4. second-pass review, with one regeneration if it needs changes and attempts remain
  let rev = await review(content);
  if (await superseded(env, draftId)) return;
  if (rev && rev.overall === "needs_changes" && attempts < 2) {
    attempts = 2;
    res = await callTrack(env, kind, { ...baseInput, fix_these: rev });
    await setDraft({ attempts });
    if (!res.ok) return fail(res.error);
    if (await superseded(env, draftId)) return;
    content = res.data;
    checks = runChecks(content, ctx);
    await setDraft({ content, auto_checks: checks });
    rev = await review(content);
    if (await superseded(env, draftId)) return;
  }

  // 5. final status. A missing review or a remaining hard fail is never "ready".
  const history = [...draft!.owner_edits.history, { kind: (opts.ownerNote ? "regenerated" : "generated") as "generated" | "regenerated", at: nowIso(), by: opts.actorId ?? null, note: opts.ownerNote, content }];
  const status = !rev || hardFails(checks).length ? "needs_changes" : finalDraftStatus(rev.overall);
  await setDraft({ status, review: rev, content, auto_checks: checks, owner_edits: { ...draft!.owner_edits, history, last_error: rev ? undefined : "The second-pass review could not run. Review this draft carefully, or regenerate." } });
  if ((draft as Draft).status === "stale") return; // unlocked while we were working: nothing to tell the owner
  await notify(store, church.id, [track.owner_member_id], { kind: "draft_ready", entity: "draft", entity_id: draftId, message: `${track.name} draft for ${week.passage} is ready for your review.` });

  // 6. alignment once nothing is still queued or generating for this version
  const siblings = (await store.list("drafts", { week_id: week.id })).filter((d) => d.week_version === week.version && d.status !== "stale");
  if (!siblings.some(isActiveDraft)) await runAlignment(env, week.id);
}

// ---------------------------------------------------------------- alignment

export async function runAlignment(env: PipelineEnv, weekId: string): Promise<void> {
  const store = env.store;
  const week = await store.get("weeks", weekId);
  if (!week || week.status !== "locked") return;
  const [drafts, tracks, church] = await Promise.all([store.list("drafts", { week_id: weekId }), store.list("tracks"), getChurch(store)]);
  const live = drafts.filter((d) => d.week_version === week.version && d.status !== "stale" && d.content);
  if (!live.length) return;
  const input: Record<string, unknown> = {
    week: { date: week.date, passage: week.passage, big_idea: week.big_idea, movements: week.movements, gospel_moment: week.gospel_moment, application: week.application, hard_question: week.hard_question },
    drafts: live.map((d) => ({ track: tracks.find((t) => t.id === d.track_id)?.key ?? "", draft_id: d.id, status: d.status, content: d.content })),
  };
  const res = await env.ai.call<AlignmentResult>("alignment_check", input);
  if (!res.ok) return;
  const existing = (await store.list("week_alignments", { week_id: weekId })).find((a) => a.week_version === week.version);
  const row = { church_id: church.id, week_id: weekId, week_version: week.version, result: res.data, glance: res.data.week_at_a_glance };
  if (existing) await store.update("week_alignments", existing.id, row);
  else await store.insert("week_alignments", row);
}

const timers = new Map<string, ReturnType<typeof setTimeout>>();
/** Debounced re-run after a draft is edited or approved (30s by default, spec 5.3). */
export function scheduleAlignment(env: PipelineEnv, weekId: string) {
  const ms = env.alignmentDebounceMs ?? Number(process.env.NEXT_PUBLIC_ALIGNMENT_DEBOUNCE_MS ?? 30000);
  const prev = timers.get(weekId);
  if (prev) clearTimeout(prev);
  timers.set(
    weekId,
    setTimeout(() => {
      timers.delete(weekId);
      void runAlignment(env, weekId);
    }, ms),
  );
}

// ---------------------------------------------------------------- unlock

export async function unlockWeek(env: PipelineEnv, weekId: string, actor: Member, reason: string): Promise<Result> {
  if (!can.unlockWeek(actor)) return { ok: false, error: "You do not have permission to unlock a week." };
  if (!reason.trim()) return { ok: false, error: "Give a reason for unlocking." };
  const week = await env.store.get("weeks", weekId);
  if (!week || week.status !== "locked") return { ok: false, error: "This week is not locked." };
  const church = await getChurch(env.store);
  const next = unlockedWeek(week, reason);
  await env.store.update("weeks", week.id, { status: next.status });
  const tracks = await env.store.list("tracks");
  const drafts = await env.store.list("drafts", { week_id: week.id });
  for (const d of drafts) if (d.status !== "stale") await env.store.update("drafts", d.id, stalePatch());
  const owners = new Set<string | null>();
  for (const d of drafts) {
    const t = tracks.find((x) => x.id === d.track_id);
    owners.add(t?.owner_member_id ?? null);
    owners.add(t?.backup_member_id ?? null);
  }
  await notify(env.store, church.id, [...owners, ...(church.rhythm.notify_on_change ?? [])], {
    kind: "week_changed",
    entity: "week",
    entity_id: week.id,
    message: `${week.passage} was unlocked. Reason: ${reason.trim()}`,
  });
  await audit(env.store, church.id, actor.id, "week.unlock", "week", week.id, { reason: reason.trim(), passage: week.passage });
  return { ok: true };
}

// ---------------------------------------------------------------- owner actions

export async function regenerateWithNote(env: PipelineEnv, draftId: string, actor: Member, note: string): Promise<Result<{ run: Promise<void> }>> {
  const draft = await env.store.get("drafts", draftId);
  if (!draft) return { ok: false, error: "Draft not found." };
  const track = await env.store.get("tracks", draft.track_id);
  if (!can.regenerateTrack(actor, track)) return { ok: false, error: "Only the track owner can regenerate this draft." };
  if (draft.status === "stale") return { ok: false, error: "This draft is out of date. The week was unlocked or relocked." };
  if (isActiveDraft(draft)) return { ok: false, error: "This draft is already generating." };
  const church = await getChurch(env.store);
  // Keep the previous content in history, clear any approval, and go back to generating.
  const history = draft.content
    ? [...draft.owner_edits.history, { kind: "edited" as const, at: nowIso(), by: actor.id, note: "Replaced by regeneration", content: draft.content }]
    : draft.owner_edits.history;
  await env.store.update("drafts", draftId, { status: "generating", approved_by: null, approved_at: null, owner_edits: { ...draft.owner_edits, history } });
  await audit(env.store, church.id, actor.id, "draft.regenerate", "draft", draftId, { note });
  return { ok: true, run: generateTrack(env, draftId, { ownerNote: note.trim() || undefined, actorId: actor.id }) };
}

/** Planner, admin or owner re-runs a failed or interrupted draft. Same input, no new decisions. */
export async function retryDraft(env: PipelineEnv, draftId: string, actor: Member): Promise<Result<{ run: Promise<void> }>> {
  const draft = await env.store.get("drafts", draftId);
  if (!draft) return { ok: false, error: "Draft not found." };
  const track = await env.store.get("tracks", draft.track_id);
  if (!can.retryDraft(actor, track)) return { ok: false, error: "You do not have permission to retry this draft." };
  const interrupted = (draft.status === "queued" || draft.status === "generating") && !activeRuns.has(draftId);
  if (draft.status !== "failed" && !interrupted) return { ok: false, error: "This draft is not failed or interrupted." };
  return { ok: true, run: generateTrack(env, draftId, { actorId: actor.id }) };
}

export async function saveOwnerEdit(env: PipelineEnv, draftId: string, actor: Member, content: TrackContent): Promise<Result> {
  const draft = await env.store.get("drafts", draftId);
  if (!draft) return { ok: false, error: "Draft not found." };
  const track = await env.store.get("tracks", draft.track_id);
  if (!can.editTrack(actor, track)) return { ok: false, error: "Only the track owner can edit this draft." };
  if (draft.status === "stale" || isActiveDraft(draft)) return { ok: false, error: "This draft cannot be edited right now." };
  const church = await getChurch(env.store);
  const history = [...draft.owner_edits.history];
  if (!history.some((h) => h.kind === "generated") && draft.content) history.push({ kind: "generated", at: draft.created_at, by: null, content: draft.content });
  history.push({ kind: "edited", at: nowIso(), by: actor.id, content });
  const checks = await recheck(env, { ...draft, content });
  // An edit never leaves an approval in place: the owner approves what they now see.
  const status = draft.status === "approved" ? "in_review" : draft.status;
  await env.store.update("drafts", draftId, { content, auto_checks: checks, status, approved_by: null, approved_at: null, owner_edits: { ...draft.owner_edits, history } });
  await audit(env.store, church.id, actor.id, "draft.edit", "draft", draftId, {});
  scheduleAlignment(env, draft.week_id);
  return { ok: true };
}

export async function approveDraft(env: PipelineEnv, draftId: string, actor: Member): Promise<Result> {
  const draft = await env.store.get("drafts", draftId);
  if (!draft) return { ok: false, error: "Draft not found." };
  const [track, week] = await Promise.all([env.store.get("tracks", draft.track_id), env.store.get("weeks", draft.week_id)]);
  if (!can.approveTrack(actor, track)) return { ok: false, error: "Only the track owner or backup can approve this draft." };
  if (!week || week.status !== "locked" || draft.week_version !== week.version || draft.status === "stale") return { ok: false, error: "This draft is out of date." };
  if (draft.status !== "in_review" && draft.status !== "needs_changes") return { ok: false, error: "Only a draft in review can be approved." };
  if (draft.auto_checks && hardFails(draft.auto_checks).length) return { ok: false, error: "Fix the failed automated checks before approving." };
  if (!draft.content) return { ok: false, error: "There is nothing to approve." };
  const church = await getChurch(env.store);
  const at = nowIso();
  const history = [...draft.owner_edits.history, { kind: "approved" as const, at, by: actor.id, content: draft.content }];
  await env.store.update("drafts", draftId, {
    status: "approved",
    approved_by: actor.id,
    approved_at: at,
    owner_edits: { ...draft.owner_edits, history, approved_snapshot: { content: draft.content, approved_at: at, approved_by: actor.id, week_version: draft.week_version } },
  }, { unless: { status: "stale" } });
  await audit(env.store, church.id, actor.id, "draft.approve", "draft", draftId, { track: track?.key, week: week.passage });
  scheduleAlignment(env, week.id);
  return { ok: true };
}

/** Compare target: the most recent approved snapshot for this track and week, from any version. */
export async function lastApprovedSnapshot(env: PipelineEnv, draft: Draft) {
  const all = (await env.store.list("drafts", { week_id: draft.week_id, track_id: draft.track_id }))
    .filter((d) => d.owner_edits.approved_snapshot && (d.id !== draft.id || d.status !== "approved"))
    .sort((a, b) => (b.owner_edits.approved_snapshot!.approved_at).localeCompare(a.owner_edits.approved_snapshot!.approved_at));
  return all[0]?.owner_edits.approved_snapshot ?? null;
}

export type { Block };
