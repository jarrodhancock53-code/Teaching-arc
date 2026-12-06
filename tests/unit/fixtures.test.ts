import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { FIXTURES, buildMock } from "@/lib/ai/mock";
import { SCHEMAS, PROMPT_FILES, AI_KINDS } from "@/lib/schemas/ai";
import { runChecks } from "@/lib/checks/checks";
import type { TrackContent } from "@/lib/schemas/ai";
import { fillPlaceholders, loadPrompt, loadSharedSystem } from "@/lib/ai/prompts";
import { parseReply } from "@/lib/ai/call";
import { content } from "./helpers";

const brief = content.evalInput.week;
const trackInput = (key: string, week = brief, sermon: string | null = "outline") => ({
  profile: content.evalInput.profile, church: content.evalInput.church, week,
  track: { ...content.evalInput.tracks.find((t) => t.key === key), sermon_mode: key === "sunday" ? sermon : null },
});

describe("mock fixtures (12.2)", () => {
  it("every fixture validates against its schema", () => {
    expect(() => SCHEMAS.track_sunday.parse(FIXTURES.track_sunday)).not.toThrow();
    expect(() => SCHEMAS.track_kids.parse(FIXTURES.track_kids)).not.toThrow();
    expect(() => SCHEMAS.track_students.parse(FIXTURES.track_students)).not.toThrow();
    expect(() => SCHEMAS.track_groups.parse(FIXTURES.track_groups)).not.toThrow();
    expect(() => SCHEMAS.second_pass_review.parse(FIXTURES.second_pass_review_ready)).not.toThrow();
    expect(() => SCHEMAS.second_pass_review.parse(FIXTURES.second_pass_review_kids)).not.toThrow();
    expect(() => SCHEMAS.alignment_check.parse(FIXTURES.alignment_check)).not.toThrow();
    expect(() => SCHEMAS.eval_judge.parse(FIXTURES.eval_judge)).not.toThrow();
    expect(() => SCHEMAS.arc_draft.parse(FIXTURES.arc_draft)).not.toThrow();
    expect(() => SCHEMAS.coverage_check.parse(FIXTURES.coverage_check)).not.toThrow();
    expect(() => SCHEMAS.transcript_extract.parse(FIXTURES.transcript_extract)).not.toThrow();
    expect(() => SCHEMAS.module_generate.parse(FIXTURES.module_generate)).not.toThrow();
  });
  it("track fixtures pass the automated checks in the mode they were built for", () => {
    for (const k of ["sunday", "kids", "students", "groups"] as const) {
      const out = buildMock(`track_${k}`, trackInput(k)) as TrackContent;
      const r = runChecks(out, { passage: "Acts 1:1-11", mode: k === "sunday" ? "outline" : null, briefMovements: brief.movements });
      expect(r.filter((c) => !c.ok)).toEqual([]);
    }
  });
  it("research_only sunday returns a null outline", () => {
    const out = buildMock("track_sunday", trackInput("sunday", brief, "research_only")) as TrackContent;
    expect(out).toMatchObject({ mode: "research_only", outline: null });
    expect(runChecks(out, { passage: "Acts 1:1-11", mode: "research_only", briefMovements: brief.movements }).filter((c) => !c.ok)).toEqual([]);
  });
  it("matches the benchmark's key facts", () => {
    const kids = FIXTURES.track_kids;
    expect(kids.big_idea_kids.split(" ")).toHaveLength(11);
    expect(kids.memory_verse_ref).toBe("Acts 1:8");
    expect(kids.story_beats).toHaveLength(7);
    expect(FIXTURES.track_sunday.outline!.title_options).toEqual(["Not Alone, Not Done", "Stop Looking Up"]);
    expect(FIXTURES.track_groups.observation.length + FIXTURES.track_groups.interpretation.length + FIXTURES.track_groups.application.length).toBe(6);
  });
  it("for any other week mock mode builds drafts that pass the schema and the checks", () => {
    const week = {
      ...brief, passage: "Acts 1:12-26", big_idea: "God's people wait together in prayer, and he gives them the witnesses the mission needs.",
      movements: [{ claim: "Wait in prayer.", ref: "Acts 1:12-14" }, { claim: "Scripture shapes the choice.", ref: "Acts 1:15-20" }, { claim: "A witness is chosen.", ref: "Acts 1:21-26" }],
    };
    for (const k of ["sunday", "kids", "students", "groups"] as const) {
      const out = buildMock(`track_${k}`, trackInput(k, week)) as TrackContent;
      expect(() => SCHEMAS[`track_${k}` as const].parse(out)).not.toThrow();
      expect(runChecks(out, { passage: "Acts 1:12-26", mode: k === "sunday" ? "outline" : null, briefMovements: week.movements }).filter((c) => !c.ok)).toEqual([]);
    }
    // two-movement briefs still give the kids track 5 to 8 beats
    const two = { ...week, movements: week.movements.slice(0, 2).map((m, i) => ({ ...m, ref: i ? "Acts 1:15-26" : "Acts 1:12-14" })) };
    const kids = buildMock("track_kids", trackInput("kids", two)) as { story_beats: unknown[] };
    expect(kids.story_beats.length).toBeGreaterThanOrEqual(5);
  });
  it("mock transcript extraction reads spoken decision markers", () => {
    const out = buildMock("transcript_extract", {
      module: "planning",
      questions: content.modules.planning.questions.map((q) => ({ id: q.id, type: q.type, text: q.text, options: q.options ?? null })),
      transcript: "[00:01:10] Pat: Decision D2: Acts\n[00:01:30] Alex: Decision D3: quarterly blocks\n[00:02:00] Pat: Open D5: we need more time\n[00:02:30] Sam: Dissent on D3: I would rather do one series\n[00:03:00] Pat: Decision R1: 6 weeks\nAlex: my cousin's surgery went well",
    }) as { answers: { id: string; status: string; proposed_answer: unknown }[]; excluded_segments: unknown[] };
    expect(() => SCHEMAS.transcript_extract.parse(out)).not.toThrow();
    const get = (id: string) => out.answers.find((a) => a.id === id)!;
    expect(get("D2")).toMatchObject({ status: "decided", proposed_answer: "Acts" });
    expect(get("D3")).toMatchObject({ status: "decided", proposed_answer: "quarterly_blocks" });
    expect(get("D5")).toMatchObject({ status: "open", proposed_answer: null });
    expect(get("R1")).toMatchObject({ proposed_answer: 6 });
    expect(get("T3")).toMatchObject({ status: "not_discussed", proposed_answer: null });
    expect(out.excluded_segments).toHaveLength(1);
  });
});

