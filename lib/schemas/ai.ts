import { z } from "zod";

// Every listed field is required unless the prompt says it can be null (spec 5.2).
const str = z.string();
const strs = z.array(z.string());

export const sundaySchema = z.object({
  track: z.literal("sunday"),
  mode: z.enum(["research_only", "outline"]),
  passage: str,
  background: strs,
  word_notes: z.array(z.object({ term: str, note: str, uncertain: z.boolean() })),
  cross_references: z.array(z.object({ ref: str, why: str })),
  hard_question_notes: strs,
  outline: z
    .object({
      title_options: strs,
      big_idea: str,
      intro: z.object({ tension: str, leader_story_prompt: str }),
      movements: z.array(
        z.object({ claim: str, ref: str, explanation: strs, illustration_candidates: strs, application: str }),
      ),
      gospel_moment: str,
      conclusion: z.object({ challenge: str }),
    })
    .nullable(),
  service_notes: z.object({ reading: str, worship_theme: str, theme_words: strs, response_moment: str }),
  flags: strs,
});

export const kidsSchema = z.object({
  track: z.literal("kids"),
  passage: str,
  big_idea_kids: str,
  memory_verse_ref: str,
  church_words: z.array(z.object({ word: str, plain: str })),
  opening_activity: z.object({ name: str, supplies: strs, steps: strs, connection: str }),
  story_beats: z.array(z.object({ beat: str, read_aloud_ref: str.nullable() })),
  questions: z.object({ what_happened: str, what_it_means: str, this_week: str }),
  gospel_moment: str,
  response: z.object({ prayer: str, this_week: str }),
  take_home: z.object({ passage: str, big_idea: str, dinner_question: str, sermon_big_idea: str }),
  leader_notes: strs,
  flags: strs,
});

export const studentsSchema = z.object({
  track: z.literal("students"),
  passage: str,
  big_idea_students: str,
  opening_tension: str,
  movements: z.array(z.object({ ref: str, says: str, meant_then: str, means_now: str })),
  hard_question: z.object({ question: str, response: str, flagged: z.boolean() }),
  leader_story_prompt: str,
  gospel_moment: str,
  group_questions: strs,
  deeper_question: str,
  weekly_challenge: str,
  parent_text: str,
  flags: strs,
});

export const groupsSchema = z.object({
  track: z.literal("groups"),
  passage: str,
  recap: str,
  icebreaker: str,
  observation: strs,
  background_note: str,
  interpretation: strs,
  application: strs,
  leader_tip: str,
  gospel_moment: str,
  closing_prayer_prompt: str,
  flags: strs,
});

const verdict = z.enum(["pass", "fail", "flag"]);

export const reviewSchema = z.object({
  draft_id: str,
  checks: z.array(z.object({ item: str, verdict, quote: str, note: str, fix: str })),
  overall: z.enum(["ready", "needs_changes", "leader_decision"]),
});

export const alignmentSchema = z.object({
  week: str,
  checks: z.array(z.object({ item: str, verdict, tracks: strs, quotes: strs, note: str, fix: str })),
  week_at_a_glance: z.object({
    passage: str,
    big_idea: str,
    gospel_moment: str,
    tracks: z.array(z.object({ track: str, takeaway: str, status: str })),
    family_question: str,
    service_notes: z.object({ reading: str, theme: str, response: str }),
    open_flags: strs,
  }),
});

export const arcDraftSchema = z.object({
  block: str,
  weeks: z.array(
    z.object({
      date: str,
      passage: str,
      working_title: str,
      big_idea_candidates: strs,
      gospel_thread: str,
      arc_goal_link: str,
      themes: strs,
      pacing_note: str,
      flags: strs,
    }),
  ),
  skipped_passages: z.array(z.object({ ref: str, reason: str })),
  block_summary: str,
});

export const briefGenerateSchema = z.object({
  passage: str,
  big_idea: str,
  movements: z.array(z.object({ claim: str, ref: str })),
  gospel_moment: str,
  application: str,
  flags: strs,
});

export const coverageSchema = z.object({
  scope: z.enum(["block", "arc"]),
  findings: z.array(
    z.object({
      type: z.enum(["text", "gospel", "theme", "collision", "goal", "readiness"]),
      severity: z.enum(["gap", "watch", "note"]),
      weeks: strs,
      refs: strs,
      finding: str,
      suggestion: str,
    }),
  ),
  summary: str,
});

