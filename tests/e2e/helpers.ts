import type { Page } from "@playwright/test";

/** A church with one admin and nothing else, so the 12.4 flows start from nothing. */
export function blankDoc() {
  const ts = new Date().toISOString();
  const base = { created_at: ts, updated_at: ts };
  const tables: Record<string, unknown[]> = {};
  for (const t of ["churches","members","tracks","module_runs","arcs","blocks","weeks","drafts","week_alignments","arc_drafts","coverage_reports","audit_log","notifications","model_calls"]) tables[t] = [];
  tables.churches.push({ id: "c1", ...base, name: "New Church", profile: { church_name: "New Church", tradition: "", translation: "NIV", voice: "", sensitive_topics: "", gospel_response: "" }, ai_settings: { sermon_mode: "research_only", allowed_drafts: [], human_only: [], doctrine_reviewer: null, disclosure: "mostly_ai" }, groups_cadence: "", rhythm: { lock_lead_weeks: 4 }, export: { destination: "both" }, google_tokens_encrypted: null, drive_folder_id: null });
  tables.members.push({ id: "m-admin", church_id: "c1", ...base, clerk_user_id: null, email: "first@example.org", name: "First Admin", roles: ["admin", "planner"], lock_authority: true, invited_at: ts, joined_at: ts });
  return { version: 1, tables, meta: { actingMemberId: "m-admin" } };
}

export async function startBlank(page: Page) {
  await page.addInitScript((doc) => {
    if (!localStorage.getItem("teaching-arc:v1")) localStorage.setItem("teaching-arc:v1", JSON.stringify(doc));
  }, blankDoc());
}

export async function actAs(page: Page, name: string) {
  await page.getByLabel("Acting as").selectOption({ label: name });
  await page.waitForTimeout(150);
}
