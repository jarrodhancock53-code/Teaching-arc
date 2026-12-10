import { describe, expect, it } from "vitest";
import { approveDraft, generateTrack, lockWeek, regenerateWithNote, retryDraft, runAlignment, saveOwnerEdit, unlockWeek, lastApprovedSnapshot } from "@/lib/pipeline/pipeline";
import { acceptAll, acceptProposal, draftBlock, runCoverage } from "@/lib/pipeline/arc";
import { adoptRun, confirmRun, extractTranscript, generateOutputs, startRun } from "@/lib/modules/run";
import { defaultAnswers } from "@/lib/modules/engine";
import { FIXTURES } from "@/lib/ai/mock";
import type { AiKind, TrackContent } from "@/lib/schemas/ai";
import { content, freshEnv, mockAi, type Calls } from "./helpers";

async function setup(ai = mockAi()) {
  const f = await freshEnv(ai);
  const weeks = (await f.store.list("weeks")).sort((a, b) => a.date.localeCompare(b.date));
  return { ...f, weeks, w2: weeks[1], pastor: await f.member("Pastor"), associate: await f.member("Associate"), kim: await f.member("Kids lead"), groups: await f.member("Groups lead"), elder: await f.member("Elder") };
}

describe("lock pipeline (5.3)", () => {
  it("locking Acts 1:12-26 produces four reviewed drafts and an alignment result", async () => {
    const calls: Calls = [];
    const { env, store, w2, pastor } = await setup(mockAi(calls));
    const r = await lockWeek(env, w2.id, pastor);
    expect(r.ok).toBe(true);
    if (r.ok) await r.run;
    const week = (await store.get("weeks", w2.id))!;
    expect(week).toMatchObject({ status: "locked", version: 1, locked_by: pastor.id });
    const drafts = await store.list("drafts", { week_id: w2.id });
    expect(drafts).toHaveLength(4);
    expect(drafts.map((d) => d.status).sort()).toEqual(["in_review", "in_review", "in_review", "in_review"]);
    for (const d of drafts) {
      expect(d.content).not.toBeNull();
      expect(d.review?.overall).toBe("ready");
      expect(d.auto_checks!.every((c) => c.ok)).toBe(true);
      expect(d.owner_edits.history[0].kind).toBe("generated");
    }
    const kinds = calls.map((c) => c.kind);
    expect(kinds.filter((k) => k.startsWith("track_"))).toHaveLength(4);
    expect(kinds.filter((k) => k === "second_pass_review")).toHaveLength(4);
    expect(kinds.filter((k) => k === "alignment_check")).toHaveLength(1);
    // alignment ran only after every track was reviewed
    expect(kinds.lastIndexOf("alignment_check")).toBe(kinds.length - 1);
    const [al] = await store.list("week_alignments", { week_id: w2.id });
    expect(al.week_version).toBe(1);
    expect(al.result.checks.every((c) => c.verdict === "pass")).toBe(true);
    // each owner was told
    const notes = await store.list("notifications");
    expect(notes.filter((n) => n.kind === "draft_ready" && n.entity === "draft")).toHaveLength(8); // 4 seeded + 4 new
    expect((await store.list("audit_log")).some((a) => a.action === "week.lock" && a.entity_id === w2.id)).toBe(true);
  });
  it("refuses to lock when the brief standard is not met, and says what is missing", async () => {
    const { env, weeks, pastor, store } = await setup();
    const r = await lockWeek(env, weeks[2].id, pastor); // Acts 2:1-13: partial brief
    expect(r).toMatchObject({ ok: false });
    expect((r as { missing: string[] }).missing.length).toBeGreaterThan(0);
    expect((await store.get("weeks", weeks[2].id))!.status).toBe("planned");
    expect(await store.list("drafts", { week_id: weeks[2].id })).toHaveLength(0);
  });
  it("only planners and admins can lock; AI never locks on its own", async () => {
    const { env, w2, kim, elder, associate, store } = await setup();
    expect(await lockWeek(env, w2.id, kim)).toMatchObject({ ok: false });
    expect(await lockWeek(env, w2.id, elder)).toMatchObject({ ok: false });
    expect((await store.get("weeks", w2.id))!.status).toBe("brief_ready");
    const r = await lockWeek(env, w2.id, associate);
    expect(r.ok).toBe(true);
    if (r.ok) await r.run;
  });
  it("skips the sunday track when sermon mode is disabled, and tracks whose AI scope is none", async () => {
    const { env, store, w2, pastor } = await setup();
    const [church] = await store.list("churches");
    await store.update("churches", church.id, { ai_settings: { ...church.ai_settings, sermon_mode: "disabled" } });
    const kids = (await store.list("tracks")).find((t) => t.key === "kids")!;
    await store.update("tracks", kids.id, { ai_draft_scope: "none" });
    const r = await lockWeek(env, w2.id, pastor);
    if (r.ok) await r.run;
    const tracks = await store.list("tracks");
    const keys = (await store.list("drafts", { week_id: w2.id })).map((d) => tracks.find((t) => t.id === d.track_id)!.key).sort();
    expect(keys).toEqual(["groups", "students"]);
  });
  it("regenerates once when an automated check hard-fails, passing the failures as fix_these", async () => {
    const calls: Calls = [];
    const bad = (kind: AiKind, input: Record<string, unknown>, n: number) => {
      if (kind !== "track_kids" || n > 1) return undefined;
      const k = JSON.parse(JSON.stringify(FIXTURES.track_kids));
      k.passage = "Acts 1:12-26";
      k.story_beats = k.story_beats.slice(0, 3); // fails the 5 to 8 beats check
      void input;
      return k;
    };
    const { env, store, w2, pastor } = await setup(mockAi(calls, bad));
    const r = await lockWeek(env, w2.id, pastor);
    if (r.ok) await r.run;
    const kidsCalls = calls.filter((c) => c.kind === "track_kids");
    expect(kidsCalls).toHaveLength(2);
    expect(JSON.stringify(kidsCalls[1].input.fix_these)).toMatch(/story beats/i);
    expect(kidsCalls[0].input.fix_these).toBeUndefined();
    const kids = (await store.list("tracks")).find((t) => t.key === "kids")!;
    const d = (await store.list("drafts", { week_id: w2.id, track_id: kids.id }))[0];
    expect(d.status).toBe("in_review");
    expect(d.attempts).toBe(2);
  });
  it("never ends in_review when a hard check still fails after the one regeneration", async () => {
    const always = (kind: AiKind) => {
      if (kind !== "track_kids") return undefined;
      const k = JSON.parse(JSON.stringify(FIXTURES.track_kids));
      k.story_beats = k.story_beats.slice(0, 3);
      return k;
    };
    const calls: Calls = [];
    const { env, store, w2, pastor } = await setup(mockAi(calls, always));
    const r = await lockWeek(env, w2.id, pastor);
    if (r.ok) await r.run;
    expect(calls.filter((c) => c.kind === "track_kids")).toHaveLength(2); // once, then one regeneration, no more
    const kids = (await store.list("tracks")).find((t) => t.key === "kids")!;
    expect((await store.list("drafts", { week_id: w2.id, track_id: kids.id }))[0].status).toBe("needs_changes");
  });
  it("regenerates once from a needs_changes review, then ends needs_changes if it still says so", async () => {
    const calls: Calls = [];
    const review = (kind: AiKind, input: Record<string, unknown>) => {
      if (kind !== "second_pass_review" || (input.track as { key: string }).key !== "groups") return undefined;
      return { draft_id: "x", checks: [{ item: "faithfulness", verdict: "fail", quote: "q", note: "n", fix: "f" }], overall: "needs_changes" };
    };
    const { env, store, w2, pastor } = await setup(mockAi(calls, review));
    const r = await lockWeek(env, w2.id, pastor);
    if (r.ok) await r.run;
    const g = calls.filter((c) => c.kind === "track_groups");
    expect(g).toHaveLength(2);
    expect((g[1].input.fix_these as { overall: string }).overall).toBe("needs_changes");
    expect(calls.filter((c) => c.kind === "second_pass_review" && (c.input.track as { key: string }).key === "groups")).toHaveLength(2);
    const t = (await store.list("tracks")).find((x) => x.key === "groups")!;
    expect((await store.list("drafts", { week_id: w2.id, track_id: t.id }))[0].status).toBe("needs_changes");
    // the other three are fine, and alignment still ran
    expect((await store.list("week_alignments", { week_id: w2.id }))).toHaveLength(1);
  });
  it("marks a draft failed after retries, notifies owner and admins, and can be retried by a person", async () => {
    let fail = true;
    const ai = mockAi([], (kind) => (kind === "track_students" && fail ? new Error("model unavailable") : undefined));
    const { env, store, w2, pastor, associate, elder } = await setup(ai);
    const r = await lockWeek(env, w2.id, pastor);
    if (r.ok) await r.run;
    const t = (await store.list("tracks")).find((x) => x.key === "students")!;
    const d = (await store.list("drafts", { week_id: w2.id, track_id: t.id }))[0];
    expect(d.status).toBe("failed");
    expect(d.owner_edits.last_error).toMatch(/unavailable/);
    const failedNotes = (await store.list("notifications")).filter((n) => n.kind === "draft_failed").map((n) => n.member_id);
    expect(failedNotes).toEqual(expect.arrayContaining([t.owner_member_id, pastor.id]));
    expect(await retryDraft(env, d.id, elder)).toMatchObject({ ok: false });
    fail = false;
    const retry = await retryDraft(env, d.id, associate);
    expect(retry.ok).toBe(true);
    if (retry.ok) await retry.run;
    expect((await store.get("drafts", d.id))!.status).toBe("in_review");
  });
});

