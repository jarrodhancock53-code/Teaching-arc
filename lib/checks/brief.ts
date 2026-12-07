import { isInside, parseReference } from "./refs";

export interface BriefInput {
  passage: string | null;
  big_idea: string | null;
  movements: { claim: string; ref: string }[] | null;
  gospel_moment: string | null;
  application: string | null;
}

export function wordCount(s: string | null | undefined): number {
  const t = (s ?? "").trim();
  return t ? t.split(/\s+/).length : 0;
}

/** Brief standard (section 7.3). Returns what is missing; empty array = ready. */
export function briefProblems(b: BriefInput): string[] {
  const out: string[] = [];
  const passage = b.passage ? parseReference(b.passage) : null;
  if (!passage) out.push("Passage must be a valid reference, such as Acts 1:1-11.");
  if (!b.big_idea?.trim()) out.push("Big idea is empty.");
  else if (wordCount(b.big_idea) > 25) out.push(`Big idea is ${wordCount(b.big_idea)} words; the limit is 25.`);
  const mv = b.movements ?? [];
  if (mv.length < 2 || mv.length > 4) out.push("Add 2 to 4 movements.");
  mv.forEach((m, i) => {
    if (!m.claim?.trim()) out.push(`Movement ${i + 1} needs a claim.`);
    const r = m.ref ? parseReference(m.ref) : null;
    if (!r) out.push(`Movement ${i + 1} needs a valid reference.`);
    else if (passage && !isInside(r, passage)) out.push(`Movement ${i + 1} reference ${m.ref} is outside ${b.passage}.`);
  });
  if (!b.gospel_moment?.trim()) out.push("Gospel moment is empty.");
  if (!b.application?.trim()) out.push("Application is empty.");
  return out;
}

export const briefReady = (b: BriefInput) => briefProblems(b).length === 0;
