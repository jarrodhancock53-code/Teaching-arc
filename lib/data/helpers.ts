import type { Draft, Member, Track, Week } from "./types";

export const addDays = (iso: string, days: number): string => {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
export const todayIso = () => new Date().toISOString().slice(0, 10);
export const lockDeadline = (weekDate: string, leadWeeks: number) => addDays(weekDate, -7 * leadWeeks);
export const daysUntil = (iso: string, from = todayIso()) => Math.round((new Date(iso + "T12:00:00Z").getTime() - new Date(from + "T12:00:00Z").getTime()) / 86400000);

/** Drafts that belong to the week's current version and are not stale. */
export const currentDrafts = (drafts: Draft[], week: Week) => drafts.filter((d) => d.week_id === week.id && d.week_version === week.version && d.status !== "stale");

export const memberName = (members: Member[], id: string | null | undefined) => members.find((m) => m.id === id)?.name ?? "Unassigned";
export const trackById = (tracks: Track[], id: string) => tracks.find((t) => t.id === id);

/** All Sundays between two dates inclusive, stepping 7 days from start. */
export function sundaysBetween(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 7)) out.push(d);
  return out;
}
