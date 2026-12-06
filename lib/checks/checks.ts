import type { TrackContent } from "@/lib/schemas/ai";
import { findReferences, inBookAndChapterRange, isInside, parseReference, sameRef, formatRef } from "./refs";
import { wordCount } from "./brief";

export type CheckSeverity = "fail" | "flag";
export interface CheckResult {
  id: string;
  label: string;
  ok: boolean;
  severity: CheckSeverity; // what a failure means: "fail" is a hard fail, "flag" is a note for the leader
  detail: string;
}

export interface CheckContext {
  passage: string;
  mode?: "research_only" | "outline" | null; // sunday only
  briefMovements: { claim: string; ref: string }[];
}

/** Collect every string in the draft with a path, for reference scanning. */
export function collectStrings(value: unknown, path = ""): { path: string; text: string }[] {
  if (typeof value === "string") return [{ path, text: value }];
  if (Array.isArray(value)) return value.flatMap((v, i) => collectStrings(v, `${path}[${i}]`));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) => collectStrings(v, path ? `${path}.${k}` : k));
  }
  return [];
}

const OUTSIDE_LIMIT = 2;

function outsideRefs(content: TrackContent, passageText: string): string[] {
  const passage = parseReference(passageText);
  if (!passage) return [];
  const outside = new Set<string>();
  for (const { text } of collectStrings(content)) {
    for (const r of findReferences(text, passage)) {
      if (!inBookAndChapterRange(r, passage)) outside.add(formatRef(r));
    }
  }
  return [...outside];
}

function longQuotedScripture(content: TrackContent, passageText: string): string[] {
  const passage = parseReference(passageText);
  const hits: string[] = [];
  for (const { text } of collectStrings(content)) {
    const refs = findReferences(text, passage);
    if (!refs.length) continue;
    const re = /["“]([^"”]+)["”]/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      if (wordCount(m[1]) <= 25) continue;
      const near = refs.some((r) => {
        const quoteStart = m!.index;
        const quoteEnd = m!.index + m![0].length;
        return (r.index >= quoteEnd && r.index - quoteEnd <= 15) || (r.index + r.text.length <= quoteStart && quoteStart - (r.index + r.text.length) <= 15);
      });
      if (near) hits.push(m[1].slice(0, 60) + "…");
    }
  }
  return hits;
}

function gospelMoment(c: TrackContent): string {
  if (c.track === "sunday") return c.outline?.gospel_moment ?? "";
  return c.gospel_moment ?? "";
}

/** Automated checks from section 5.4. Schema validity is handled by the call wrapper. */
export function runChecks(content: TrackContent, ctx: CheckContext): CheckResult[] {
  const out: CheckResult[] = [];
  const add = (id: string, label: string, ok: boolean, severity: CheckSeverity, detail: string) =>
    out.push({ id, label, ok, severity, detail: ok ? "" : detail });

  const outside = outsideRefs(content, ctx.passage);
  add(
    "scripture_range",
    "Scripture references stay inside the passage (cross-references: 2 at most)",
    outside.length <= OUTSIDE_LIMIT,
    "fail",
    `${outside.length} references outside ${ctx.passage}: ${outside.join(", ")}`,
  );

  const longQuotes = longQuotedScripture(content, ctx.passage);
  add("long_quote", "No quoted Scripture over 25 words", longQuotes.length === 0, "flag", `Long quote: ${longQuotes.join("; ")}`);

  const gm = gospelMoment(content);
  // A sunday draft in research_only mode has no outline, so the gospel moment is not required there.
  const gospelRequired = !(content.track === "sunday" && content.mode === "research_only");
  add("gospel_moment", "Gospel moment is not empty", !gospelRequired || gm.trim().length > 0, "fail", "The gospel moment is empty.");

  if (content.track === "kids") {
    const n = wordCount(content.big_idea_kids);
    add("kids_big_idea", "Kids big idea is 12 words or fewer", n > 0 && n <= 12, "fail", `Kids big idea is ${n} words.`);
    const b = content.story_beats.length;
    add("kids_beats", "Kids story beats: 5 to 8", b >= 5 && b <= 8, "fail", `There are ${b} story beats.`);
  }
  if (content.track === "groups") {
    const n = content.observation.length + content.interpretation.length + content.application.length;
    add("group_questions", "Group questions total 4 to 6", n >= 4 && n <= 6, "fail", `There are ${n} questions.`);
  }
  if (content.track === "students") {
    const n = content.group_questions.length;
    add("student_questions", "Students group questions: exactly 5", n === 5, "fail", `There are ${n} group questions.`);
  }
  if (content.track === "sunday") {
    if (ctx.mode === "research_only") {
      add("sunday_null_outline", "Outline is null in research-only mode", content.outline === null, "fail", "Research-only mode must not include an outline.");
    } else {
      const o = content.outline;
      let ok = !!o && o.movements.length === ctx.briefMovements.length;
      if (ok && o) ok = o.movements.every((m, i) => sameRef(m.ref, ctx.briefMovements[i].ref));
      add("sunday_movements", "Outline movements match the brief in count and order", ok, "fail", o ? "Outline movements differ from the brief's movements." : "Outline is missing.");
    }
    const longNotes = [...content.background, ...(content.outline?.movements.flatMap((m) => m.explanation) ?? [])].filter(
      (n) => wordCount(n) > 25,
    );
    add("note_length", "Notes are 25 words or fewer each", longNotes.length === 0, "flag", `${longNotes.length} notes are over 25 words.`);
  }
  return out;
}

export const hardFails = (r: CheckResult[]) => r.filter((c) => !c.ok && c.severity === "fail");
export const flags = (r: CheckResult[]) => r.filter((c) => !c.ok && c.severity === "flag");

export { isInside };
