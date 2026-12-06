/** Pure state transitions for weeks and drafts (sections 5.3 and 7.2). */
import type { Draft, DraftStatus, Week, WeekStatus } from "@/lib/data/types";
import { briefReady } from "@/lib/checks/brief";

export function weekBriefStatus(w: Pick<Week, "status" | "passage" | "big_idea" | "movements" | "gospel_moment" | "application">): WeekStatus {
  if (w.status === "locked") return "locked";
  return briefReady({ ...w }) ? "brief_ready" : "planned";
}

export function canLock(w: Week): boolean {
  return w.status === "brief_ready" && briefReady(w);
}

/** Applies a lock to a week. Caller has already checked permission and the brief standard. */
export function lockedWeek(w: Week, actorId: string, now: string): Week {
  if (!canLock(w)) throw new Error("Week is not ready to lock");
  return { ...w, status: "locked", version: w.version + 1, locked_by: actorId, locked_at: now };
}

export function unlockedWeek(w: Week, reason: string): Week {
  if (w.status !== "locked") throw new Error("Week is not locked");
  if (!reason.trim()) throw new Error("A reason is required to unlock");
  return { ...w, status: "brief_ready" };
}

/** Marks every existing draft stale and clears approvals (used by lock and unlock). */
export function staleDraft(d: Draft): Draft {
  return { ...d, ...stalePatch() };
}
/** Only the fields that change, so a concurrent write is never clobbered by an old snapshot. */
export function stalePatch(): Pick<Draft, "status" | "approved_by" | "approved_at"> {
  return { status: "stale", approved_by: null, approved_at: null };
}

const ALLOWED: Record<DraftStatus, DraftStatus[]> = {
  queued: ["generating", "failed", "stale"],
  generating: ["in_review", "needs_changes", "failed", "stale", "generating"],
  in_review: ["approved", "needs_changes", "generating", "stale", "in_review"],
  needs_changes: ["approved", "in_review", "generating", "stale", "needs_changes"],
  approved: ["in_review", "generating", "stale"],
  stale: [],
  failed: ["queued", "generating", "stale"],
};
export function canTransition(from: DraftStatus, to: DraftStatus): boolean {
  return ALLOWED[from].includes(to);
}

export const isActiveDraft = (d: Draft) => d.status === "queued" || d.status === "generating";
export const isPastReview = (d: Draft) => !isActiveDraft(d);

/** Week summary from section 7.2, derived from current-version drafts. */
export type WeekSummary = "Planned" | "Brief ready" | "Locked" | "In review" | "Approved" | "Exported";
export function weekSummary(w: Week, currentDrafts: Draft[]): WeekSummary {
  if (w.status === "planned") return "Planned";
  if (w.status === "brief_ready") return "Brief ready";
  const live = currentDrafts.filter((d) => d.status !== "stale");
  if (!live.length) return "Locked";
  const approved = live.filter((d) => d.status === "approved");
  if (approved.length === live.length) {
    return approved.every((d) => d.exported_at) ? "Exported" : "Approved";
  }
  return live.some((d) => !isActiveDraft(d)) ? "In review" : "Locked";
}

export function finalDraftStatus(reviewOverall: "ready" | "needs_changes" | "leader_decision"): DraftStatus {
  return reviewOverall === "needs_changes" ? "needs_changes" : "in_review";
}
