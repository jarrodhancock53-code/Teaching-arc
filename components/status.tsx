"use client";
import { Badge } from "@/components/ui";
import type { DraftStatus, WeekStatus } from "@/lib/data/types";

const draftTone: Record<DraftStatus, "gray" | "green" | "amber" | "red" | "blue"> = {
  queued: "gray", generating: "blue", in_review: "amber", needs_changes: "red", approved: "green", stale: "gray", failed: "red",
};
export const draftLabel: Record<DraftStatus, string> = {
  queued: "Queued", generating: "Generating", in_review: "In review", needs_changes: "Needs changes", approved: "Approved", stale: "Out of date", failed: "Failed",
};
export const DraftBadge = ({ status }: { status: DraftStatus }) => <Badge tone={draftTone[status]}>{draftLabel[status]}</Badge>;

const weekTone: Record<WeekStatus, "gray" | "amber" | "green"> = { planned: "gray", brief_ready: "amber", locked: "green" };
const weekLabel: Record<WeekStatus, string> = { planned: "Planned", brief_ready: "Brief ready", locked: "Locked" };
export const WeekBadge = ({ status }: { status: WeekStatus }) => <Badge tone={weekTone[status]}>{weekLabel[status]}</Badge>;

export const fmtDate = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
export const fmtDateShort = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
