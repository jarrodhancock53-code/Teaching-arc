import { describe, expect, it } from "vitest";
import { FIXTURES } from "@/lib/ai/mock";
import { flags, hardFails, runChecks, type CheckContext } from "@/lib/checks/checks";
import { briefProblems } from "@/lib/checks/brief";
import type { TrackContent } from "@/lib/schemas/ai";
import { content } from "./helpers";

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const brief = content.evalInput.week;
const ctxFor = (mode: CheckContext["mode"] = "outline"): CheckContext => ({ passage: "Acts 1:1-11", mode, briefMovements: brief.movements });
const ids = (c: TrackContent, ctx = ctxFor()) => runChecks(c, ctx).filter((r) => !r.ok).map((r) => r.id);
const kids = () => clone(FIXTURES.track_kids) as unknown as Extract<TrackContent, { track: "kids" }>;
const sunday = () => clone(FIXTURES.track_sunday) as unknown as Extract<TrackContent, { track: "sunday" }>;
const students = () => clone(FIXTURES.track_students) as unknown as Extract<TrackContent, { track: "students" }>;
const groups = () => clone(FIXTURES.track_groups) as unknown as Extract<TrackContent, { track: "groups" }>;

describe("automated checks", () => {
  it("all four benchmark fixtures pass every check", () => {
    for (const c of [sunday(), kids(), students(), groups()]) {
      expect(runChecks(c as TrackContent, ctxFor(c.track === "sunday" ? "outline" : null)).filter((r) => !r.ok)).toEqual([]);
    }
  });
  it("scripture range: allows 2 outside references, fails on 3", () => {
    const k = kids();
    k.leader_notes.push("See John 3:16 and Romans 8:28.");
    expect(ids(k)).not.toContain("scripture_range");
    k.leader_notes.push("Also Genesis 1:1.");
    expect(ids(k)).toContain("scripture_range");
    expect(hardFails(runChecks(k, ctxFor(null))).map((r) => r.id)).toContain("scripture_range");
  });
  it("scripture range: other chapters of the same book count as outside, other verses of the chapter do not", () => {
    const k = kids();
    k.leader_notes.push("Compare Acts 1:12 and Acts 1:26.", "Then Acts 2:1, Acts 3:1 and Acts 4:1.");
    expect(ids(k)).toContain("scripture_range");
    const ok = kids();
    ok.leader_notes.push("Compare Acts 1:12 and Acts 1:26 and (1:15).");
    expect(ids(ok)).not.toContain("scripture_range");
  });
  it("flags quoted Scripture over 25 words next to a reference", () => {
    const k = kids();
    const long = Array.from({ length: 30 }, (_, i) => `word${i}`).join(" ");
    k.leader_notes.push(`Acts 1:8 says "${long}"`);
    const r = runChecks(k, ctxFor(null));
    expect(flags(r).map((x) => x.id)).toContain("long_quote");
    expect(hardFails(r).map((x) => x.id)).not.toContain("long_quote");
    const short = kids();
    short.leader_notes.push(`Acts 1:8 says "you will be my witnesses"`);
    expect(ids(short, ctxFor(null))).not.toContain("long_quote");
  });
  it("gospel moment must be non-empty", () => {
    const k = kids();
    k.gospel_moment = "  ";
    expect(ids(k)).toContain("gospel_moment");
  });
  it("kids big idea 12 words or fewer", () => {
    const k = kids();
    k.big_idea_kids = "Jesus promised his Spirit and then gave all of us a really big job to do";
    expect(ids(k)).toContain("kids_big_idea");
  });
  it("kids story beats 5 to 8", () => {
    const k = kids();
    k.story_beats = k.story_beats.slice(0, 4);
    expect(ids(k)).toContain("kids_beats");
    k.story_beats = [...kids().story_beats, ...kids().story_beats];
    expect(ids(k)).toContain("kids_beats");
  });
  it("group questions total 4 to 6", () => {
    const g = groups();
    g.application.push("one more", "and another");
    expect(ids(g)).toContain("group_questions");
    const few = groups();
    few.observation = [];
    few.interpretation = [];
    expect(ids(few)).toContain("group_questions");
  });
  it("students group questions exactly 5", () => {
    const s = students();
    s.group_questions.pop();
    expect(ids(s)).toContain("student_questions");
  });
  it("sunday outline movements must equal the brief in count and order", () => {
    const s = sunday();
    s.outline!.movements.reverse();
    expect(ids(s)).toContain("sunday_movements");
    const missing = sunday();
    missing.outline!.movements.pop();
    expect(ids(missing)).toContain("sunday_movements");
  });
  it("sunday outline must be null in research_only mode", () => {
    const s = sunday();
    expect(ids(s, ctxFor("research_only"))).toContain("sunday_null_outline");
    s.outline = null;
    s.mode = "research_only";
    expect(ids(s, ctxFor("research_only"))).toEqual([]);
  });
  it("sunday notes over 25 words are flagged", () => {
    const s = sunday();
    s.background.push(Array.from({ length: 26 }, () => "w").join(" "));
    expect(flags(runChecks(s, ctxFor())).map((x) => x.id)).toContain("note_length");
  });
});

describe("brief standard", () => {
  const ok = { passage: "Acts 1:12-26", big_idea: "A short idea.", movements: [{ claim: "a", ref: "Acts 1:12-14" }, { claim: "b", ref: "Acts 1:15-26" }], gospel_moment: "g", application: "a" };
  it("passes a complete brief", () => expect(briefProblems(ok)).toEqual([]));
  it("requires a valid passage", () => expect(briefProblems({ ...ok, passage: "nonsense" })[0]).toMatch(/Passage/));
  it("limits the big idea to 25 words", () => expect(briefProblems({ ...ok, big_idea: Array.from({ length: 26 }, () => "w").join(" ") }).join()).toMatch(/26 words/));
  it("needs 2 to 4 movements, each inside the passage", () => {
    expect(briefProblems({ ...ok, movements: ok.movements.slice(0, 1) }).join()).toMatch(/2 to 4/);
    expect(briefProblems({ ...ok, movements: [...ok.movements, ...ok.movements, ...ok.movements] }).join()).toMatch(/2 to 4/);
    expect(briefProblems({ ...ok, movements: [{ claim: "a", ref: "Acts 2:1-4" }, ok.movements[1]] }).join()).toMatch(/outside/);
    expect(briefProblems({ ...ok, movements: [{ claim: "", ref: "Acts 1:12-14" }, ok.movements[1]] }).join()).toMatch(/claim/);
  });
  it("needs gospel moment and application", () => {
    expect(briefProblems({ ...ok, gospel_moment: " " }).join()).toMatch(/Gospel/);
    expect(briefProblems({ ...ok, application: "" }).join()).toMatch(/Application/);
  });
});
