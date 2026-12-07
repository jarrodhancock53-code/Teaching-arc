/** Row types. These mirror section 4 of the spec table by table. */
import type { AlignmentResult, ArcDraftResult, CoverageResult, ReviewResult, TrackContent } from "@/lib/schemas/ai";
import type { CheckResult } from "@/lib/checks/checks";

export interface Base {
  id: string;
  created_at: string;
  updated_at: string;
}
export interface ChurchScoped extends Base {
  church_id: string;
}

export type Role = "admin" | "planner" | "track_owner" | "viewer";
export type SermonMode = "disabled" | "research_only" | "outline";

export interface ChurchProfile {
  church_name: string;
  tradition: string;
  translation: string;
  voice: string;
  sensitive_topics: string;
  gospel_response: string;
  [k: string]: unknown;
}
export interface AiSettings {
  sermon_mode: SermonMode;
  allowed_drafts: string[];
  human_only: string[];
  doctrine_reviewer: string | null; // member id
  disclosure: string;
  disclosure_text?: string;
  [k: string]: unknown;
}
export interface Rhythm {
  lock_lead_weeks: number;
  block_planning?: string;
  retro?: string;
  notify_on_change?: string[]; // member ids
  goals?: Record<string, unknown>;
  [k: string]: unknown;
}
export interface ExportSettings {
  destination: "drive" | "email" | "both";
  [k: string]: unknown;
}

export interface Church extends Base {
  name: string;
  profile: ChurchProfile;
  ai_settings: AiSettings;
  groups_cadence: string;
  rhythm: Rhythm;
  export: ExportSettings;
  google_tokens_encrypted: string | null;
  drive_folder_id: string | null;
}

export interface Member extends ChurchScoped {
  clerk_user_id: string | null;
  email: string;
  name: string;
  roles: Role[];
  lock_authority: boolean;
  invited_at: string | null;
  joined_at: string | null;
}

export type TrackKey = "sunday" | "kids" | "students" | "groups" | (string & {});
export type Alignment = "same_text" | "same_theme" | "same_block";
export type DraftScope = "full" | "outline" | "prompts_only" | "none";

export interface Track extends ChurchScoped {
  key: TrackKey;
  name: string;
  age_range: string;
  alignment: Alignment;
  translation: string;
  ai_draft_scope: DraftScope;
  sermon_mode: "research_only" | "outline" | null;
  enabled: boolean;
  generates: boolean;
  owner_member_id: string | null;
  backup_member_id: string | null;
  lead_weeks: number;
  curriculum: Record<string, unknown> | null;
}

export type ModuleName = "planning" | "responsible_ai";
export type ModuleStatus = "in_progress" | "extracted" | "confirmed" | "generated" | "adopted";
export interface ModuleOutputs {
  documents: { kind: "policy" | "staff_guidance" | "leadership_summary"; title: string; body_markdown: string; edited?: boolean }[];
  planner_settings: Record<string, unknown>;
  planner_record: Record<string, unknown>;
  missing_sections: { section: string; needs: string[] }[];
}
export interface ModuleRun extends ChurchScoped {
  module: ModuleName;
  path: "solo" | "transcript";
  status: ModuleStatus;
  answers: Record<string, unknown>;
  extraction: Record<string, unknown> | null;
  transcript_path: string | null;
  keep_transcript: boolean;
  outputs: ModuleOutputs | null;
  confirmed_by: string | null;
  confirmed_at: string | null;
  adopted_by: string | null;
  adopted_at: string | null;
}

export interface Interruption {
  date: string;
  reason: string;
}
export interface Arc extends ChurchScoped {
  subject: string;
  start_date: string;
  end_date: string;
  structure: string;
  goal: string;
  interruptions: Interruption[];
}
export interface Block extends ChurchScoped {
  arc_id: string;
  name: string;
  start_date: string;
  end_date: string;
  passage_range: string;
  theme: string;
  sort: number;
}

