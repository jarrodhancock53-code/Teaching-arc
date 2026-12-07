import { describe, expect, it, vi, afterEach } from "vitest";
import { draftBlock, partWindow } from "@/lib/pipeline/arc";
import { runCoverage } from "@/lib/pipeline/arc";
import { nonJsonError } from "@/lib/ai/client";
import type { AiKind } from "@/lib/schemas/ai";
import { freshEnv, mockAi, type Calls } from "./helpers";

/** A block with 14 Sundays (2027-04-04 to 2027-07-04), one of them an interruption, so 13 are open. */
async function bigBlock(ai = mockAi()) {
  const f = await freshEnv(ai);
  const [arc] = await f.store.list("arcs");
  await f.store.update("arcs", arc.id, { interruptions: [...arc.interruptions, { date: "2027-05-30", reason: "Memorial Day weekend" }] });
  const block = await f.store.insert("blocks", { church_id: arc.church_id, arc_id: arc.id, name: "Big block", start_date: "2027-04-04", end_date: "2027-07-04", passage_range: "Acts 1-28", theme: "Witness", sort: 9 });
  const pastor = await f.member("Pastor");
  return { ...f, block, pastor, arc };
}
const arcCalls = (calls: Calls) => calls.filter((c) => c.kind === "arc_draft");

