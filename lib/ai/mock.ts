/**
 * Mock mode (spec rule 4). Returns fixtures for the Acts 1:1-11 benchmark input.
 * For any other input it builds a schema-valid draft from the brief itself, so
 * locking other weeks, drafting blocks and running modules also work offline.
 * Everything built here is labelled as mock; none of it is model output.
 */
import type { AiKind } from "@/lib/schemas/ai";
import { formatRef, parseReference, sameRef } from "@/lib/checks/refs";
import sundayFx from "./fixtures/track_sunday.json";
import kidsFx from "./fixtures/track_kids.json";
import studentsFx from "./fixtures/track_students.json";
import groupsFx from "./fixtures/track_groups.json";
import reviewReadyFx from "./fixtures/second_pass_review_ready.json";
import reviewKidsFx from "./fixtures/second_pass_review_kids.json";
import alignmentFx from "./fixtures/alignment_check.json";
import evalJudgeFx from "./fixtures/eval_judge.json";
import arcFx from "./fixtures/arc_draft.json";
import coverageFx from "./fixtures/coverage_check.json";
import transcriptFx from "./fixtures/transcript_extract.json";
import moduleFx from "./fixtures/module_generate.json";

type Obj = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const MOCK_NOTE = "Mock mode: this draft was built from the brief, not by the model.";

export const FIXTURES = {
  track_sunday: sundayFx,
  track_kids: kidsFx,
  track_students: studentsFx,
  track_groups: groupsFx,
  second_pass_review_ready: reviewReadyFx,
  second_pass_review_kids: reviewKidsFx,
  alignment_check: alignmentFx,
  eval_judge: evalJudgeFx,
  arc_draft: arcFx,
  coverage_check: coverageFx,
  transcript_extract: transcriptFx,
  module_generate: moduleFx,
};

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean);
const isBenchmarkWeek = (week: Obj | undefined) => !!week && sameRef(String(week.passage ?? ""), "Acts 1:1-11");

function addNote(c: Obj, note: string | undefined, label: string) {
  if (!note) return c;
  const line = `Mock regeneration: ${label} received: ${note}`;
  if (Array.isArray(c.leader_notes)) c.leader_notes.push(line);
  else c.flags = [...(c.flags ?? []), line];
  return c;
}

