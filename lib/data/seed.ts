/** Seed data (spec 0.6): Sample Church, loaded on first visit and on reset. */
import { emptyDoc, type StoreDoc } from "./browser-store";
import type { Draft, Member, Track, Week, Church, ModuleRun, ModuleOutputs, Block, Role } from "./types";
import { runChecks } from "@/lib/checks/checks";
import { FIXTURES, renderTemplate } from "@/lib/ai/mock";
import type { ModuleDef } from "@/lib/modules/engine";
import { buildFeeds } from "@/lib/modules/feeds";
import type { TrackContent, ReviewResult, AlignmentResult } from "@/lib/schemas/ai";

export interface SeedContent {
  evalInput: {
    profile: Record<string, string>;
    church: { groups_cadence: string };
    week: Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    tracks: Record<string, string>[];
  };
  modules: { planning: ModuleDef; responsible_ai: ModuleDef };
  templates: { policy: string; staff_guidance: string; leadership_summary: string };
}

let n = 0;
const uid = () => `seed-${(++n).toString().padStart(4, "0")}-${Math.random().toString(16).slice(2, 10)}`;

const Q1_WEEKS: { date: string; passage: string; title: string }[] = [
  { date: "2027-01-03", passage: "Acts 1:1-11", title: "Not Alone, Not Done" },
  { date: "2027-01-10", passage: "Acts 1:12-26", title: "Waiting Together" },
  { date: "2027-01-17", passage: "Acts 2:1-13", title: "The Spirit Comes" },
  { date: "2027-01-24", passage: "Acts 2:14-41", title: "Peter Preaches" },
  { date: "2027-01-31", passage: "Acts 2:42-47", title: "A Shared Life" },
  { date: "2027-02-07", passage: "Acts 3:1-10", title: "Rise and Walk" },
  { date: "2027-02-14", passage: "Acts 3:11-26", title: "Turn and Be Refreshed" },
  { date: "2027-02-21", passage: "Acts 4:1-22", title: "Boldness Before the Council" },
  { date: "2027-02-28", passage: "Acts 4:23-37", title: "Prayer and Generosity" },
  { date: "2027-03-07", passage: "Acts 5:1-11", title: "Truth in the Church" },
  { date: "2027-03-14", passage: "Acts 5:12-42", title: "Obey God Rather Than People" },
  { date: "2027-03-21", passage: "Acts 6:1-7", title: "Serving Together" },
];

