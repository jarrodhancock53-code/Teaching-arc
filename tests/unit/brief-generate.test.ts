import { describe, expect, it } from "vitest";
import { generateBrief } from "@/lib/pipeline/brief";
import { briefProblems } from "@/lib/checks/brief";
import { SCHEMAS } from "@/lib/schemas/ai";
import { buildMock } from "@/lib/ai/mock";
import { freshEnv, mockAi, type Calls } from "./helpers";

async function planned(patch: Record<string, unknown> = {}) {
  const calls: Calls = [];
  const f = await freshEnv(mockAi(calls));
  const week = (await f.store.list("weeks")).find((w) => w.status === "planned" && w.passage)!;
  if (Object.keys(patch).length) await f.store.update("weeks", week.id, patch);
  return { ...f, calls, week, pastor: await f.member("Pastor"), kids: await f.member("Kids lead") };
}

describe("generate brief", () => {
  it("the mock brief matches the schema and meets the brief standard for any passage", () => {
    for (const passage of ["Acts 2:1-13", "Acts 1:12-26", "Acts 4:23-37", "Psalm 23", "John 3:16"]) {
      const out = buildMock("brief_generate", { week: { passage, big_idea_candidates: [] } });
      expect(() => SCHEMAS.brief_generate.parse(out)).not.toThrow();
      const b = out as { big_idea: string; movements: { claim: string; ref: string }[]; gospel_moment: string; application: string };
      expect(briefProblems({ passage, ...b })).toEqual([]);
    }
  });

  it("fills an empty brief, makes the week brief ready and writes an audit row", async () => {
    const s = await planned({ big_idea: "", movements: [], gospel_moment: "", application: "", status: "planned" });
    const r = await generateBrief(s.env, s.week.id, s.pastor);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.filled).toEqual(["big idea", "movements", "gospel moment", "application"]);
    expect(r.kept).toEqual([]);
    const w = (await s.store.get("weeks", s.week.id))!;
    expect(briefProblems(w)).toEqual([]);
    expect(w.status).toBe("brief_ready");
    expect((await s.store.list("audit_log")).some((a) => a.action === "brief.generate")).toBe(true);
    expect(s.calls.filter((c) => c.kind === "brief_generate")).toHaveLength(1);
  });

  it("never overwrites what a person wrote", async () => {
    const s = await planned({ big_idea: "My own big idea.", movements: [], gospel_moment: "", application: "My application." });
    const r = await generateBrief(s.env, s.week.id, s.pastor);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.kept).toEqual(["big idea", "application"]);
    expect(r.filled).toEqual(["movements", "gospel moment"]);
    const w = (await s.store.get("weeks", s.week.id))!;
    expect(w.big_idea).toBe("My own big idea.");
    expect(w.application).toBe("My application.");
    expect(w.movements.length).toBeGreaterThan(1);
  });

  it("keeps a single movement a person wrote and adds to it, up to four", async () => {
    const mine = { claim: "My first movement.", ref: "Acts 2:1" };
    const s = await planned({ big_idea: "x", movements: [mine], gospel_moment: "y", application: "z" });
    const r = await generateBrief(s.env, s.week.id, s.pastor);
    expect(r.ok).toBe(true);
    const w = (await s.store.get("weeks", s.week.id))!;
    expect(w.movements[0]).toEqual(mine);
    expect(w.movements.length).toBeGreaterThanOrEqual(2);
    expect(w.movements.length).toBeLessThanOrEqual(4);
  });

  it("refuses when everything is already written, with no AI call", async () => {
    const s = await planned({ big_idea: "x", movements: [{ claim: "a", ref: "Acts 2:1" }, { claim: "b", ref: "Acts 2:5" }], gospel_moment: "y", application: "z" });
    const r = await generateBrief(s.env, s.week.id, s.pastor);
    expect(r).toMatchObject({ ok: false });
    expect(s.calls).toHaveLength(0);
  });

  it("is for planners and admins only, and not for a locked week or a missing passage", async () => {
    const s = await planned({ big_idea: "", movements: [], gospel_moment: "", application: "" });
    expect(await generateBrief(s.env, s.week.id, s.kids)).toMatchObject({ ok: false, error: expect.stringMatching(/permission/) });
    const locked = (await s.store.list("weeks")).find((w) => w.status === "locked")!;
    expect(await generateBrief(s.env, locked.id, s.pastor)).toMatchObject({ ok: false, error: expect.stringMatching(/locked/) });
    await s.store.update("weeks", s.week.id, { passage: "" });
    expect(await generateBrief(s.env, s.week.id, s.pastor)).toMatchObject({ ok: false, error: expect.stringMatching(/passage/) });
    expect(s.calls).toHaveLength(0);
  });

  it("a failed AI call changes nothing", async () => {
    const f = await freshEnv(mockAi([], (kind) => (kind === "brief_generate" ? new Error("model down") : undefined)));
    const week = (await f.store.list("weeks")).find((w) => w.status === "planned" && w.passage)!;
    await f.store.update("weeks", week.id, { big_idea: "", movements: [], gospel_moment: "", application: "" });
    const r = await generateBrief(f.env, week.id, await f.member("Pastor"));
    expect(r).toMatchObject({ ok: false, error: "model down" });
    expect((await f.store.get("weeks", week.id))!.big_idea).toBe("");
  });
});