export const transcriptSchema = z.object({
  module: z.enum(["planning", "responsible_ai"]),
  answers: z.array(
    z.object({
      id: str,
      status: z.enum(["decided", "open", "dissent", "needs_review", "not_discussed"]),
      proposed_answer: z.unknown().nullable(),
      confidence: z.enum(["stated", "inferred"]),
      quotes: z.array(z.object({ text: str, speaker: str, timestamp: str })),
      dissent: str,
      notes: str,
    }),
  ),
  excluded_segments: z.array(z.object({ location: str, reason: str })),
  summary: z.object({ decided: z.number(), open: z.number(), dissent: z.number(), not_discussed: z.number() }),
});

export const moduleGenerateSchema = z.object({
  module: str,
  documents: z.array(
    z.object({ kind: z.enum(["policy", "staff_guidance", "leadership_summary"]), title: str, body_markdown: str }),
  ),
  planner_settings: z.record(z.string(), z.unknown()),
  planner_record: z.record(z.string(), z.unknown()),
  missing_sections: z.array(z.object({ section: str, needs: strs })),
});

export const evalJudgeSchema = z.object({
  track: str,
  scores: z.object({
    fidelity: z.number(),
    accuracy: z.number(),
    usefulness: z.number(),
    fit: z.number(),
    specificity: z.number(),
  }),
  low_score_quotes: z.array(z.object({ dimension: str, quote: str, why: str })),
  pass: z.boolean(),
});

export const AI_KINDS = [
  "arc_draft",
  "brief_generate",
  "coverage_check",
  "transcript_extract",
  "module_generate",
  "track_sunday",
  "track_kids",
  "track_students",
  "track_groups",
  "second_pass_review",
  "alignment_check",
  "eval_judge",
] as const;
export type AiKind = (typeof AI_KINDS)[number];

export const SCHEMAS: Record<AiKind, z.ZodType> = {
  arc_draft: arcDraftSchema,
  brief_generate: briefGenerateSchema,
  coverage_check: coverageSchema,
  transcript_extract: transcriptSchema,
  module_generate: moduleGenerateSchema,
  track_sunday: sundaySchema,
  track_kids: kidsSchema,
  track_students: studentsSchema,
  track_groups: groupsSchema,
  second_pass_review: reviewSchema,
  alignment_check: alignmentSchema,
  eval_judge: evalJudgeSchema,
};

export const PROMPT_FILES: Record<AiKind, string> = {
  arc_draft: "arc_draft.txt",
  brief_generate: "brief_generate.txt",
  coverage_check: "coverage_check.txt",
  transcript_extract: "transcript_extractor.txt",
  module_generate: "profile_policy_generator.txt",
  track_sunday: "track_sunday.txt",
  track_kids: "track_kids.txt",
  track_students: "track_students.txt",
  track_groups: "track_groups.txt",
  second_pass_review: "second_pass_review.txt",
  alignment_check: "alignment_check.txt",
  eval_judge: "eval_judge.txt",
};

export const TRACK_KINDS = ["track_sunday", "track_kids", "track_students", "track_groups"] as const;

export type SundayDraft = z.infer<typeof sundaySchema>;
export type KidsDraft = z.infer<typeof kidsSchema>;
export type StudentsDraft = z.infer<typeof studentsSchema>;
export type GroupsDraft = z.infer<typeof groupsSchema>;
export type TrackContent = SundayDraft | KidsDraft | StudentsDraft | GroupsDraft;
export type ReviewResult = z.infer<typeof reviewSchema>;
export type AlignmentResult = z.infer<typeof alignmentSchema>;
export type ArcDraftResult = z.infer<typeof arcDraftSchema>;
export type BriefGenerateResult = z.infer<typeof briefGenerateSchema>;
export type CoverageResult = z.infer<typeof coverageSchema>;
export type TranscriptResult = z.infer<typeof transcriptSchema>;
export type ModuleGenerateResult = z.infer<typeof moduleGenerateSchema>;
export type EvalJudgeResult = z.infer<typeof evalJudgeSchema>;
