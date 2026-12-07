import type { Member, Track } from "@/lib/data/types";

/**
 * Permission table from section 9. Pure functions: pass the acting member and
 * (where relevant) the track. The UI hides or disables what this refuses, and
 * every write path in /lib/pipeline checks it again.
 */

const has = (m: Member | null | undefined, role: Member["roles"][number]) => !!m && m.roles.includes(role);

export const isAdmin = (m: Member | null | undefined) => has(m, "admin");
export const isPlanner = (m: Member | null | undefined) => has(m, "planner");

export function isTrackOwner(m: Member | null | undefined, t: Pick<Track, "owner_member_id"> | null | undefined): boolean {
  return !!m && !!t && has(m, "track_owner") && t.owner_member_id === m.id;
}
export function isTrackBackup(m: Member | null | undefined, t: Pick<Track, "backup_member_id"> | null | undefined): boolean {
  return !!m && !!t && has(m, "track_owner") && t.backup_member_id === m.id;
}
export const ownsAnyTrack = (m: Member | null | undefined, tracks: Track[]) =>
  tracks.some((t) => isTrackOwner(m, t) || isTrackBackup(m, t));

export const can = {
  /** Run modules, adopt outputs. */
  runModules: (m: Member | null | undefined) => isAdmin(m),
  /** Edit profile, tracks, settings, members. */
  editSettings: (m: Member | null | undefined) => isAdmin(m),
  /** Draft and edit arc, blocks, briefs. */
  editArc: (m: Member | null | undefined) => isAdmin(m) || isPlanner(m),
  /** Run arc draft and coverage. */
  runArcAI: (m: Member | null | undefined) => isAdmin(m) || isPlanner(m),
  lockWeek: (m: Member | null | undefined) => isAdmin(m) || isPlanner(m),
  /** Admin, or planner with lock_authority. */
  unlockWeek: (m: Member | null | undefined) => isAdmin(m) || (isPlanner(m) && !!m?.lock_authority),
  /** Edit and regenerate a track: its owner or backup. Admins and planners do not get this unless they own the track. */
  editTrack: (m: Member | null | undefined, t: Track | null | undefined) => isTrackOwner(m, t) || isTrackBackup(m, t),
  regenerateTrack: (m: Member | null | undefined, t: Track | null | undefined) => isTrackOwner(m, t) || isTrackBackup(m, t),
  /** Owner approves; the backup may approve too. */
  approveTrack: (m: Member | null | undefined, t: Track | null | undefined) => isTrackOwner(m, t) || isTrackBackup(m, t),
  /** Everyone who is a member can view weeks, drafts and Week at a glance. */
  view: (m: Member | null | undefined) => !!m,
  /** Export: admin, planner, or the owner of that track. */
  exportTrack: (m: Member | null | undefined, t: Track | null | undefined) => isAdmin(m) || isPlanner(m) || isTrackOwner(m, t),
  /** Retry a failed or interrupted draft: a re-run of the same step, never new content decisions. */
  retryDraft: (m: Member | null | undefined, t: Track | null | undefined) =>
    isAdmin(m) || isPlanner(m) || isTrackOwner(m, t) || isTrackBackup(m, t),
  /** Screen 9: planner, admin, owners. */
  viewWeekDetail: (m: Member | null | undefined, tracks: Track[]) =>
    isAdmin(m) || isPlanner(m) || ownsAnyTrack(m, tracks),
  /**
   * Screen 10 lists "track owner, backup", but the permission table lets every member view
   * drafts. So everyone may open it read-only; actions use editTrack / approveTrack.
   */
  viewTrackReview: (m: Member | null | undefined) => !!m,
  setup: (m: Member | null | undefined) => isAdmin(m),
};