function trackMock(kind: AiKind, input: Obj): Obj {
  const week = (input.week ?? {}) as Obj;
  const track = (input.track ?? {}) as Obj;
  const note = (input.owner_note as string | undefined) || undefined;
  if (isBenchmarkWeek(week)) {
    const fx = { track_sunday: sundayFx, track_kids: kidsFx, track_students: studentsFx, track_groups: groupsFx }[kind as "track_sunday"];
    const c = clone(fx) as Obj;
    if (kind === "track_sunday" && track.sermon_mode === "research_only") {
      c.mode = "research_only";
      c.outline = null;
    }
    return addNote(c, note, "owner note");
  }
  const passage = String(week.passage ?? "");
  const idea = String(week.big_idea ?? "");
  const gospel = String(week.gospel_moment ?? "");
  const app = String(week.application ?? "");
  const mv: { claim: string; ref: string }[] = Array.isArray(week.movements) ? week.movements : [];
  const hq = String(week.hard_question ?? "");
  const nextBig = String((input.week as Obj)?.big_idea ?? "");
  let c: Obj;
  if (kind === "track_sunday") {
    const mode = track.sermon_mode === "research_only" ? "research_only" : "outline";
    c = {
      track: "sunday",
      mode,
      passage,
      background: [MOCK_NOTE],
      word_notes: [],
      cross_references: [],
      hard_question_notes: hq ? [hq] : [],
      outline:
        mode === "research_only"
          ? null
          : {
              title_options: [String(week.working_title || passage)],
              big_idea: idea,
              intro: { tension: "[MOCK] Name the tension this passage speaks to.", leader_story_prompt: "[LEADER STORY: a time this tension was real for you]" },
              movements: mv.map((m) => ({
                claim: m.claim,
                ref: m.ref,
                explanation: [`Read ${m.ref} aloud, then say what it says.`],
                illustration_candidates: [],
                application: app,
              })),
              gospel_moment: gospel,
              conclusion: { challenge: app },
            },
      service_notes: {
        reading: `Read ${passage} in full from your Bible.`,
        worship_theme: idea,
        theme_words: Array.isArray(week.themes) ? week.themes : [],
        response_moment: app,
      },
      flags: [],
    };
  } else if (kind === "track_kids") {
    const beats: { beat: string; read_aloud_ref: string | null }[] = [];
    if (mv.length === 2) beats.push({ beat: `Today's story is from ${passage}.`, read_aloud_ref: null });
    for (const m of mv) {
      beats.push({ beat: m.claim, read_aloud_ref: m.ref });
      beats.push({ beat: `Leader reads ${m.ref} aloud from the Bible.`, read_aloud_ref: m.ref });
    }
    c = {
      track: "kids",
      passage,
      big_idea_kids: words(idea).slice(0, 12).join(" ").replace(/[.,;:]+$/, "") + ".",
      memory_verse_ref: mv[0]?.ref ?? passage,
      church_words: [],
      opening_activity: { name: "[MOCK] Opening activity", supplies: [], steps: ["Welcome the kids."], connection: "Connect to today's big idea." },
      story_beats: beats,
      questions: {
        what_happened: "What happened in the story?",
        what_it_means: "What does this tell us about Jesus?",
        this_week: "What is one thing you can do this week?",
      },
      gospel_moment: gospel,
      response: { prayer: "Jesus, thank you for today's story. Amen.", this_week: app },
      take_home: { passage, big_idea: words(idea).slice(0, 12).join(" "), dinner_question: "What did you hear about Jesus today?", sermon_big_idea: idea },
      leader_notes: [MOCK_NOTE],
      flags: [],
    };
  } else if (kind === "track_students") {
    c = {
      track: "students",
      passage,
      big_idea_students: idea,
      opening_tension: "[MOCK] Name a tension students feel that this passage speaks to.",
      movements: mv.slice(0, 4).map((m) => ({ ref: m.ref, says: m.claim, meant_then: "[MOCK] What it meant to the first readers.", means_now: "[MOCK] What it means now." })),
      hard_question: { question: hq || "[MOCK] What does this passage leave open?", response: "[MOCK] Answer only as far as the text allows.", flagged: !hq },
      leader_story_prompt: "[LEADER STORY: a time you lived this out]",
      gospel_moment: gospel,
      group_questions: [
        "What does the passage say?",
        "What stands out, and why?",
        "What does it mean for the first readers?",
        "What does it mean for you now?",
        "What is one next step this week?",
      ],
      deeper_question: "[MOCK] A deeper question for older students.",
      weekly_challenge: app,
      parent_text: `This week we studied ${passage}. Ask your student about the big idea.`,
      flags: [MOCK_NOTE],
    };
  } else {
    c = {
      track: "groups",
      passage,
      recap: `Sunday's big idea: ${idea}`,
      icebreaker: "[MOCK] Share something from your week.",
      observation: ["What does the passage say happened?", "Who is involved?"],
      background_note: "[MOCK] A short background note for non-experts.",
      interpretation: ["What does this passage say about God?", "Why does this matter to the first readers?"],
      application: [`What is one specific step this week? (${app})`, "Who can you tell about your step?"],
      leader_tip: "[MOCK] Bring the group back to the text if it drifts.",
      gospel_moment: gospel,
      closing_prayer_prompt: "Pray for the steps named above.",
      flags: [MOCK_NOTE],
    };
  }
  void nextBig;
  return addNote(c, note, "owner note");
}

function reviewMock(input: Obj): Obj {
  const draft = (input.draft ?? {}) as Obj;
  const base = clone(draft.track === "kids" && isBenchmarkWeek(input.week) ? reviewKidsFx : reviewReadyFx) as Obj;
  base.draft_id = String(input.draft_id ?? "");
  return base;
}