export type WeekStatus = "planned" | "brief_ready" | "locked";
export interface Movement {
  claim: string;
  ref: string;
}
export interface Week extends ChurchScoped {
  block_id: string;
  date: string;
  passage: string;
  working_title: string;
  big_idea: string;
  big_idea_candidates: string[];
  movements: Movement[];
  gospel_moment: string;
  application: string;
  hard_question: string;
  themes: string[];
  preacher_notes: string;
  gospel_thread: string;
  status: WeekStatus;
  version: number;
  locked_by: string | null;
  locked_at: string | null;
}

export type DraftStatus = "queued" | "generating" | "in_review" | "needs_changes" | "approved" | "stale" | "failed";
export interface OwnerEditEntry {
  kind: "generated" | "edited" | "regenerated" | "approved";
  at: string;
  by: string | null;
  note?: string;
  content: TrackContent;
}
export interface OwnerEdits {
  history: OwnerEditEntry[];
  approved_snapshot?: { content: TrackContent; approved_at: string; approved_by: string | null; week_version: number };
  last_error?: string;
}
export interface Draft extends ChurchScoped {
  week_id: string;
  track_id: string;
  week_version: number;
  status: DraftStatus;
  content: TrackContent | null;
  auto_checks: CheckResult[] | null;
  review: ReviewResult | null;
  attempts: number;
  owner_edits: OwnerEdits;
  approved_by: string | null;
  approved_at: string | null;
  exported_at: string | null;
  export_doc_id: string | null;
}

export interface WeekAlignment extends ChurchScoped {
  week_id: string;
  week_version: number;
  result: AlignmentResult;
  glance: AlignmentResult["week_at_a_glance"];
}
/** Where a chunked block draft stands. Absent on drafts made in one piece; absent means complete. */
export interface ArcDraftProgress {
  total: number;
  /** Sundays not yet given a passage. */
  remaining: string[];
  /** Week positions (1-based, among the block's available Sundays) each finished part covered. */
  parts: { from: number; to: number }[];
  part_summaries: string[];
  complete: boolean;
  /** Why drafting stopped before the end, if it did. */
  error: string | null;
}
export interface ArcDraft extends ChurchScoped {
  block_id: string;
  result: ArcDraftResult;
  progress?: ArcDraftProgress;
}
export interface CoverageReport extends ChurchScoped {
  scope: "block" | "arc";
  block_id: string | null;
  report: CoverageResult;
}
export interface AuditLog extends ChurchScoped {
  actor_member_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  detail: Record<string, unknown>;
}
export interface Notification extends ChurchScoped {
  member_id: string;
  kind: "draft_ready" | "week_changed" | "deadline_soon" | "draft_failed";
  entity: string;
  entity_id: string;
  read_at: string | null;
  message?: string;
}
export interface ModelCall extends ChurchScoped {
  call_kind: string;
  input_tokens: number;
  output_tokens: number;
  ms: number;
  ok: boolean;
  error: string | null;
}

export interface Tables {
  churches: Church;
  members: Member;
  tracks: Track;
  module_runs: ModuleRun;
  arcs: Arc;
  blocks: Block;
  weeks: Week;
  drafts: Draft;
  week_alignments: WeekAlignment;
  arc_drafts: ArcDraft;
  coverage_reports: CoverageReport;
  audit_log: AuditLog;
  notifications: Notification;
  model_calls: ModelCall;
}
export type TableName = keyof Tables;
export type Row<T extends TableName> = Tables[T];
export type NewRow<T extends TableName> = Omit<Row<T>, "id" | "created_at" | "updated_at"> & { id?: string };

export const TABLE_NAMES: TableName[] = [
  "churches",
  "members",
  "tracks",
  "module_runs",
  "arcs",
  "blocks",
  "weeks",
  "drafts",
  "week_alignments",
  "arc_drafts",
  "coverage_reports",
  "audit_log",
  "notifications",
  "model_calls",
];