describe("chunked block draft", () => {
  it("sizes parts at 4 to 6 weeks with no tiny tail", () => {
    expect([6, 5, 12, 13, 4, 2].map(partWindow)).toEqual([6, 5, 6, 6, 4, 2]);
    expect(partWindow(7)).toBe(5);
  });

  it("13 Sundays take about 3 calls, skip interruption dates and never repeat a passage", async () => {
    const calls: Calls = [];
    const s = await bigBlock(mockAi(calls));
    const res = await draftBlock(s.env, s.block.id, s.pastor);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.complete).toBe(true);
    const n = arcCalls(calls).length;
    expect(n).toBe(3);
    const dates = res.result.weeks.map((w) => w.date);
    expect(dates).toHaveLength(13);
    expect(dates).not.toContain("2027-05-30");
    expect([...dates].sort()).toEqual(dates);
    expect(new Set(dates).size).toBe(13);
    const passages = res.result.weeks.map((w) => w.passage);
    expect(new Set(passages).size).toBe(passages.length);
    // each part is offered 6 Sundays at most, one after another
    for (const c of arcCalls(calls)) expect((c.input.available_sundays as string[]).length).toBeLessThanOrEqual(6);
    // nothing is listed as skipped if a later part assigned it
    for (const sk of res.result.skipped_passages) expect(passages).not.toContain(sk.ref);
    const [row] = await s.store.list("arc_drafts", { block_id: s.block.id });
    expect(row.progress).toMatchObject({ total: 13, complete: true, error: null });
    expect(row.progress!.parts).toEqual([{ from: 1, to: 6 }, { from: 7, to: 11 }, { from: 12, to: 13 }]);
  });

  it("tells each part where it is, what came before, and not to repeat it", async () => {
    const calls: Calls = [];
    const s = await bigBlock(mockAi(calls));
    await draftBlock(s.env, s.block.id, s.pastor);
    const [c1, c2, c3] = arcCalls(calls);
    const p = (c: Calls[number]) => c.input.part as { position: string; previous_last_passage: string | null; earlier_weeks: { passage: string; working_title: string; big_idea_candidates: string[] }[]; arc_goal: string; block_theme: string; last_part: boolean; instructions: string };
    expect(p(c1).position).toBe("weeks 1 to 6 of 13");
    expect(p(c1).previous_last_passage).toBeNull();
    expect(p(c1).earlier_weeks).toEqual([]);
    expect(p(c2).position).toBe("weeks 7 to 11 of 13");
    expect(p(c2).earlier_weeks).toHaveLength(6);
    expect(p(c2).previous_last_passage).toBe(p(c2).earlier_weeks[5].passage);
    expect(p(c2).earlier_weeks[0]).toHaveProperty("working_title");
    expect(p(c2).earlier_weeks[0]).toHaveProperty("big_idea_candidates");
    expect(p(c2).block_theme).toBe("Witness");
    expect(p(c2).arc_goal).toBeTruthy();
    expect(p(c2).instructions).toMatch(/Do not repeat/);
    expect(c2.input.must_skip).toEqual(expect.arrayContaining(p(c2).earlier_weeks.map((w) => w.passage)));
    expect(p(c3).earlier_weeks).toHaveLength(11);
    expect(p(c1).last_part).toBe(false);
    expect(p(c3).last_part).toBe(true);
    expect(c2.input.interruption_dates).toContain("2027-05-30");
  });

  it("reports progress as each part starts", async () => {
    const s = await bigBlock();
    const seen: string[] = [];
    await draftBlock(s.env, s.block.id, s.pastor, { onProgress: (e) => seen.push(`${e.done.length}:${e.current!.from}-${e.current!.to}/${e.total}`) });
    expect(seen).toEqual(["0:1-6/13", "1:7-11/13", "2:12-13/13"]);
  });

  it("a failed part keeps the finished ones, and a retry redoes only the failed part and what follows", async () => {
    const calls: Calls = [];
    const s = await bigBlock(mockAi(calls, (kind, _i, n) => (kind === "arc_draft" && n === 2 ? new Error("model unavailable") : undefined)));
    const res = await draftBlock(s.env, s.block.id, s.pastor);
    expect(res).toMatchObject({ ok: true, complete: false });
    if (!res.ok) return;
    expect(res.error).toContain("Weeks 7 to 11");
    expect(res.result.weeks).toHaveLength(6);
    const [row] = await s.store.list("arc_drafts", { block_id: s.block.id });
    expect(row.result.weeks).toHaveLength(6);
    expect(row.progress).toMatchObject({ complete: false, remaining: expect.any(Array) });
    expect(row.progress!.error).toContain("model unavailable");
    // coverage still works on what exists, but the UI holds it back until the draft is finished
    const before = arcCalls(calls).length; // 2: one done, one failed
    expect(before).toBe(2);
    const retry = await draftBlock(s.env, s.block.id, s.pastor, { resume: true });
    expect(retry).toMatchObject({ ok: true, complete: true });
    if (!retry.ok) return;
    expect(arcCalls(calls).length).toBe(4); // the failed part and the last one, not part 1 again
    expect(retry.result.weeks).toHaveLength(13);
    const passages = retry.result.weeks.map((w) => w.passage);
    expect(new Set(passages).size).toBe(13);
    expect(retry.result.weeks.slice(0, 6).map((w) => w.passage)).toEqual(res.result.weeks.map((w) => w.passage));
    const [done] = await s.store.list("arc_drafts", { block_id: s.block.id });
    expect(done.progress).toMatchObject({ complete: true, error: null });
    expect((await runCoverage(s.env, "block", s.block.id, s.pastor)).ok).toBe(true);
  });

  it("if the first part fails nothing is saved and an earlier proposal is left alone", async () => {
    const s = await bigBlock(mockAi([], (kind) => (kind === "arc_draft" ? new Error("down") : undefined)));
    expect(await draftBlock(s.env, s.block.id, s.pastor)).toMatchObject({ ok: false, error: expect.stringContaining("Weeks 1 to 6") });
    expect(await s.store.list("arc_drafts", { block_id: s.block.id })).toHaveLength(0);
    expect(await draftBlock(s.env, s.block.id, s.pastor, { resume: true })).toMatchObject({ ok: false });
  });

  it("ends cleanly when the passage range runs out before the Sundays do", async () => {
    const s = await bigBlock();
    await s.store.update("blocks", s.block.id, { passage_range: "Acts 1-2" });
    const res = await draftBlock(s.env, s.block.id, s.pastor);
    expect(res).toMatchObject({ ok: true, complete: true });
    if (!res.ok) return;
    expect(res.result.weeks).toHaveLength(5);
    expect(res.result.block_summary).toMatch(/passage range ended with \d+ Sundays? still open/);
    const [row] = await s.store.list("arc_drafts", { block_id: s.block.id });
    expect(row.progress).toMatchObject({ complete: true, error: null });
  });

  it("drops a week that repeats a passage already drafted", async () => {
    const s = await bigBlock(
      mockAi([], (kind, input, n) => {
        if (kind !== "arc_draft" || n !== 2) return undefined;
        const part = input.part as { earlier_weeks: { passage: string }[] };
        const sundays = input.available_sundays as string[];
        return { block: "Big block", weeks: [{ date: sundays[0], passage: part.earlier_weeks[0].passage, working_title: "again", big_idea_candidates: [], gospel_thread: "", arc_goal_link: "", themes: [], pacing_note: "", flags: [] }], skipped_passages: [], block_summary: "" };
      }),
    );
    const res = await draftBlock(s.env, s.block.id, s.pastor);
    expect(res).toMatchObject({ ok: true, complete: false });
    if (res.ok) expect(res.result.weeks.map((w) => w.passage)).toHaveLength(6);
  });

  it("keeps weeks that already have a big idea out of the draft", async () => {
    const calls: Calls = [];
    const s = await bigBlock(mockAi(calls));
    await s.store.insert("weeks", { church_id: s.arc.church_id, block_id: s.block.id, date: "2027-04-11", passage: "Acts 1:1-11", working_title: "", big_idea: "Already set", big_idea_candidates: [], movements: [], gospel_moment: "", gospel_thread: "", application: "", hard_question: "", themes: [], preacher_notes: "", status: "planned", version: 0, locked_by: null, locked_at: null });
    const res = await draftBlock(s.env, s.block.id, s.pastor);
    expect(res.ok && res.result.weeks.map((w) => w.date)).not.toContain("2027-04-11");
    expect(arcCalls(calls)[0].input.must_skip).toContain("Acts 1:1-11");
  });
});