function sentenceOf(text: string): string {
  const m = text.match(/^(.+?[.!?])(\s|$)/);
  return (m ? m[1] : text).slice(0, 220);
}

function alignmentMock(input: Obj): Obj {
  const brief = (input.week ?? {}) as Obj;
  const drafts: Obj[] = Array.isArray(input.drafts) ? input.drafts : [];
  const fx = clone(alignmentFx) as Obj;
  const kids = drafts.find((d) => d.track === "kids")?.content as Obj | undefined;
  const groups = drafts.find((d) => d.track === "groups")?.content as Obj | undefined;
  const take = (d: Obj): string => {
    const c = (d.content ?? {}) as Obj;
    return String(c.big_idea_kids ?? c.big_idea_students ?? c.outline?.big_idea ?? sentenceOf(String(c.recap ?? brief.big_idea ?? "")));
  };
  const glanceTracks = drafts.map((d) => ({ track: String(d.track), takeaway: take(d), status: String(d.status ?? "") }));
  const family = String(kids?.take_home?.dinner_question ?? "");
  const flagsOpen = drafts.flatMap((d) => (((d.content as Obj | undefined)?.flags as string[] | undefined) ?? []).map((f) => `${d.track}: ${f}`));
  fx.week = String(brief.passage ?? "");
  fx.week_at_a_glance = {
    passage: String(brief.passage ?? ""),
    big_idea: String(brief.big_idea ?? ""),
    gospel_moment: String(brief.gospel_moment ?? ""),
    tracks: glanceTracks,
    family_question: family,
    service_notes: {
      reading: String((drafts.find((d) => d.track === "sunday")?.content as Obj | undefined)?.service_notes?.reading ?? ""),
      theme: String((drafts.find((d) => d.track === "sunday")?.content as Obj | undefined)?.service_notes?.worship_theme ?? ""),
      response: String((drafts.find((d) => d.track === "sunday")?.content as Obj | undefined)?.service_notes?.response_moment ?? ""),
    },
    open_flags: flagsOpen,
  };
  if (!isBenchmarkWeek(brief)) {
    for (const c of fx.checks as Obj[]) {
      c.quotes = [String(brief.big_idea ?? "")].filter(Boolean);
      c.note = "Mock mode: all tracks restate the brief.";
      c.tracks = [];
    }
    const fam = (fx.checks as Obj[]).find((c) => c.item === "family_connection");
    if (fam) {
      fam.tracks = kids && groups ? ["kids", "groups"] : [];
      if (!kids) fam.note = "no kids track";
    }
  }
  return fx;
}

const ACTS_UNITS = [
  "Acts 1:1-11", "Acts 1:12-26", "Acts 2:1-13", "Acts 2:14-41", "Acts 2:42-47", "Acts 3:1-10", "Acts 3:11-26",
  "Acts 4:1-22", "Acts 4:23-37", "Acts 5:1-11", "Acts 5:12-42", "Acts 6:1-7", "Acts 6:8-7:60", "Acts 8:1-25",
  "Acts 8:26-40", "Acts 9:1-31", "Acts 9:32-43", "Acts 10:1-48", "Acts 11:1-18", "Acts 11:19-30", "Acts 12:1-25",
  "Acts 13:1-12", "Acts 13:13-52", "Acts 14:1-28", "Acts 15:1-21", "Acts 15:22-41", "Acts 16:1-15", "Acts 16:16-40",
  "Acts 17:1-15", "Acts 17:16-34", "Acts 18:1-17", "Acts 18:18-28", "Acts 19:1-20", "Acts 19:21-41", "Acts 20:1-38",
  "Acts 21:1-36", "Acts 21:37-22:29", "Acts 22:30-23:35", "Acts 24:1-27", "Acts 25:1-26:32", "Acts 27:1-44", "Acts 28:1-31",
];