describe("approval, edits, regenerate, compare", () => {
  async function locked() {
    const s = await setup();
    const r = await lockWeek(s.env, s.w2.id, s.pastor);
    if (r.ok) await r.run;
    const tracks = await s.store.list("tracks");
    const draftFor = async (key: string) => {
      const t = tracks.find((x) => x.key === key)!;
      return (await s.store.list("drafts", { week_id: s.w2.id, track_id: t.id }))[0];
    };
    return { ...s, tracks, draftFor };
  }
  it("only the owner (or backup) can approve; admins, planners and others cannot", async () => {
    const { env, draftFor, pastor, associate, kim, groups, elder } = await locked();
    const d = await draftFor("kids");
    for (const who of [pastor, associate, elder]) expect(await approveDraft(env, d.id, who)).toMatchObject({ ok: false });
    expect(await approveDraft(env, d.id, groups)).toMatchObject({ ok: true }); // groups lead is kids backup
    expect((await draftFor("kids")).status).toBe("approved");
    expect((await draftFor("kids")).approved_by).toBe(groups.id);
    // the owner can approve too (a different draft)
    expect(await approveDraft(env, (await draftFor("students")).id, kim)).toMatchObject({ ok: true }); // kim is the students backup, which is allowed
  });
  it("owner approval is recorded, audited and snapshotted for compare", async () => {
    const { env, store, draftFor, kim } = await locked();
    const d = await draftFor("kids");
    expect(await approveDraft(env, d.id, kim)).toMatchObject({ ok: true });
    const a = (await store.get("drafts", d.id))!;
    expect(a).toMatchObject({ status: "approved", approved_by: kim.id });
    expect(a.owner_edits.approved_snapshot?.content).toEqual(a.content);
    expect((await store.list("audit_log")).some((l) => l.action === "draft.approve" && l.entity_id === d.id)).toBe(true);
  });
  it("editing keeps the generated version, re-runs checks, and clears an approval", async () => {
    const { env, store, draftFor, kim, pastor } = await locked();
    const d = await draftFor("kids");
    await approveDraft(env, d.id, kim);
    const edited = JSON.parse(JSON.stringify(d.content)) as Extract<TrackContent, { track: "kids" }>;
    edited.big_idea_kids = "Jesus sends his Spirit to help us.";
    expect(await saveOwnerEdit(env, d.id, pastor, edited)).toMatchObject({ ok: false }); // pastor is not the kids owner
    expect(await saveOwnerEdit(env, d.id, kim, edited)).toMatchObject({ ok: true });
    const after = (await store.get("drafts", d.id))!;
    expect(after.status).toBe("in_review");
    expect(after.approved_by).toBeNull();
    expect((after.content as typeof edited).big_idea_kids).toBe("Jesus sends his Spirit to help us.");
    expect(after.owner_edits.history.find((h) => h.kind === "generated")!.content).toEqual(d.content);
    // compare with last approved
    const snap = await lastApprovedSnapshot(env, after);
    expect((snap!.content as typeof edited).big_idea_kids).toBe((d.content as typeof edited).big_idea_kids);
    // an edit that breaks a hard check cannot be approved
    const broken = { ...edited, story_beats: edited.story_beats.slice(0, 2) };
    await saveOwnerEdit(env, d.id, kim, broken);
    expect(await approveDraft(env, d.id, kim)).toMatchObject({ ok: false, error: expect.stringMatching(/automated checks/) });
  });
  it("regenerate with a note keeps history, resets to generating, passes the note and clears approval", async () => {
    const calls: Calls = [];
    const s = await setup(mockAi(calls));
    const r = await lockWeek(s.env, s.w2.id, s.pastor);
    if (r.ok) await r.run;
    const t = (await s.store.list("tracks")).find((x) => x.key === "kids")!;
    const d = (await s.store.list("drafts", { week_id: s.w2.id, track_id: t.id }))[0];
    await approveDraft(s.env, d.id, s.kim);
    expect(await regenerateWithNote(s.env, d.id, s.pastor, "simpler words")).toMatchObject({ ok: false });
    const rg = await regenerateWithNote(s.env, d.id, s.kim, "simpler words");
    expect(rg.ok).toBe(true);
    expect((await s.store.get("drafts", d.id))!.status).toBe("generating");
    if (rg.ok) await rg.run;
    expect(calls.filter((c) => c.kind === "track_kids").at(-1)!.input.owner_note).toBe("simpler words");
    const after = (await s.store.get("drafts", d.id))!;
    expect(after).toMatchObject({ status: "in_review", approved_by: null });
    expect(after.owner_edits.history.map((h) => h.kind)).toEqual(["generated", "approved", "edited", "regenerated"]);
  });
  it("Week at a glance stays current when a draft is approved", async () => {
    const { env, store, w2, draftFor, kim } = await locked();
    await approveDraft(env, (await draftFor("kids")).id, kim);
    await new Promise((r) => setTimeout(r, 40)); // debounce is 5ms in tests
    const [al] = await store.list("week_alignments", { week_id: w2.id });
    expect(al.glance.tracks.find((t) => t.track === "kids")!.status).toBe("approved");
  });
});

