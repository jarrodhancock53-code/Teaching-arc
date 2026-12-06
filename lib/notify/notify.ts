import type { DataStore } from "@/lib/data/store";
import type { Notification } from "@/lib/data/types";
import { daysUntil, lockDeadline, todayIso } from "@/lib/data/helpers";
import { briefProblems } from "@/lib/checks/brief";

export async function notify(
  store: DataStore,
  churchId: string,
  memberIds: (string | null | undefined)[],
  n: Pick<Notification, "kind" | "entity" | "entity_id" | "message">,
): Promise<void> {
  for (const id of [...new Set(memberIds.filter((x): x is string => !!x))]) {
    await store.insert("notifications", { church_id: churchId, member_id: id, read_at: null, ...n });
  }
}

export async function audit(
  store: DataStore,
  churchId: string,
  actor: string | null,
  action: string,
  entity: string,
  entityId: string | null,
  detail: Record<string, unknown> = {},
): Promise<void> {
  await store.insert("audit_log", { church_id: churchId, actor_member_id: actor, action, entity, entity_id: entityId, detail });
}

/**
 * Deadline check (spec: daily deadline_soon notification). Phase 1 has no cron, so the app runs this
 * when Home opens; phase 2 calls the same function from /api/cron/deadlines.
 * Notifies admins and planners once per week and deadline date, for unlocked weeks whose
 * lock deadline is within `windowDays` (or already passed). Returns how many were created.
 */
export async function checkDeadlines(store: DataStore, churchId: string, windowDays = 7, today = todayIso()): Promise<number> {
  const [church, weeks, members, existing] = await Promise.all([
    store.get("churches", churchId), store.list("weeks"), store.list("members"), store.list("notifications"),
  ]);
  if (!church) return 0;
  const recipients = members.filter((m) => m.roles.includes("admin") || m.roles.includes("planner")).map((m) => m.id);
  let created = 0;
  for (const w of weeks) {
    if (w.status === "locked") continue;
    const due = lockDeadline(w.date, church.rhythm.lock_lead_weeks);
    if (daysUntil(due, today) > windowDays) continue;
    const gaps = briefProblems(w).length;
    const when = daysUntil(due, today) < 0 ? "was due" : "is due";
    const message = `Lock deadline for ${w.passage} ${when} ${due}.${gaps ? ` The brief still has ${gaps} gap${gaps === 1 ? "" : "s"}.` : " The brief is ready to lock."}`;
        for (const id of recipients) {
      if (existing.some((n) => n.kind === "deadline_soon" && n.member_id === id && n.entity_id === w.id && n.message?.includes(due))) continue;
      await store.insert("notifications", { church_id: churchId, member_id: id, kind: "deadline_soon", entity: "week", entity_id: w.id, read_at: null, message });
      created++;
    }
  }
  return created;
}
