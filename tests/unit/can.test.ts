import { describe, expect, it } from "vitest";
import { can } from "@/lib/auth/can";
import type { Member, Track } from "@/lib/data/types";

const m = (id: string, roles: Member["roles"], lock = false): Member => ({ id, church_id: "c", created_at: "", updated_at: "", clerk_user_id: null, email: "", name: id, roles, lock_authority: lock, invited_at: null, joined_at: null });
const track = (owner: string | null, backup: string | null): Track => ({ id: "t", church_id: "c", created_at: "", updated_at: "", key: "kids", name: "Kids", age_range: "", alignment: "same_text", translation: "", ai_draft_scope: "full", sermon_mode: null, enabled: true, generates: true, owner_member_id: owner, backup_member_id: backup, lead_weeks: 3, curriculum: null });

const admin = m("admin", ["admin"]);
const planner = m("planner", ["planner"]);
const plannerLock = m("plannerLock", ["planner"], true);
const owner = m("owner", ["track_owner"]);
const backup = m("backup", ["track_owner"]);
const other = m("other", ["track_owner"]);
const viewer = m("viewer", ["viewer"]);
const t = track("owner", "backup");

describe("permission table (section 9)", () => {
  it("run modules, adopt outputs: admin only", () => {
    expect([admin, planner, owner, viewer].map(can.runModules)).toEqual([true, false, false, false]);
  });
  it("edit profile, tracks, settings, members: admin only", () => {
    expect([admin, planner, owner, viewer].map(can.editSettings)).toEqual([true, false, false, false]);
  });
  it("draft and edit arc, blocks, briefs: admin and planner", () => {
    expect([admin, planner, owner, viewer].map(can.editArc)).toEqual([true, true, false, false]);
  });
  it("run arc draft and coverage: admin and planner", () => {
    expect([admin, planner, owner, viewer].map(can.runArcAI)).toEqual([true, true, false, false]);
  });
  it("lock a week: admin and planner", () => {
    expect([admin, planner, owner, viewer].map(can.lockWeek)).toEqual([true, true, false, false]);
  });
  it("unlock: admin, or planner only with lock authority", () => {
    expect([admin, planner, plannerLock, owner, viewer].map(can.unlockWeek)).toEqual([true, false, true, false, false]);
  });
  it("edit, regenerate and approve own track: track owner only", () => {
    expect(can.editTrack(owner, t)).toBe(true);
    expect(can.regenerateTrack(owner, t)).toBe(true);
    expect(can.approveTrack(owner, t)).toBe(true);
    expect(can.editTrack(backup, t)).toBe(true);
    expect(can.regenerateTrack(backup, t)).toBe(true);
    expect(can.editTrack(backup, track("owner", null))).toBe(false);
    for (const who of [admin, planner, other, viewer]) {
      expect(can.editTrack(who, t)).toBe(false);
      expect(can.regenerateTrack(who, t)).toBe(false);
    }
    for (const who of [admin, planner, other, viewer]) expect(can.approveTrack(who, t)).toBe(false);
  });
  it("approve as backup: backup only", () => {
    expect(can.approveTrack(backup, t)).toBe(true);
    expect(can.approveTrack(backup, track("owner", null))).toBe(false);
  });
  it("a person can hold several roles", () => {
    const both = m("both", ["admin", "track_owner"]);
    expect(can.editTrack(both, track("both", null))).toBe(true);
    expect(can.editSettings(both)).toBe(true);
    // a track owner role alone does not make someone owner of another track
    expect(can.editTrack(both, t)).toBe(false);
  });
  it("view weeks, drafts and Week at a glance: every member", () => {
    expect([admin, planner, owner, viewer].map(can.view)).toEqual([true, true, true, true]);
    expect(can.view(null)).toBe(false);
  });
  it("export to Google Docs: admin, planner, or own track", () => {
    expect([admin, planner, owner, backup, other, viewer].map((x) => can.exportTrack(x, t))).toEqual([true, true, true, false, false, false]);
  });
  it("week detail screen is for planner, admin and owners", () => {
    expect([admin, planner, owner, backup, viewer].map((x) => can.viewWeekDetail(x, [t]))).toEqual([true, true, true, true, false]);
  });
});
