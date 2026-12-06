import { describe, expect, it } from "vitest";
import { defaultAnswers, isAnswered, partProgress, requiredMissing, selectedTracks, sermonModeFromB3, t4Prefill } from "@/lib/modules/engine";
import { buildFeeds } from "@/lib/modules/feeds";
import { content } from "./helpers";

const rai = content.modules.responsible_ai;
const planning = content.modules.planning;
const q = (def: typeof rai, id: string) => def.questions.find((x) => x.id === id)!;

describe("questionnaire engine", () => {
  it("both module files load with every question type the engine handles", () => {
    const types = new Set([...rai.questions, ...planning.questions].map((x) => x.type));
    expect([...types].sort()).toEqual(["choice", "date_range", "list", "long", "multi", "number", "per_track", "person", "person_list", "person_multi", "short", "short_upload"]);
  });
  it("options marked default arrive pre-selected", () => {
    const d = defaultAnswers(rai);
    expect(d["D1"]).toEqual(["prayer_requests", "care_notes", "giving", "children", "member_contacts", "personnel"]);
    expect(d["D2"]).toBe("yes");
    expect(d["B3"]).toBe("research_only");
    expect(d["B4"]).toBe("no");
    expect(d["U3"]).toBeUndefined();
    expect(defaultAnswers(planning)["R1"]).toBe(4);
  });
  it("required questions gate Submit", () => {
    const answers = defaultAnswers(rai);
    const missing = requiredMissing(rai, answers).map((x) => x.id);
    expect(missing).toContain("U1");
    expect(missing).toContain("D3");
    expect(missing).not.toContain("D1"); // pre-selected default counts as an answer
    expect(requiredMissing(rai, { ...answers, U1: ["none_known"], U3: "encourage", D3: "m1", B1: ["emails"], T1: "m1", T2: "x", A1: { owners: ["m1"], review_cycle: "annually" }, A2: "tell", X1: "always", X3: "no", A3: ["staff"] })).toEqual([]);
  });
  it("optional questions never gate", () => {
    const optional = rai.questions.filter((x) => !x.required);
    expect(optional.length).toBeGreaterThan(0);
    expect(requiredMissing(rai, {}).some((x) => optional.includes(x))).toBe(false);
  });
  it("answered means has a value, by type", () => {
    expect(isAnswered(q(rai, "U1"), [])).toBe(false);
    expect(isAnswered(q(rai, "U1"), ["none_known"])).toBe(true);
    expect(isAnswered(q(planning, "D1"), { start: "2027-01-03" })).toBe(false);
    expect(isAnswered(q(planning, "D1"), { start: "2027-12-26", end: "2027-01-03" })).toBe(false);
    expect(isAnswered(q(planning, "D1"), { start: "2027-01-03", end: "2027-12-26" })).toBe(true);
    expect(isAnswered(q(planning, "R1"), 0)).toBe(true);
    expect(isAnswered(q(planning, "D6"), { arc_owner: "m1", lock_authority: [] })).toBe(false);
    expect(isAnswered(q(planning, "D6"), { arc_owner: "m1", lock_authority: ["m1"] })).toBe(true);
    expect(isAnswered(q(rai, "A1"), { owners: ["m1"], review_cycle: "annually" })).toBe(true);
    expect(isAnswered(q(rai, "A1"), { owners: [], review_cycle: "annually" })).toBe(false);
  });
  it("per_track questions need one value for every track chosen in A1", () => {
    const answers = { A1: ["sunday", "kids"] };
    expect(selectedTracks(answers)).toEqual(["sunday", "kids"]);
    expect(isAnswered(q(planning, "A2"), { tracks: { sunday: "adults" } }, answers)).toBe(false);
    expect(isAnswered(q(planning, "A2"), { tracks: { sunday: "adults", kids: "K-5" } }, answers)).toBe(true);
    expect(isAnswered(q(planning, "A2"), { tracks: { sunday: "adults", kids: "K-5" } }, {})).toBe(false);
    expect(isAnswered(q(planning, "T2"), { default: "NIV", tracks: {} }, answers)).toBe(true);
  });
  it("planning T4 prefills from Responsible AI, and sunday follows B3", () => {
    const pre = t4Prefill({ B1: ["kids_lessons", "group_guides"], B3: "outlining" }, ["sunday", "kids", "students", "groups"]);
    expect(pre).toEqual({ sunday: "outline", kids: "full", students: "none", groups: "full" });
    expect(t4Prefill({ B1: [], B3: "not_at_all" }, ["sunday"]).sunday).toBe("none");
    expect(sermonModeFromB3("outlining")).toBe("outline");
    expect(sermonModeFromB3("research_only")).toBe("research_only");
    expect(sermonModeFromB3("not_at_all")).toBe("disabled");
  });
  it("builds readable feed values and records which question feeds each placeholder", () => {
    const { feed_values, feed_questions } = buildFeeds(rai, { D1: ["prayer_requests", "care_notes", "giving"], X3: "no", D2: "yes" }, { members: [] });
    expect(feed_values["policy.prohibited_data"]).toBe("prayer requests, counseling or care notes, and giving records");
    expect(feed_values["policy.ai_facing_people"]).toBe("may not");
    expect(feed_questions["policy.prohibited_data"]).toBe("D1");
    expect(feed_values["policy.owner"]).toBeUndefined(); // unanswered stays unanswered
  });
});

describe("students track", () => {
  it("folds middle and high school into one students track", async () => {
    const { selectedTracks } = await import("@/lib/modules/engine");
    expect(selectedTracks({ A1: ["sunday", "middle_school", "high_school", "kids"] })).toEqual(["sunday", "students", "kids"]);
    expect(selectedTracks({ A1: ["students", "high_school"] })).toEqual(["students"]);
  });
});

describe("T4 left open", () => {
  it("defaults Sunday to outline and other generating tracks to full; Responsible AI still wins", async () => {
    const { defaultDraftScope } = await import("@/lib/modules/engine");
    expect(defaultDraftScope("sunday")).toBe("outline");
    for (const k of ["kids", "students", "groups"]) expect(defaultDraftScope(k)).toBe("full");
    expect(defaultDraftScope("preschool")).toBe("none");
    expect(defaultDraftScope("kids", { B1: ["group_guides"] })).toBe("none");
    expect(defaultDraftScope("sunday", { B1: [], B3: "research_only" })).toBe("prompts_only");
  });
});
