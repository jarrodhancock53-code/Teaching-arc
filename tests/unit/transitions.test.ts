import { describe, expect, it } from "vitest";
import { canLock, canTransition, finalDraftStatus, lockedWeek, staleDraft, unlockedWeek, weekBriefStatus, weekSummary } from "@/lib/pipeline/transitions";
import type { Draft, Week } from "@/lib/data/types";

const week = (o: Partial<Week> = {}): Week => ({
  id: "w", church_id: "c", created_at: "", updated_at: "", block_id: "b", date: "2027-01-03", passage: "Acts 1:1-11", working_title: "", big_idea: "idea",
  big_idea_candidates: [], movements: [{ claim: "a", ref: "Acts 1:1-5" }, { claim: "b", ref: "Acts 1:6-11" }], gospel_moment: "g", application: "a", hard_question: "", themes: [], preacher_notes: "",
  gospel_thread: "", status: "brief_ready", version: 0, locked_by: null, locked_at: null, ...o,
});
const draft = (o: Partial<Draft> = {}): Draft => ({
  id: "d", church_id: "c", created_at: "", updated_at: "", week_id: "w", track_id: "t", week_version: 1, status: "in_review", content: null, auto_checks: null, review: null, attempts: 1,
  owner_edits: { history: [] }, approved_by: null, approved_at: null, exported_at: null, export_doc_id: null, ...o,
});

describe("week states", () => {
  it("planned becomes brief_ready only when the brief meets the standard", () => {
    expect(weekBriefStatus(week({ status: "planned" }))).toBe("brief_ready");
    expect(weekBriefStatus(week({ status: "planned", gospel_moment: "" }))).toBe("planned");
  });
  it("lock bumps the version and records who", () => {
    const l = lockedWeek(week(), "pat", "now");
    expect(l).toMatchObject({ status: "locked", version: 1, locked_by: "pat", locked_at: "now" });
  });
  it("cannot lock a planned week or one that fails the standard", () => {
    expect(canLock(week({ status: "planned" }))).toBe(false);
    expect(() => lockedWeek(week({ big_idea: "" }), "p", "n")).toThrow();
  });
  it("unlock needs a reason and goes back to brief_ready, keeping the version", () => {
    const l = lockedWeek(week(), "p", "n");
    expect(() => unlockedWeek(l, "  ")).toThrow(/reason/);
    expect(unlockedWeek(l, "Fix a claim")).toMatchObject({ status: "brief_ready", version: 1 });
    expect(() => unlockedWeek(week(), "x")).toThrow();
  });
  it("relocking after an unlock produces version 2", () => {
    const l = lockedWeek(week(), "p", "n");
    const u = unlockedWeek(l, "r");
    expect(lockedWeek(u, "p", "n2").version).toBe(2);
  });
});

describe("draft states", () => {
  it("staleDraft clears approvals", () => {
    const s = staleDraft(draft({ status: "approved", approved_by: "kim", approved_at: "t" }));
    expect(s).toMatchObject({ status: "stale", approved_by: null, approved_at: null });
  });
  it("stale drafts never come back", () => {
    for (const to of ["queued", "generating", "in_review", "approved", "failed"] as const) expect(canTransition("stale", to)).toBe(false);
  });
  it("review outcome decides the final status", () => {
    expect(finalDraftStatus("ready")).toBe("in_review");
    expect(finalDraftStatus("leader_decision")).toBe("in_review");
    expect(finalDraftStatus("needs_changes")).toBe("needs_changes");
  });
  it("approved can go back to in_review or be regenerated", () => {
    expect(canTransition("approved", "in_review")).toBe(true);
    expect(canTransition("approved", "generating")).toBe(true);
    expect(canTransition("queued", "approved")).toBe(false);
  });
  it("week summary: Locked, In review, Approved, Exported", () => {
    const w = week({ status: "locked", version: 1 });
    expect(weekSummary(w, [draft({ status: "queued" })])).toBe("Locked");
    expect(weekSummary(w, [draft({ status: "in_review" }), draft({ status: "approved" })])).toBe("In review");
    expect(weekSummary(w, [draft({ status: "approved" }), draft({ status: "approved" })])).toBe("Approved");
    expect(weekSummary(w, [draft({ status: "approved", exported_at: "t" }), draft({ status: "approved", exported_at: "t" })])).toBe("Exported");
    expect(weekSummary(w, [draft({ status: "stale" })])).toBe("Locked");
  });
});