describe("prompt loading (rule 1: content files are the source of truth)", () => {
  it("loads every prompt file from disk and never alters it", () => {
    for (const kind of AI_KINDS) {
      const file = path.join(process.cwd(), "prompts", PROMPT_FILES[kind]);
      expect(loadPrompt(kind)).toBe(fs.readFileSync(file, "utf8"));
    }
    expect(loadSharedSystem()).toBe(fs.readFileSync("prompts/shared_system.txt", "utf8"));
  });
  it("fills {{a.b}} placeholders by dotted lookup, rendering missing values empty", () => {
    const missing: string[] = [];
    const out = fillPlaceholders("Kids {{track.age_range}} on {{week.passage}} {{nope.x}}", { track: { age_range: "K-5" }, week: { passage: "Acts 1:1-11" } }, (k) => missing.push(k));
    expect(out).toBe("Kids K-5 on Acts 1:1-11 ");
    expect(missing).toEqual(["nope.x"]);
  });
});

describe("reply parsing in the call wrapper", () => {
  it("strips code fences and validates", () => {
    const r = parseReply("track_kids", "```json\n" + JSON.stringify(FIXTURES.track_kids) + "\n```");
    expect(r.ok).toBe(true);
  });
  it("reports schema failures so the wrapper can retry", () => {
    const r = parseReply("track_kids", JSON.stringify({ ...FIXTURES.track_kids, story_beats: "nope" }));
    expect(r).toMatchObject({ ok: false });
    expect((r as { error: string }).error).toMatch(/story_beats/);
    expect(parseReply("track_kids", "not json at all")).toMatchObject({ ok: false });
  });
  it("returns an {error} reply as a typed input error, not a retry", () => {
    expect(parseReply("track_kids", '{"error": "the passage is missing"}')).toMatchObject({ ok: false, inputError: "the passage is missing" });
  });
});
