/** Module runs: transcript extraction, generation and adoption (spec 6.1 to 6.3). */
import type { PipelineEnv, Result } from "@/lib/pipeline/pipeline";
import { getChurch } from "@/lib/data/store";
import type { Member, ModuleName, ModuleOutputs, ModuleRun, Track } from "@/lib/data/types";
import { can } from "@/lib/auth/can";
import { audit } from "@/lib/notify/notify";
import { chunkTranscript, mergeExtractions, type MergedExtraction } from "./transcript";
import type { ModuleDef, Question } from "./engine";
import { defaultDraftScope, GENERATING_TRACKS, normOptions, selectedTracks, sermonModeFromB3, sundayScopeFromB3, TRACK_LABELS, humanize } from "./engine";
import { answerText, buildFeeds } from "./feeds";
import type { ModuleGenerateResult, TranscriptResult } from "@/lib/schemas/ai";
import { addDays } from "@/lib/data/helpers";

export async function currentRun(env: PipelineEnv, module: ModuleName): Promise<ModuleRun | null> {
  const runs = (await env.store.list("module_runs", { module })).sort((a, b) => b.created_at.localeCompare(a.created_at));
  // The newest run that is not adopted, else the newest adopted one.
  return runs.find((r) => r.status !== "adopted") ?? runs[0] ?? null;
}

export async function startRun(env: PipelineEnv, module: ModuleName, path: "solo" | "transcript", actor: Member, answers: Record<string, unknown> = {}): Promise<ModuleRun> {
  const church = await getChurch(env.store);
  const run = await env.store.insert("module_runs", {
    church_id: church.id, module, path, status: "in_progress", answers, extraction: null, transcript_path: null, keep_transcript: false,
    outputs: null, confirmed_by: null, confirmed_at: null, adopted_by: null, adopted_at: null,
  });
  await audit(env.store, church.id, actor.id, "module.start", "module_run", run.id, { module, path });
  return run;
}

/** Runs transcript_extract per chunk and merges. The transcript itself is never stored. */
export async function extractTranscript(
  env: PipelineEnv, runId: string, def: ModuleDef, transcript: string, actor: Member, onProgress?: (done: number, total: number) => void,
): Promise<Result<{ merged: MergedExtraction }>> {
  if (!can.runModules(actor)) return { ok: false, error: "Only an admin can run modules." };
  const chunks = chunkTranscript(transcript);
  const questions = def.questions.map((q) => ({ id: q.id, text: q.text, type: q.type, options: q.options ?? null, fields: q.fields ?? null }));
  // Chunks run in order so later chunks can override earlier ones.
  const results: TranscriptResult[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const res = await env.ai.call<TranscriptResult>("transcript_extract", { module: def.module, questions, transcript: chunks[i], chunk: { index: i + 1, total: chunks.length } });
    if (!res.ok) return { ok: false, error: res.error };
    results.push(res.data);
    onProgress?.(i + 1, chunks.length);
  }
  const merged = mergeExtractions(results);
  await env.store.update("module_runs", runId, { status: "extracted", extraction: merged as unknown as Record<string, unknown> });
  return { ok: true, merged };
}

/** Confirm (solo submit or transcript review). The pastor's confirmation is the named human action. */
export async function confirmRun(env: PipelineEnv, runId: string, actor: Member, answers: Record<string, unknown>, opts: { discardTranscript?: boolean } = {}): Promise<Result> {
  if (!can.runModules(actor)) return { ok: false, error: "Only an admin can confirm answers." };
  const church = await getChurch(env.store);
  await env.store.update("module_runs", runId, { answers, status: "confirmed", confirmed_by: actor.id, confirmed_at: new Date().toISOString() });
  await audit(env.store, church.id, actor.id, "module.confirm", "module_run", runId, {});
  if (opts.discardTranscript) await audit(env.store, church.id, actor.id, "transcript.discard", "module_run", runId, { kept: false });
  return { ok: true };
}