function arcDraftMock(input: Obj): Obj {
  const block = (input.block ?? {}) as Obj;
  const sundays: string[] = Array.isArray(input.available_sundays) ? input.available_sundays : [];
  const range = parseReference(String(block.passage_range ?? ""));
  const units = ACTS_UNITS.filter((u) => {
    const r = parseReference(u)!;
    return !range || (r.book === range.book && (r.startChapter > range.startChapter || (r.startChapter === range.startChapter && r.startVerse >= range.startVerse)) &&
      (r.endChapter < range.endChapter || (r.endChapter === range.endChapter && r.endVerse <= range.endVerse)));
  });
  const skip: string[] = Array.isArray(input.must_skip) ? input.must_skip : [];
  const use = units.filter((u) => !skip.some((s) => sameRef(s, u)));
  const weeks = sundays.slice(0, use.length).map((date, i) => ({
    date,
    passage: use[i],
    working_title: `[MOCK] ${use[i]}`,
    big_idea_candidates: [`[MOCK] A claim drawn from ${use[i]}.`, `[MOCK] A second candidate claim from ${use[i]}.`],
    gospel_thread: "[MOCK] Where this text points to Jesus' death, resurrection, reign or return.",
    arc_goal_link: `[MOCK] Ties to the arc goal: ${String(((input.arc ?? {}) as Obj).goal ?? "").slice(0, 80)}`,
    themes: [],
    pacing_note: "",
    flags: [],
  }));
  const leftover = use.slice(weeks.length).map((u) => ({ ref: u, reason: "No Sunday left in this block (mock)." }));
  const skipped = [...skip.map((s) => ({ ref: s, reason: "Listed as must-skip." })), ...leftover];
  return {
    block: String(block.name ?? ""),
    weeks,
    skipped_passages: skipped,
    block_summary: `Mock mode: ${weeks.length} weeks assigned in canonical order.`,
  };
}

/** Mock brief: built from the week's own passage and candidates, labelled [MOCK], and valid against the brief standard. */
function briefMock(input: Obj): Obj {
  const week = (input.week ?? {}) as Obj;
  const passage = String(week.passage ?? "");
  const r = parseReference(passage);
  const first = r ? formatRef({ ...r, endChapter: r.startChapter, endVerse: r.startVerse }) : passage;
  const last = r ? formatRef({ ...r, startChapter: r.endChapter, startVerse: r.endVerse }) : passage;
  const cands: string[] = Array.isArray(week.big_idea_candidates) ? week.big_idea_candidates : [];
  return {
    passage,
    big_idea: `[MOCK] ${cands[0] ?? `A claim drawn from ${passage}.`}`.split(/\s+/).slice(0, 25).join(" "),
    movements: [
      { claim: `[MOCK] How ${passage} begins.`, ref: first },
      { claim: `[MOCK] Where ${passage} lands.`, ref: last },
    ],
    gospel_moment: "[MOCK] Where this text points to Jesus' death, resurrection, reign or return.",
    application: "[MOCK] One concrete step a listener can take this week.",
    flags: ["Mock mode: this brief was built from the passage, not by the model."],
  };
}

function coverageMock(input: Obj): Obj {
  const weeks: Obj[] = Array.isArray(input.weeks) ? input.weeks : [];
  const lead = Number(input.lock_lead_weeks ?? 4);
  const today = new Date(String(input.today ?? new Date().toISOString().slice(0, 10)) + "T00:00:00Z").getTime();
  const findings: Obj[] = [];
  const unready = weeks.filter((w) => w.status !== "locked" && new Date(w.date + "T00:00:00Z").getTime() - today <= lead * 7 * 86400000);
  for (const w of unready) {
    findings.push({
      type: "readiness",
      severity: w.status === "brief_ready" ? "watch" : "gap",
      weeks: [w.date],
      refs: [w.passage],
      finding: `${w.passage} (${w.date}) is within the ${lead}-week lock lead time and is not locked (${w.status}).`,
      suggestion: w.status === "brief_ready" ? "Option: lock it once the team has reviewed the brief." : "Option: complete the brief to the brief standard, then lock it.",
    });
  }
  const noGospel = weeks.filter((w) => !String(w.gospel_moment ?? "").trim());
  if (noGospel.length) {
    findings.push({
      type: "gospel",
      severity: noGospel.length >= 3 ? "gap" : "note",
      weeks: noGospel.map((w) => w.date),
      refs: noGospel.map((w) => w.passage),
      finding: `${noGospel.length} weeks have no gospel moment yet.`,
      suggestion: "Option: add a gospel moment as each brief is written.",
    });
  }
  return {
    scope: input.scope === "arc" ? "arc" : "block",
    findings,
    summary: findings.length ? "Mock mode: readiness and gospel checks only." : "Mock mode: nothing to report; the plan looks balanced.",
  };
}