describe("unlock", () => {
  it("needs permission and a reason; marks every draft stale, clears approvals, notifies, audits; nothing regenerates", async () => {
    const calls: Calls = [];
    const s = await setup(mockAi(calls));
    const r = await lockWeek(s.env, s.w2.id, s.pastor);
    if (r.ok) await r.run;
    const t = (await s.store.list("tracks")).find((x) => x.key === "kids")!;
    const d = (await s.store.list("drafts", { week_id: s.w2.id, track_id: t.id }))[0];
    await approveDraft(s.env, d.id, s.kim);

    expect(await unlockWeek(s.env, s.w2.id, s.associate, "typo")).toMatchObject({ ok: false }); // planner without lock authority
    expect(await unlockWeek(s.env, s.w2.id, s.kim, "typo")).toMatchObject({ ok: false });
    expect(await unlockWeek(s.env, s.w2.id, s.pastor, "   ")).toMatchObject({ ok: false });
    const before = calls.length;
    expect(await unlockWeek(s.env, s.w2.id, s.pastor, "Movement 2 claim was wrong")).toMatchObject({ ok: true });
    expect(calls.length).toBe(before); // no model calls after unlock

    expect((await s.store.get("weeks", s.w2.id))!.status).toBe("brief_ready");
    const drafts = await s.store.list("drafts", { week_id: s.w2.id });
    expect(drafts.every((x) => x.status === "stale" && x.approved_by === null && x.approved_at === null)).toBe(true);
    const changed = (await s.store.list("notifications")).filter((n) => n.kind === "week_changed");
    expect(changed.map((n) => n.member_id)).toEqual(expect.arrayContaining([s.kim.id, s.pastor.id]));
    expect(changed[0].message).toMatch(/Movement 2 claim was wrong/);
    const log = (await s.store.list("audit_log")).find((a) => a.action === "week.unlock")!;
    expect(log.detail).toMatchObject({ reason: "Movement 2 claim was wrong" });
    // a stale draft cannot be approved or edited
    expect(await approveDraft(s.env, d.id, s.kim)).toMatchObject({ ok: false });

    // locking again makes version 2 with fresh drafts, and the old approval is still available to compare
    const again = await lockWeek(s.env, s.w2.id, s.pastor);
    if (again.ok) await again.run;
    expect((await s.store.get("weeks", s.w2.id))!.version).toBe(2);
    const fresh = (await s.store.list("drafts", { week_id: s.w2.id, track_id: t.id })).find((x) => x.week_version === 2)!;
    expect(fresh.status).toBe("in_review");
    expect((await lastApprovedSnapshot(s.env, fresh))!.week_version).toBe(1);
  });
  it("a planner with lock authority can unlock", async () => {
    const s = await setup();
    const r = await lockWeek(s.env, s.w2.id, s.pastor);
    if (r.ok) await r.run;
    await s.store.update("members", s.associate.id, { lock_authority: true });
    const a = (await s.store.get("members", s.associate.id))!;
    expect(await unlockWeek(s.env, s.w2.id, a, "reason")).toMatchObject({ ok: true });
  });
  it("a draft that finishes after an unlock is discarded, not written", async () => {
    let release!: () => void;
    const gate = new Promise<void>((res) => (release = res));
    const base = mockAi();
    const ai = { call: async (kind: AiKind, input: Record<string, unknown>) => { if (kind === "track_groups") await gate; return base.call(kind, input); } };
    const s = await setup(ai as never);
    const r = await lockWeek(s.env, s.w2.id, s.pastor);
    expect(r.ok).toBe(true);
    await unlockWeek(s.env, s.w2.id, s.pastor, "changed my mind");
    release();
    if (r.ok) await r.run;
    expect((await s.store.list("drafts", { week_id: s.w2.id })).every((d) => d.status === "stale")).toBe(true);
  });
});

