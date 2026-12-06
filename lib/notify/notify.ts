import type { DataStore } from "@/lib/data/store";
import type { Notification } from "@/lib/data/types";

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