export function buildSeed(content: SeedContent, now = new Date()): StoreDoc {
  n = 0;
  const doc = emptyDoc();
  const ts = now.toISOString();
  const stamp = { created_at: ts, updated_at: ts };
  const churchId = uid();

  const mk = (name: string, email: string, roles: Role[], lock = false): Member => ({
    id: uid(), church_id: churchId, ...stamp, clerk_user_id: null, email, name, roles, lock_authority: lock, invited_at: ts, joined_at: ts,
  });
  const pastor = mk("Pastor Pat", "pat@example.org", ["admin", "planner", "track_owner"], true);
  const associate = mk("Associate Alex", "alex@example.org", ["planner"]);
  const kidsLead = mk("Kids lead Kim", "kim@example.org", ["track_owner"]);
  const studentsLead = mk("Students lead Sam", "sam@example.org", ["track_owner"]);
  const groupsLead = mk("Groups lead Gale", "gale@example.org", ["track_owner"]);
  const elder = mk("Elder Eli", "eli@example.org", ["viewer"]);
  doc.tables.members.push(pastor, associate, kidsLead, studentsLead, groupsLead, elder);
  doc.meta.actingMemberId = pastor.id;

  const { evalInput } = content;
  const church: Church = {
    id: churchId, ...stamp,
    name: "Sample Church",
    profile: { ...(evalInput.profile as Church["profile"]), church_name: "Sample Church" },
    ai_settings: {
      sermon_mode: "outline",
      allowed_drafts: ["group_guides", "kids_lessons", "student_outlines", "announcements", "emails", "meeting_summaries"],
      human_only: ["sermons", "pastoral_care", "prayer_responses", "people_decisions", "doctrinal_statements"],
      doctrine_reviewer: pastor.id,
      disclosure: "mostly_ai",
      disclosure_text: "This guide was drafted with AI and reviewed by a leader.",
    },
    groups_cadence: evalInput.church.groups_cadence,
    rhythm: { lock_lead_weeks: 4, block_planning: "start_of_quarter", retro: "At the end of each block, with the planning team.", notify_on_change: [pastor.id, associate.id] },
    export: { destination: "both" },
    google_tokens_encrypted: null,
    drive_folder_id: null,
  };
  doc.tables.churches.push(church);

  const trackDefs: { key: string; name: string; owner: Member; backup: Member | null; lead: number }[] = [
    { key: "sunday", name: "Sunday", owner: pastor, backup: null, lead: 4 },
    { key: "kids", name: "Kids", owner: kidsLead, backup: groupsLead, lead: 3 },
    { key: "students", name: "Students", owner: studentsLead, backup: kidsLead, lead: 3 },
    { key: "groups", name: "Small groups", owner: groupsLead, backup: studentsLead, lead: 2 },
  ];
  const tracks: Track[] = trackDefs.map((d) => {
    const src = evalInput.tracks.find((t) => t.key === d.key)!;
    return {
      id: uid(), church_id: churchId, ...stamp, key: d.key, name: d.name,
      age_range: src.age_range, alignment: src.alignment as Track["alignment"], translation: src.translation,
      ai_draft_scope: src.ai_draft_scope as Track["ai_draft_scope"],
      sermon_mode: d.key === "sunday" ? "outline" : null,
      enabled: true, generates: true,
      owner_member_id: d.owner.id, backup_member_id: d.backup?.id ?? null, lead_weeks: d.lead, curriculum: null,
    };
  });
  doc.tables.tracks.push(...tracks);

  // ---- modules (both adopted)
  const ctx = { members: doc.tables.members, church };
  const raiAnswers: Record<string, unknown> = {
    U1: ["announcements", "sermon_research"],
    U2: [{ tool: "ChatGPT", account: "personal" }],
    U3: "allow_with_limits",
    U4: "Accuracy, and people's private information ending up in tools we don't control.",
    D1: ["prayer_requests", "care_notes", "giving", "children", "member_contacts", "personnel"],
    D2: "yes",
    D3: pastor.id,
    B1: ["announcements", "emails", "group_guides", "kids_lessons", "student_outlines", "meeting_summaries"],
    B2: ["sermons", "pastoral_care", "prayer_responses", "people_decisions", "doctrinal_statements"],
    B3: "outlining",
    B4: "no",
    T1: pastor.id,
    T2: "We set it aside and bring it to the doctrine reviewer. Scripture and our tradition win.",
    T3: "yes",
    X1: "mostly_ai",
    X2: "This guide was drafted with AI and reviewed by a leader.",
    X3: "no",
    A1: { owners: [pastor.id], review_cycle: "annually" },
    A2: "Tell Pastor Pat or the church office.",
    A3: ["staff", "leadership"],
    A4: { text: "", file_name: null },
  };
  const planAnswers: Record<string, unknown> = {
    D1: { start: "2027-01-03", end: "2027-12-26" },
    D2: "Acts",
    D3: "quarterly_blocks",
    D4: [{ date: "2027-03-28", reason: "Easter" }],
    D5: "Our people can say how the Spirit sends the church, and each takes one step of witness where they already are.",
    D6: { arc_owner: pastor.id, lock_authority: [pastor.id] },
    A1: ["sunday", "kids", "students", "groups"],
    A2: { tracks: { sunday: "adults", kids: "K-5", students: "grades 6-12", groups: "adults" } },
    A3: { tracks: {} },
    A4: { tracks: { sunday: "same_text", kids: "same_text", students: "same_text", groups: "same_text" } },
    A5: "weekly_after",
    A6: "no",
    T1: { text: "Global Methodist", file_name: null },
    T2: { default: "NIV", tracks: { kids: "NIrV" } },
    T3: "",
    T4: { tracks: { sunday: "outline", kids: "full", students: "full", groups: "full" } },
    T5: evalInput.profile.voice,
    T6: evalInput.profile.gospel_response,
    O1: { tracks: { sunday: pastor.id, kids: kidsLead.id, students: studentsLead.id, groups: groupsLead.id } },
    O2: { tracks: { kids: groupsLead.id, students: kidsLead.id, groups: studentsLead.id } },
    O3: ["staff", "leadership"],
    O4: "both",
    O5: [pastor.id, associate.id],
    R1: 4,
    R2: { tracks: { sunday: 4, kids: 3, students: 3, groups: 2 } },
    R3: "start_of_quarter",
    R4: "At the end of each block, with the planning team.",
    S1: "People can name their Jerusalem and have started a conversation there.",
    S2: ["group_attendance", "stories"],
    S3: "",
  };
  const makeRun = (module: ModuleRun["module"], answers: Record<string, unknown>, docs: { kind: ModuleOutputs["documents"][number]["kind"]; tpl: string }[]): ModuleRun => {
    const def = content.modules[module];
    const { feed_values, feed_questions } = buildFeeds(def, answers, ctx);
    const documents: ModuleOutputs["documents"] = [];
    const missing: ModuleOutputs["missing_sections"] = [];
    const feed = { church_name: "Sample Church", date: ts.slice(0, 10), adopting_body: "the leadership team", ...feed_values };
    for (const d of docs) {
      const kept: string[] = [];
      for (const part of d.tpl.split(/\n(?=## )/)) {
        const un = new Set<string>();
        const out = renderTemplate(part, feed, un);
        if (un.size) missing.push({ section: part.match(/^## (.+)$/m)?.[1] ?? d.kind, needs: [...un].map((k) => feed_questions[k] ?? k) });
        else kept.push(out);
      }
      const body = kept.join("\n");
      documents.push({ kind: d.kind, title: body.match(/^# (.+)$/m)?.[1] ?? d.kind, body_markdown: body });
    }
    return {
      id: uid(), church_id: churchId, ...stamp, module, path: "solo", status: "adopted", answers, extraction: null, transcript_path: null, keep_transcript: false,
      outputs: { documents, planner_settings: {}, planner_record: {}, missing_sections: missing },
      confirmed_by: pastor.id, confirmed_at: ts, adopted_by: pastor.id, adopted_at: ts,
    };
  };
  doc.tables.module_runs.push(
    makeRun("responsible_ai", raiAnswers, [{ kind: "policy", tpl: content.templates.policy }, { kind: "staff_guidance", tpl: content.templates.staff_guidance }]),
    makeRun("planning", planAnswers, [{ kind: "leadership_summary", tpl: content.templates.leadership_summary }]),
  );

  // ---- arc and blocks
  const arcId = uid();
  doc.tables.arcs.push({
    id: arcId, church_id: churchId, ...stamp, subject: "Acts", start_date: "2027-01-03", end_date: "2027-12-26", structure: "quarterly_blocks",
    goal: planAnswers.D5 as string, interruptions: [{ date: "2027-03-28", reason: "Easter" }],
  });
  const blockDefs = [
    { name: "Q1: The Spirit Comes", s: "2027-01-03", e: "2027-03-21", r: "Acts 1:1-6:7", theme: "The Spirit comes and the church is born" },
    { name: "Q2: The Church Scatters", s: "2027-03-28", e: "2027-06-27", r: "Acts 6:8-12:25", theme: "" },
    { name: "Q3: The Mission Goes Out", s: "2027-07-04", e: "2027-09-26", r: "Acts 13:1-19:20", theme: "" },
    { name: "Q4: Faithful to the End", s: "2027-10-03", e: "2027-12-26", r: "Acts 19:21-28:31", theme: "" },
  ];
  const blocks: Block[] = blockDefs.map((b, i) => ({ id: uid(), church_id: churchId, ...stamp, arc_id: arcId, name: b.name, start_date: b.s, end_date: b.e, passage_range: b.r, theme: b.theme, sort: i }));
  doc.tables.blocks.push(...blocks);

  // ---- weeks
  const wk = evalInput.week;
  const blank = { big_idea: "", big_idea_candidates: [] as string[], movements: [], gospel_moment: "", application: "", hard_question: "", themes: [] as string[], preacher_notes: "", gospel_thread: "", status: "planned" as const, version: 0, locked_by: null, locked_at: null };
  const weeks: Week[] = Q1_WEEKS.map((w) => ({ id: uid(), church_id: churchId, ...stamp, block_id: blocks[0].id, date: w.date, passage: w.passage, working_title: w.title, ...blank }));
  const [w1, w2, w3] = weeks;
  Object.assign(w1, {
    big_idea: wk.big_idea, movements: wk.movements, gospel_moment: wk.gospel_moment, application: wk.application, hard_question: wk.hard_question,
    themes: wk.themes, preacher_notes: wk.preacher_notes, gospel_thread: "The risen Jesus reigns and will return; he sends his Spirit.",
    status: "locked", version: 1, locked_by: pastor.id, locked_at: ts,
  });
  Object.assign(w2, {
    big_idea: "God's people wait together in prayer, and he gives them the witnesses the mission needs.",
    big_idea_candidates: ["God's people wait together in prayer, and he gives them the witnesses the mission needs."],
    movements: [
      { claim: "The believers wait together in constant prayer.", ref: "Acts 1:12-14" },
      { claim: "Scripture shapes how they deal with the loss of Judas.", ref: "Acts 1:15-20" },
      { claim: "They choose a witness to the resurrection and trust God's choice.", ref: "Acts 1:21-26" },
    ],
    gospel_moment: "The risen Jesus is what every witness testifies to, and he builds a community around his resurrection.",
    application: "Pray with one other person this week about the step of witness you named.",
    hard_question: "Why did they cast lots to choose Matthias?",
    themes: ["prayer", "community", "witness"],
    gospel_thread: "Witnesses to the resurrection (1:22).",
    status: "brief_ready",
  });
  Object.assign(w3, {
    big_idea: "The Spirit comes with power, and every language hears the wonders of God.",
    big_idea_candidates: ["The Spirit comes with power, and every language hears the wonders of God."],
    movements: [{ claim: "The Spirit fills them and they speak in other languages.", ref: "Acts 2:1-4" }],
    themes: ["Spirit", "witness"],
  });
  doc.tables.weeks.push(...weeks);

  // ---- drafts for Acts 1:1-11 (the four benchmark drafts, in review) and alignment
  const fx: Record<string, TrackContent> = {
    sunday: FIXTURES.track_sunday as unknown as TrackContent,
    kids: FIXTURES.track_kids as unknown as TrackContent,
    students: FIXTURES.track_students as unknown as TrackContent,
    groups: FIXTURES.track_groups as unknown as TrackContent,
  };
  for (const t of tracks) {
    const c = JSON.parse(JSON.stringify(fx[t.key])) as TrackContent;
    const checks = runChecks(c, { passage: w1.passage, mode: t.key === "sunday" ? "outline" : null, briefMovements: w1.movements });
    const id = uid();
    const rev = JSON.parse(JSON.stringify(t.key === "kids" ? FIXTURES.second_pass_review_kids : FIXTURES.second_pass_review_ready)) as ReviewResult;
    rev.draft_id = id;
    const d: Draft = {
      id, church_id: churchId, ...stamp, week_id: w1.id, track_id: t.id, week_version: 1, status: "in_review", content: c, auto_checks: checks, review: rev, attempts: 1,
      owner_edits: { history: [{ kind: "generated", at: ts, by: null, content: c }] },
      approved_by: null, approved_at: null, exported_at: null, export_doc_id: null,
    };
    doc.tables.drafts.push(d);
    doc.tables.notifications.push({ id: uid(), church_id: churchId, ...stamp, member_id: t.owner_member_id!, kind: "draft_ready", entity: "draft", entity_id: id, read_at: null, message: `${t.name} draft for ${w1.passage} is ready for your review.` });
  }
  const al = JSON.parse(JSON.stringify(FIXTURES.alignment_check)) as AlignmentResult;
  doc.tables.week_alignments.push({ id: uid(), church_id: churchId, ...stamp, week_id: w1.id, week_version: 1, result: al, glance: al.week_at_a_glance });
  doc.tables.audit_log.push({ id: uid(), church_id: churchId, ...stamp, actor_member_id: pastor.id, action: "week.lock", entity: "week", entity_id: w1.id, detail: { version: 1, passage: w1.passage, seeded: true } });
  return doc;
}