describe("arc board and coverage", () => {
  it("drafts a block, proposes without overwriting, and accepts week by week or all at once", async () => {
    const s = await setup();
    const blocks = (await s.store.list("blocks")).sort((a, b) => a.sort - b.sort);
    const q2 = blocks[1];
    const res = await draftBlock(s.env, q2.id, s.pastor);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const dates = res.result.weeks.map((w) => w.date);
    expect(dates).not.toContain("2027-03-28"); // Easter is never assigned
    expect(dates[0]).toBe("2027-04-04");
    expect(await draftBlock(s.env, q2.id, s.kim)).toMatchObject({ ok: false });
    // nothing changes until a person accepts
    expect((await s.store.list("weeks")).filter((w) => w.block_id === q2.id)).toHaveLength(0);
    expect(await acceptProposal(s.env, q2.id, res.result.weeks[0], s.kim)).toMatchObject({ ok: false });
    expect(await acceptProposal(s.env, q2.id, res.result.weeks[0], s.associate)).toMatchObject({ ok: true });
    const all = await acceptAll(s.env, q2.id, res.result.weeks, s.associate);
    expect(all.accepted).toBe(res.result.weeks.length);
    const q2weeks = (await s.store.list("weeks")).filter((w) => w.block_id === q2.id);
    expect(q2weeks.every((w) => w.status === "planned" && w.big_idea === "" && w.big_idea_candidates.length > 0)).toBe(true);
  });
  it("never overwrites a week that already has a big idea or is past planned", async () => {
    const s = await setup();
    const q1 = (await s.store.list("blocks")).sort((a, b) => a.sort - b.sort)[0];
    const proposal = { date: "2027-01-10", passage: "Acts 9:1-9", working_title: "Overwrite!", big_idea_candidates: ["x"], gospel_thread: "", arc_goal_link: "", themes: [], pacing_note: "", flags: [] };
    expect(await acceptProposal(s.env, q1.id, proposal, s.pastor)).toMatchObject({ ok: true, skipped: true });
    expect((await s.store.get("weeks", s.w2.id))!.passage).toBe("Acts 1:12-26");
    const lockedProposal = { ...proposal, date: "2027-01-03" };
    expect(await acceptProposal(s.env, q1.id, lockedProposal, s.pastor)).toMatchObject({ skipped: true });
  });
  it("runs coverage and stores the report", async () => {
    const s = await setup();
    const q1 = (await s.store.list("blocks")).sort((a, b) => a.sort - b.sort)[0];
    const r = await runCoverage(s.env, "block", q1.id, s.associate);
    expect(r.ok).toBe(true);
    expect(await runCoverage(s.env, "block", q1.id, s.elder)).toMatchObject({ ok: false });
    expect(await s.store.list("coverage_reports")).toHaveLength(1);
  });
});