export async function generateOutputs(
  env: PipelineEnv, runId: string, def: ModuleDef, templates: Record<string, string>, actor: Member,
): Promise<Result<{ outputs: ModuleOutputs }>> {
  if (!can.runModules(actor)) return { ok: false, error: "Only an admin can generate module documents." };
  const run = await env.store.get("module_runs", runId);
  if (!run) return { ok: false, error: "Run not found." };
  const [members, church] = await Promise.all([env.store.list("members"), getChurch(env.store)]);
  const { feed_values, feed_questions } = buildFeeds(def, run.answers, { members, church });
  const use = def.module === "responsible_ai" ? ["policy", "staff_guidance"] : ["leadership_summary"];
  const res = await env.ai.call<ModuleGenerateResult>("module_generate", {
    module: def.module,
    church_name: church.name,
    date: new Date().toISOString().slice(0, 10),
    adopting_body: "the leadership team",
    confirmed_answers: run.answers,
    feed_values: { church_name: church.name, date: new Date().toISOString().slice(0, 10), adopting_body: "the leadership team", ...feed_values },
    feed_questions,
    templates: Object.fromEntries(use.map((k) => [k, templates[k]])),
  });
  if (!res.ok) return { ok: false, error: res.error };
  const outputs: ModuleOutputs = {
    documents: res.data.documents, planner_settings: res.data.planner_settings, planner_record: res.data.planner_record, missing_sections: res.data.missing_sections,
  };
  await env.store.update("module_runs", runId, { outputs, status: "generated" });
  await audit(env.store, church.id, actor.id, "module.generate", "module_run", runId, { missing: outputs.missing_sections.length });
  return { ok: true, outputs };
}

const GROUPS_CADENCE: Record<string, string> = {
  weekly_after: "weekly, after Sunday", weekly_before: "weekly, before Sunday", biweekly: "every other week", monthly: "monthly", varies: "varies by group",
};

/**
 * Adoption (admin only). Settings come from the confirmed answers, not from model-written
 * planner_record, so the AI never decides what the church's settings are.
 */
export async function adoptRun(env: PipelineEnv, runId: string, def: ModuleDef, actor: Member): Promise<Result<{ warnings: string[] }>> {
  if (!can.runModules(actor)) return { ok: false, error: "Only an admin can adopt module outputs." };
  const store = env.store;
  const run = await store.get("module_runs", runId);
  if (!run || (run.status !== "generated" && run.status !== "adopted")) return { ok: false, error: "Generate the documents before adopting." };
  const church = await getChurch(store);
  const a = run.answers;
  const tracks = await store.list("tracks");
  const members = await store.list("members");
  const warnings: string[] = [];

  if (run.module === "responsible_ai") {
    const mode = sermonModeFromB3(a["B3"] as string | undefined);
    const owners = (a["A1"] as { owners?: string[] } | undefined)?.owners ?? [];
    void owners;
    await store.update("churches", church.id, {
      ai_settings: {
        ...church.ai_settings,
        sermon_mode: mode,
        allowed_drafts: (a["B1"] as string[]) ?? [],
        human_only: (a["B2"] as string[]) ?? [],
        doctrine_reviewer: (a["T1"] as string) ?? null,
        disclosure: (a["X1"] as string) ?? church.ai_settings.disclosure,
        disclosure_text: (a["X2"] as string) ?? "",
      },
    });
    const sunday = tracks.find((t) => t.key === "sunday");
    if (sunday) {
      await store.update("tracks", sunday.id, {
        enabled: mode !== "disabled",
        sermon_mode: mode === "disabled" ? sunday.sermon_mode : mode,
        ai_draft_scope: sundayScopeFromB3(a["B3"] as string | undefined) as Track["ai_draft_scope"],
      });
    }
  } else {
    warnings.push(...(await adoptPlanning(env, def, a, church.id, tracks, members, church)));
  }
  await store.update("module_runs", runId, { status: "adopted", adopted_by: actor.id, adopted_at: new Date().toISOString() });
  await audit(store, church.id, actor.id, "module.adopt", "module_run", runId, { module: run.module, warnings });
  return { ok: true, warnings };
}

type Church = Awaited<ReturnType<typeof getChurch>>;