function transcriptMock(input: Obj): Obj {
  const questions: Obj[] = Array.isArray(input.questions) ? input.questions : [];
  const text = String(input.transcript ?? "");
  const lines = text.split(/\r?\n/);
  const markers: Record<string, { kind: string; body: string; speaker: string; ts: string }[]> = {};
  const excluded: { location: string; reason: string }[] = [];
  lines.forEach((line, i) => {
    const ts = line.match(/\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?/)?.[1] ?? `line ${i + 1}`;
    const speaker = line.match(/^\s*(?:\[[^\]]+\]\s*)?([A-Z][A-Za-z ]{1,24}):\s/)?.[1] ?? "";
    const m = line.match(/\b(Decision|Open|Dissent on)\s+([A-Z]\d+)\s*:\s*(.+)$/i);
    if (m) (markers[m[2].toUpperCase()] ??= []).push({ kind: m[1].toLowerCase().startsWith("dec") ? "decision" : m[1].toLowerCase().startsWith("open") ? "open" : "dissent", body: m[3].trim(), speaker, ts });
    if (/\b(surgery|cancer|divorce|salary|fired|diagnos)/i.test(line)) excluded.push({ location: ts, reason: "A named person's health, family, conduct, finances or employment." });
  });
  const answers = questions.map((q) => {
    const ms = markers[String(q.id)] ?? [];
    const decision = [...ms].reverse().find((m) => m.kind === "decision");
    const open = [...ms].reverse().find((m) => m.kind === "open");
    const dissent = ms.filter((m) => m.kind === "dissent");
    const quotes = ms.map((m) => ({ text: m.body.split(/\s+/).slice(0, 40).join(" "), speaker: m.speaker, timestamp: m.ts }));
    if (decision) {
      return { id: q.id, status: "decided", proposed_answer: mockCoerce(q, decision.body), confidence: "stated", quotes, dissent: dissent.map((d) => d.body).join(" | "), notes: "" };
    }
    if (dissent.length) return { id: q.id, status: "dissent", proposed_answer: null, confidence: "inferred", quotes, dissent: dissent.map((d) => d.body).join(" | "), notes: "No decision was stated." };
    if (open) return { id: q.id, status: "open", proposed_answer: null, confidence: "inferred", quotes, dissent: "", notes: "Left open by the room." };
    return { id: q.id, status: "not_discussed", proposed_answer: null, confidence: "inferred", quotes: [], dissent: "", notes: "" };
  });
  const count = (s: string) => answers.filter((a) => a.status === s).length;
  return {
    module: input.module === "responsible_ai" ? "responsible_ai" : "planning",
    answers,
    excluded_segments: excluded,
    summary: { decided: count("decided"), open: count("open"), dissent: count("dissent"), not_discussed: count("not_discussed") },
  };
}

/** Turn marker text into the question's answer type where that is unambiguous. */
function mockCoerce(q: Obj, body: string): unknown {
  const opts: { value: string; label: string }[] = (Array.isArray(q.options) ? q.options : []).map((o: any) => (typeof o === "string" ? { value: o, label: o } : o)); // eslint-disable-line @typescript-eslint/no-explicit-any
  const lower = body.toLowerCase();
  const hit = (o: { value: string; label: string }) => lower.includes(o.label.toLowerCase()) || lower.includes(o.value.toLowerCase().replace(/_/g, " ")) || lower.includes(o.value.toLowerCase());
  switch (q.type) {
    case "choice":
      return opts.find(hit)?.value ?? body;
    case "multi":
      return opts.filter(hit).map((o) => o.value);
    case "number": {
      const n = body.match(/\d+/);
      return n ? Number(n[0]) : body;
    }
    case "date_range": {
      const d = body.match(/\d{4}-\d{2}-\d{2}/g);
      return d && d.length >= 2 ? { start: d[0], end: d[1] } : body;
    }
    default:
      return body;
  }
}