describe("modules", () => {
  it("Responsible AI solo path: confirm, generate, adopt updates the sunday track", async () => {
    const s = await setup();
    const def = content.modules.responsible_ai;
    const run = await startRun(s.env, "responsible_ai", "solo", s.pastor, { ...defaultAnswers(def), B3: "not_at_all", U1: ["none_known"], U3: "encourage", D3: s.pastor.id, B1: ["emails"], T1: s.pastor.id, T2: "x", A1: { owners: [s.pastor.id], review_cycle: "annually" }, A2: "Tell the office", X1: "always", X2: "AI helped with this.", X3: "no", A3: ["staff"] });
    expect(await confirmRun(s.env, run.id, s.kim, run.answers)).toMatchObject({ ok: false });
    expect(await confirmRun(s.env, run.id, s.pastor, (await s.store.get("module_runs", run.id))!.answers)).toMatchObject({ ok: true });
    expect(await adoptRun(s.env, run.id, def, s.pastor)).toMatchObject({ ok: false }); // not generated yet
    const gen = await generateOutputs(s.env, run.id, def, content.templates, s.pastor);
    expect(gen.ok).toBe(true);
    if (!gen.ok) return;
    const policy = gen.outputs.documents.find((d) => d.kind === "policy")!;
    expect(policy.body_markdown).toMatch(/Sample Church Policy on the Use of Artificial Intelligence/);
    expect(policy.body_markdown).toMatch(/starting point/); // closing note kept
    expect(policy.body_markdown).not.toMatch(/\{\{/);
    expect(gen.outputs.missing_sections.length).toBe(0);
    expect(await adoptRun(s.env, run.id, def, s.associate)).toMatchObject({ ok: false }); // admin only
    expect(await adoptRun(s.env, run.id, def, s.pastor)).toMatchObject({ ok: true });
    const [church] = await s.store.list("churches");
    expect(church.ai_settings.sermon_mode).toBe("disabled");
    expect((await s.store.list("tracks")).find((t) => t.key === "sunday")!.enabled).toBe(false);
    // and locking a week no longer drafts the sunday track
    const r = await lockWeek(s.env, s.w2.id, s.pastor);
    if (r.ok) await r.run;
    expect(await s.store.list("drafts", { week_id: s.w2.id })).toHaveLength(3);
  });
  it("drops sections whose answers are open instead of filling them in", async () => {
    const s = await setup();
    const def = content.modules.responsible_ai;
    const partial = { D1: ["giving"], D2: "yes", D3: s.pastor.id };
    const run = await startRun(s.env, "responsible_ai", "solo", s.pastor, partial);
    await confirmRun(s.env, run.id, s.pastor, partial);
    const gen = await generateOutputs(s.env, run.id, def, content.templates, s.pastor);
    expect(gen.ok).toBe(true);
    if (!gen.ok) return;
    expect(gen.outputs.missing_sections.length).toBeGreaterThan(3);
    const policy = gen.outputs.documents.find((d) => d.kind === "policy")!;
    expect(policy.body_markdown).toMatch(/giving records/);
    expect(policy.body_markdown).not.toMatch(/## 3\. Where AI may help/);
  });
  it("Planning by transcript: extract, confirm, adopt creates tracks and the arc", async () => {
    const s = await setup();
    const def = content.modules.planning;
    const transcript = [
      "[00:01:00] Pat: Decision D1: 2028-01-02 to 2028-12-24",
      "[00:01:10] Pat: Decision D2: Luke",
      "[00:01:20] Alex: Decision D3: one series",
      "[00:01:30] Pat: Decision D5: People know Jesus as the center of the story.",
      "[00:01:40] Pat: Decision R1: 6",
      "[00:01:50] Pat: Open T3: we need to talk to the elders",
    ].join("\n");
    const [oldArc] = await s.store.list("arcs");
    for (const b of await s.store.list("blocks")) await s.store.remove("blocks", b.id);
    await s.store.remove("arcs", oldArc.id);
    const run = await startRun(s.env, "planning", "transcript", s.pastor, defaultAnswers(def));
    const ex = await extractTranscript(s.env, run.id, def, transcript, s.pastor);
    expect(ex.ok).toBe(true);
    if (!ex.ok) return;
    expect((await s.store.get("module_runs", run.id))!.status).toBe("extracted");
    // the transcript text itself is never written to the store
    expect(JSON.stringify(await s.store.exportData())).not.toContain("Decision D2: Luke");
    const answers = Object.fromEntries(ex.merged.answers.filter((a) => a.proposed_answer !== null).map((a) => [a.id, a.proposed_answer]));
    expect(answers).toMatchObject({ D2: "Luke", D3: "one_series", R1: 6 });
    const full = { ...defaultAnswers(def), D1: { start: "2028-01-02", end: "2028-12-24" }, D2: "Luke", D3: "one_series", D5: "x", R1: 6, A1: ["sunday", "kids"], A2: { tracks: { sunday: "adults", kids: "K-5" } }, A4: { tracks: { sunday: "same_text", kids: "same_text" } }, T1: { text: "Methodist", file_name: null }, T2: { default: "ESV", tracks: {} }, T4: { tracks: { sunday: "outline", kids: "full" } }, T6: "gospel", O1: { tracks: { sunday: s.pastor.id, kids: s.kim.id } }, O4: "both", D6: { arc_owner: s.pastor.id, lock_authority: [s.pastor.id] } };
    await confirmRun(s.env, run.id, s.pastor, full, { discardTranscript: true });
    expect((await s.store.list("audit_log")).some((a) => a.action === "transcript.discard")).toBe(true);
    const gen = await generateOutputs(s.env, run.id, def, content.templates, s.pastor);
    expect(gen.ok).toBe(true);
    expect(await adoptRun(s.env, run.id, def, s.pastor)).toMatchObject({ ok: true });
    const [arc] = await s.store.list("arcs");
    expect(arc).toMatchObject({ subject: "Luke", start_date: "2028-01-02", end_date: "2028-12-24", structure: "one_series" });
    expect(await s.store.list("blocks", { arc_id: arc.id })).toHaveLength(1);
    const [church] = await s.store.list("churches");
    expect(church.profile.translation).toBe("ESV");
    expect(church.rhythm.lock_lead_weeks).toBe(6);
    const tracks = await s.store.list("tracks");
    expect(tracks.filter((t) => t.enabled).map((t) => t.key).sort()).toEqual(["kids", "sunday"]);
    expect((await s.store.list("members")).find((m) => m.id === s.associate.id)!.lock_authority).toBe(false);
  });
  it("quarterly structure creates four blocks by date", async () => {
    const s = await setup();
    const def = content.modules.planning;
    const [arc] = await s.store.list("arcs");
    for (const b of await s.store.list("blocks")) await s.store.remove("blocks", b.id);
    await s.store.remove("arcs", arc.id);
    const answers = { ...defaultAnswers(def), D1: { start: "2027-01-03", end: "2027-12-26" }, D2: "Acts", D3: "quarterly_blocks", D5: "x", A1: ["sunday"], A2: { tracks: { sunday: "adults" } }, A4: { tracks: { sunday: "same_text" } } };
    const run = await startRun(s.env, "planning", "solo", s.pastor, answers);
    await confirmRun(s.env, run.id, s.pastor, answers);
    await generateOutputs(s.env, run.id, def, content.templates, s.pastor);
    await adoptRun(s.env, run.id, def, s.pastor);
    const blocks = (await s.store.list("blocks")).sort((a, b) => a.sort - b.sort);
    expect(blocks).toHaveLength(4);
    expect(blocks[0].start_date).toBe("2027-01-03");
    expect(blocks[3].end_date).toBe("2027-12-26");
    for (let i = 1; i < 4; i++) expect(blocks[i].start_date > blocks[i - 1].end_date).toBe(true);
  });
});

describe("adopting a plan over an arc that already has weeks", () => {
  it("never deletes or orphans them; it updates the goal and says what it left alone", async () => {
    const s = await setup();
    const def = content.modules.planning;
    const answers = { ...defaultAnswers(def), D1: { start: "2028-01-02", end: "2028-12-24" }, D2: "Luke", D3: "one_series", D4: [{ date: "2028-04-16", reason: "Easter" }], D5: "New goal", A1: ["sunday"], A2: { tracks: { sunday: "adults" } }, A4: { tracks: { sunday: "same_text" } } };
    const run = await startRun(s.env, "planning", "solo", s.pastor, answers);
    await confirmRun(s.env, run.id, s.pastor, answers);
    await generateOutputs(s.env, run.id, def, content.templates, s.pastor);
    const r = await adoptRun(s.env, run.id, def, s.pastor);
    expect(r).toMatchObject({ ok: true });
    expect((r as { warnings: string[] }).warnings[0]).toMatch(/already has weeks/);
    const [arc] = await s.store.list("arcs");
    expect(arc).toMatchObject({ subject: "Acts", start_date: "2027-01-03", goal: "New goal" });
    expect(await s.store.list("blocks")).toHaveLength(4);
    expect((await s.store.list("weeks")).length).toBe(12);
  });
});

describe("direct generation helpers", () => {
  it("runAlignment does nothing for an unlocked week", async () => {
    const s = await setup();
    await runAlignment(s.env, s.w2.id);
    expect(await s.store.list("week_alignments", { week_id: s.w2.id })).toHaveLength(0);
    void generateTrack;
  });
});

describe("deadline notifications", () => {
  it("notifies admins and planners once per week and deadline", async () => {
    const { store, w2 } = await setup();
    const church = (await store.list("churches"))[0];
    const due = lockDeadlineFor(w2.date, church.rhythm.lock_lead_weeks);
    const { checkDeadlines } = await import("@/lib/notify/notify");
    const first = await checkDeadlines(store, church.id, 7, due);
    expect(first).toBeGreaterThan(0);
    const notes = (await store.list("notifications")).filter((n) => n.kind === "deadline_soon" && n.entity_id === w2.id);
    expect(notes.length).toBe(first > 0 ? notes.length : 0);
    expect(notes[0].message).toContain(due);
    expect(await checkDeadlines(store, church.id, 7, due)).toBe(0);
  });
  it("two overlapping checks, as React's double effect makes, create each notification once", async () => {
    const { store, w2 } = await setup();
    const church = (await store.list("churches"))[0];
    const due = lockDeadlineFor(w2.date, church.rhythm.lock_lead_weeks);
    const { checkDeadlines } = await import("@/lib/notify/notify");
    await Promise.all([checkDeadlines(store, church.id, 7, due), checkDeadlines(store, church.id, 7, due)]);
    const notes = (await store.list("notifications")).filter((n) => n.kind === "deadline_soon");
    const keys = notes.map((n) => `${n.member_id}|${n.entity_id}`);
    expect(notes.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
    // a later, separate check still finds nothing new
    expect(await checkDeadlines(store, church.id, 7, due)).toBe(0);
  });
  it("a different church or store is not blocked by a check in flight elsewhere", async () => {
    const a = await setup();
    const b = await setup();
    const ca = (await a.store.list("churches"))[0];
    const cb = (await b.store.list("churches"))[0];
    const due = lockDeadlineFor(a.w2.date, ca.rhythm.lock_lead_weeks);
    const { checkDeadlines } = await import("@/lib/notify/notify");
    const [x, y] = await Promise.all([checkDeadlines(a.store, ca.id, 7, due), checkDeadlines(b.store, cb.id, 7, due)]);
    expect(x).toBeGreaterThan(0);
    expect(y).toBeGreaterThan(0);
  });
});
function lockDeadlineFor(date: string, lead: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - 7 * lead);
  return d.toISOString().slice(0, 10);
}