describe("client error messages", () => {
  it("names the status and Vercel code instead of 'unreadable response'", () => {
    expect(nonJsonError(504, "An error occurred with your deployment\n\nFUNCTION_INVOCATION_TIMEOUT")).toMatch(/504.*FUNCTION_INVOCATION_TIMEOUT|took too long.*504/s);
    expect(nonJsonError(502, "<html>Bad gateway</html>")).toContain("502");
    expect(nonJsonError(500, "")).toContain("500");
  });
});

describe("call limits (real-key path, SDK mocked)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.doUnmock("@anthropic-ai/sdk");
  });
  async function load(create: (args: Record<string, unknown>, n: number) => unknown) {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("MOCK_AI", "0");
    const seen: Record<string, unknown>[] = [];
    vi.doMock("@anthropic-ai/sdk", () => ({
      default: class {
        messages = { create: async (args: Record<string, unknown>) => { seen.push(args); const r = create(args, seen.length); if (r instanceof Error) throw r; return r; } };
      },
    }));
    const mod = await import("@/lib/ai/call");
    return { ...mod, seen };
  }
  const reply = (text: string, stop_reason = "end_turn") => ({ content: [{ type: "text", text }], stop_reason, usage: { input_tokens: 10, output_tokens: 20 } });
  const input = { profile: {}, arc: { goal: "g" }, block: { name: "b", passage_range: "Acts 1-2" }, available_sundays: ["2027-04-04"], interruption_dates: [], must_include: [], must_skip: [] };

  it("uses 16000 output tokens for arc_draft and coverage_check, 8192 for the rest", async () => {
    const { maxTokensFor } = await load(() => reply("{}"));
    expect(maxTokensFor("arc_draft")).toBe(16000);
    expect(maxTokensFor("coverage_check")).toBe(16000);
    for (const k of ["track_sunday", "second_pass_review", "alignment_check", "module_generate", "transcript_extract"] as AiKind[]) expect(maxTokensFor(k)).toBe(8192);
  });

  it("sends the per-kind max_tokens", async () => {
    const { callModel, seen } = await load(() => reply('{"block":"b","weeks":[],"skipped_passages":[],"block_summary":""}'));
    expect((await callModel("arc_draft", input)).ok).toBe(true);
    expect(seen[0].max_tokens).toBe(16000);
  });

  it("does not retry a reply cut off at max_tokens, and says so", async () => {
    const { callModel, seen } = await load(() => reply('{"block":"b","weeks":[', "max_tokens"));
    const res = await callModel("arc_draft", input);
    expect(seen).toHaveLength(1);
    expect(res).toMatchObject({ ok: false, error: expect.stringContaining("The reply was cut off") });
    expect(res.meta.attempts).toBe(1);
  });

  it("still retries an invalid reply", async () => {
    const { callModel, seen } = await load((_a, n) => (n === 1 ? reply("not json") : reply('{"block":"b","weeks":[],"skipped_passages":[],"block_summary":""}')));
    expect((await callModel("arc_draft", input)).ok).toBe(true);
    expect(seen).toHaveLength(2);
  });

  it("stops retrying once the time budget would be exceeded", async () => {
    vi.stubEnv("AI_TIME_BUDGET_MS", "50");
    const { callModel, seen } = await load(() => { const t = Date.now(); while (Date.now() - t < 60); return reply("not json"); });
    const res = await callModel("arc_draft", input);
    expect(seen).toHaveLength(1);
    expect(res).toMatchObject({ ok: false, error: expect.stringMatching(/Stopped retrying.*time limit/) });
  });

  it("reads the budget from AI_TIME_BUDGET_MS and defaults to 120 seconds", async () => {
    const { timeBudgetMs } = await load(() => reply("{}"));
    expect(timeBudgetMs()).toBe(120_000);
    vi.stubEnv("AI_TIME_BUDGET_MS", "5000");
    expect(timeBudgetMs()).toBe(5000);
  });
});