const dropNames: Record<string, string> = {};

function moduleMock(input: Obj): Obj {
  const templates = (input.templates ?? {}) as Record<string, string>;
  const feed: Record<string, unknown> = (input.feed_values ?? {}) as Record<string, unknown>;
  const feedQs: Record<string, string> = (input.feed_questions ?? {}) as Record<string, string>;
  const kindOf: Record<string, "policy" | "staff_guidance" | "leadership_summary"> = { policy: "policy", staff_guidance: "staff_guidance", leadership_summary: "leadership_summary" };
  const documents: Obj[] = [];
  const missing: { section: string; needs: string[] }[] = [];
  for (const [name, tpl] of Object.entries(templates)) {
    const kind = kindOf[name];
    if (!kind) continue;
    const parts = tpl.split(/\n(?=## )/);
    const kept: string[] = [];
    for (const part of parts) {
      const unresolved = new Set<string>();
      const out = renderTemplate(part, feed, unresolved);
      if (unresolved.size) {
        const heading = part.match(/^## (.+)$/m)?.[1] ?? name;
        missing.push({ section: heading, needs: [...new Set([...unresolved].map((k) => feedQs[k] ?? k))] });
      } else kept.push(out);
    }
    const body = kept.join("\n");
    documents.push({ kind, title: body.match(/^# (.+)$/m)?.[1] ?? name, body_markdown: body });
  }
  void dropNames;
  return {
    module: input.module === "planning" ? "planning" : "responsible_ai",
    documents,
    planner_settings: {},
    planner_record: {},
    missing_sections: missing,
  };
}

const present = (v: unknown) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0);

/** A small Handlebars subset: {{x}}, {{#if x}}..{{/if}}, {{#each list}}..{{/each}}. */
export function renderTemplate(tpl: string, ctx: Record<string, unknown>, unresolved: Set<string>): string {
  let out = tpl.replace(/\{\{#if ([\w.]+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (_m, key: string, inner: string) => (present(ctx[key]) ? inner : ""));
  out = out.replace(/\{\{#each ([\w.]+)\}\}\n?([\s\S]*?)\{\{\/each\}\}/g, (_m, key: string, inner: string) => {
    const list = ctx[key];
    if (!Array.isArray(list)) {
      unresolved.add(key);
      return "";
    }
    return list
      .map((item) => inner.replace(/\{\{([\w.]+)\}\}/g, (_x, k: string) => String((item as Obj)[k] ?? "")))
      .join("");
  });
  return out.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, key: string) => {
    const v = ctx[key];
    if (!present(v)) {
      unresolved.add(key);
      return "";
    }
    return Array.isArray(v) ? v.join(", ") : String(v);
  });
}

export function buildMock(kind: AiKind, input: Record<string, unknown>): unknown {
  switch (kind) {
    case "track_sunday":
    case "track_kids":
    case "track_students":
    case "track_groups":
      return trackMock(kind, input);
    case "second_pass_review":
      return reviewMock(input);
    case "alignment_check":
      return alignmentMock(input);
    case "arc_draft":
      return arcDraftMock(input);
    case "brief_generate":
      return briefMock(input);
    case "coverage_check":
      return coverageMock(input);
    case "transcript_extract":
      return transcriptMock(input);
    case "module_generate":
      return moduleMock(input);
    case "eval_judge": {
      const fx = clone(evalJudgeFx) as Obj;
      fx.track = String(input.track ?? fx.track);
      return fx;
    }
  }
}

export { formatRef };
