import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { briefProblems } from "@/lib/checks/brief";
import { BRIEF_GROUPS, groupBriefProblems } from "@/components/brief-groups";

const ok = { passage: "Acts 1:1-11", big_idea: "Jesus gave his people a mission.", movements: [{ claim: "a", ref: "Acts 1:1-5" }, { claim: "b", ref: "Acts 1:6-8" }], gospel_moment: "x", application: "y" };

describe("Brief checklist covers the brief standard", () => {
  it("a ready brief has no problems and no open group", () => {
    expect(briefProblems(ok)).toEqual([]);
    expect(groupBriefProblems([]).every((g) => g.problems.length === 0)).toBe(true);
  });

  it("every message briefProblems can return lands in a named group", () => {
    const cases = [
      { ...ok, passage: "not a reference" },
      { ...ok, big_idea: "" },
      { ...ok, big_idea: Array(30).fill("word").join(" ") },
      { ...ok, movements: [] },
      { ...ok, movements: [{ claim: "", ref: "" }, { claim: "b", ref: "Acts 9:1" }] },
      { ...ok, gospel_moment: "" },
      { ...ok, application: "" },
    ];
    const messages = cases.flatMap((c) => briefProblems(c));
    expect(messages.length).toBeGreaterThan(7);
    for (const m of messages) {
      expect(BRIEF_GROUPS.some((g) => g.test.test(m)), `no checklist group for: ${m}`).toBe(true);
    }
  });

  it("every message written in lib/checks/brief.ts maps to a group (a new message fails here first)", () => {
    const src = readFileSync("lib/checks/brief.ts", "utf8");
    const literals = [...src.matchAll(/out\.push\((["`])((?:\\.|(?!\1).)*)\1\)/g)].map((m) => m[2].replace(/\$\{[^}]*\}/g, "1"));
    expect(literals.length).toBeGreaterThanOrEqual(8);
    for (const m of literals) {
      expect(BRIEF_GROUPS.some((g) => g.test.test(m)), `no checklist group for: ${m}`).toBe(true);
    }
  });

  it("while Lock is blocked, the checklist always shows something to fix", () => {
    for (const bad of [{ ...ok, passage: "??" }, { ...ok, application: "" }, { ...ok, movements: [{ claim: "x", ref: "Nowhere" }] }]) {
      const problems = briefProblems(bad);
      expect(problems.length).toBeGreaterThan(0);
      expect(groupBriefProblems(problems).some((g) => g.problems.length > 0)).toBe(true);
    }
    // an unknown future message still shows up, under "Something else"
    const g = groupBriefProblems(["A brand new rule."]);
    expect(g[g.length - 1]).toEqual({ label: "Something else", problems: ["A brand new rule."] });
  });
});