async function adoptPlanning(env: PipelineEnv, def: ModuleDef, a: Record<string, unknown>, churchId: string, tracks: Track[], members: Member[], church: Church): Promise<string[]> {
  const store = env.store;
  const warnings: string[] = [];
  const per = (id: string) => ((a[id] as { tracks?: Record<string, unknown> } | undefined)?.tracks ?? {}) as Record<string, unknown>;
  const t2 = a["T2"] as { default?: string; tracks?: Record<string, string> } | undefined;
  const tradition = (a["T1"] as { text?: string } | undefined)?.text ?? church.profile.tradition;
  const ctx = { members };
  const q = (id: string) => def.questions.find((x) => x.id === id) as Question;

  await store.update("churches", churchId, {
    profile: {
      ...church.profile,
      tradition,
      translation: t2?.default ?? church.profile.translation,
      voice: (a["T5"] as string) ?? church.profile.voice,
      sensitive_topics: (a["T3"] as string) ?? church.profile.sensitive_topics,
      gospel_response: (a["T6"] as string) ?? church.profile.gospel_response,
    },
    groups_cadence: a["A5"] ? GROUPS_CADENCE[a["A5"] as string] ?? church.groups_cadence : church.groups_cadence,
    rhythm: {
      ...church.rhythm,
      lock_lead_weeks: (a["R1"] as number) ?? church.rhythm.lock_lead_weeks,
      block_planning: (a["R3"] as string) ?? church.rhythm.block_planning,
      retro: (a["R4"] as string) ?? church.rhythm.retro,
      notify_on_change: (a["O5"] as string[]) ?? church.rhythm.notify_on_change,
      goals: { outcomes: a["S1"], measures: a["S2"], known_risks: a["S3"] },
      worship: a["A6"],
    },
    export: { ...church.export, destination: ((a["O4"] as string) ?? church.export.destination) as "drive" | "email" | "both" },
  });

  // Tracks: A1 selects, A2 ages, A4 alignment, T2 translation, T4 scope, O1/O2 owners, R2 lead weeks.
  const ages = per("A2"), align = per("A4"), scope = per("T4"), owners = per("O1"), backups = per("O2"), leads = per("R2"), curr = per("A3");
  const selected = selectedTracks(a);
  const rai = (await store.list("module_runs", { module: "responsible_ai" })).find((r) => r.status === "adopted");
  const sundayMode = rai ? sermonModeFromB3(rai.answers["B3"] as string | undefined) : null;
  for (const key of selected) {
    const existing = tracks.find((t) => t.key === key);
    const generates = GENERATING_TRACKS.includes(key);
    const sundayDisabled = key === "sunday" && sundayMode === "disabled";
    const fields = {
      key, name: TRACK_LABELS[key] ?? humanize(key),
      age_range: (ages[key] as string) ?? existing?.age_range ?? "",
      // Sunday is the anchor for A4, so it is always same_text.
      alignment: (key === "sunday" ? "same_text" : (align[key] as string) ?? existing?.alignment ?? "same_text") as Track["alignment"],
      translation: t2?.tracks?.[key] ?? t2?.default ?? existing?.translation ?? church.profile.translation,
      // Responsible AI B3 replaces T4 for the sunday track when that module is adopted.
      ai_draft_scope: (key === "sunday" && rai ? sundayScopeFromB3(rai.answers["B3"] as string) : (scope[key] as string) ?? existing?.ai_draft_scope ?? defaultDraftScope(key, rai?.answers)) as Track["ai_draft_scope"],
      sermon_mode: key === "sunday" ? (sundayMode && sundayMode !== "disabled" ? sundayMode : existing?.sermon_mode ?? "outline") : null,
      enabled: !sundayDisabled,
      generates,
      owner_member_id: (owners[key] as string) ?? existing?.owner_member_id ?? null,
      backup_member_id: (backups[key] as string) ?? existing?.backup_member_id ?? null,
      lead_weeks: (leads[key] as number) ?? existing?.lead_weeks ?? (a["R1"] as number) ?? 4,
      curriculum: curr[key] ? { items: curr[key] } : existing?.curriculum ?? null,
    };
    if (existing) await store.update("tracks", existing.id, fields as Partial<Track>);
    else await store.insert("tracks", { church_id: churchId, ...fields } as Omit<Track, "id" | "created_at" | "updated_at">);
    // Owners and backups hold the track_owner role so the permission table recognises them.
    for (const mid of [fields.owner_member_id, fields.backup_member_id]) {
      const m = members.find((x) => x.id === mid);
      if (m && !m.roles.includes("track_owner")) {
        await store.update("members", m.id, { roles: [...m.roles, "track_owner"] });
        m.roles = [...m.roles, "track_owner"];
      }
    }
  }
  // Tracks that were removed from A1 are disabled, never deleted.
  for (const t of tracks) if (!selected.includes(t.key) && t.enabled) await store.update("tracks", t.id, { enabled: false });

  // D6: lock authority. The arc owner and everyone listed hold it; others lose it.
  const d6 = a["D6"] as { arc_owner?: string; lock_authority?: string[] } | undefined;
  if (d6) {
    const holders = new Set([...(d6.lock_authority ?? [])]);
    for (const m of members) {
      const want = holders.has(m.id);
      if (m.lock_authority !== want) await store.update("members", m.id, { lock_authority: want });
    }
    if (d6.arc_owner) {
      const owner = members.find((m) => m.id === d6.arc_owner);
      if (owner && !owner.roles.includes("planner") && !owner.roles.includes("admin")) await store.update("members", owner.id, { roles: [...owner.roles, "planner"] });
    }
  }

  // Arc and blocks (D1 to D5). Quarterly gets four blocks by date; other structures get one to start.
  const range = a["D1"] as { start?: string; end?: string } | undefined;
  if (range?.start && range.end) {
    const arcFields = {
      subject: (a["D2"] as string) ?? "",
      start_date: range.start,
      end_date: range.end,
      structure: (a["D3"] as string) ?? "one_series",
      goal: (a["D5"] as string) ?? "",
      interruptions: ((a["D4"] as { date: string; reason: string }[]) ?? []).filter((i) => i.date),
    };
    const existingArc = (await store.list("arcs"))[0];
    const existingBlocks = existingArc ? await store.list("blocks", { arc_id: existingArc.id }) : [];
    const existingWeeks = existingBlocks.length ? (await store.list("weeks")).filter((w) => existingBlocks.some((b) => b.id === w.block_id)) : [];
    if (existingArc && existingWeeks.length) {
      // Replacing an arc would orphan weeks, drafts and approvals. That deletes data, so it waits for a person (spec rule 6).
      await store.update("arcs", existingArc.id, { goal: arcFields.goal || existingArc.goal, interruptions: arcFields.interruptions });
      warnings.push("The arc already has weeks, so its subject, dates and blocks were left as they are. Only the goal and the Sundays outside the arc were updated. Replacing an arc is not available in this prototype.");
      await audit(store, churchId, null, "arc.adopt_skipped", "arc", existingArc.id, { reason: "arc has weeks" });
    } else {
      const arcId = existingArc ? (await store.update("arcs", existingArc.id, arcFields)).id : (await store.insert("arcs", { church_id: churchId, ...arcFields })).id;
      if (!existingBlocks.length) {
        if (arcFields.structure === "quarterly_blocks") {
          const start = range.start;
          const totalDays = Math.round((new Date(range.end).getTime() - new Date(start).getTime()) / 86400000) + 7;
          const quarter = Math.max(7, Math.floor(totalDays / 28) * 7); // whole weeks per quarter, in days
          for (let i = 0; i < 4; i++) {
            const bs = addDays(start, quarter * i);
            const be = i === 3 ? range.end : addDays(start, quarter * (i + 1) - 7);
            await store.insert("blocks", { church_id: churchId, arc_id: arcId, name: `Q${i + 1}`, start_date: bs, end_date: be, passage_range: "", theme: "", sort: i });
          }
        } else {
          await store.insert("blocks", { church_id: churchId, arc_id: arcId, name: arcFields.subject || "Block 1", start_date: range.start, end_date: range.end, passage_range: "", theme: "", sort: 0 });
        }
      }
    }
  }
  void answerText;
  void normOptions;
  void q;
  void ctx;
  return warnings;
}
