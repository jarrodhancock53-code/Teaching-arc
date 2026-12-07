/** Questionnaire engine (spec 6.1): generic over /modules/*.json by question type. */
import type { ModuleName } from "@/lib/data/types";

export interface Option {
  value: string;
  label: string;
  default?: boolean;
}
export interface FieldDef {
  key: string;
  type: string;
  options?: (string | Option)[];
}
export interface Question {
  id: string;
  part: string;
  text: string;
  type: "short" | "long" | "choice" | "multi" | "number" | "date_range" | "list" | "person" | "person_list" | "person_multi" | "short_upload" | "per_track";
  options?: (string | Option)[];
  fields?: FieldDef[];
  required?: boolean;
  feeds?: string[];
  item_type?: string;
  include_default?: boolean;
  prefill_from?: string;
  note?: string;
  v1_note?: string;
  min?: number;
  max?: number;
  default?: number;
  mapping?: Record<string, string>;
}
export interface ModuleDef {
  module: ModuleName;
  title: string;
  price: string;
  parts: { key: string; title: string; intro?: string }[];
  questions: Question[];
}

export const normOptions = (opts: (string | Option)[] | undefined): Option[] =>
  (opts ?? []).map((o) => (typeof o === "string" ? { value: o, label: humanize(o) } : o));

export function humanize(v: string): string {
  const s = v.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const TRACK_LABELS: Record<string, string> = {
  sunday: "Sunday",
  preschool: "Preschool",
  kids: "Kids",
  middle_school: "Middle school",
  high_school: "High school",
  students: "Students",
  young_adults: "Young adults",
  groups: "Small groups",
  mens_womens: "Men's and women's",
  worship: "Worship",
};
export const GENERATING_TRACKS = ["sunday", "kids", "students", "groups"];

/** Track keys chosen in A1 (planning). */
export function selectedTracks(answers: Record<string, unknown>): string[] {
  const a1 = answers["A1"];
  if (!Array.isArray(a1)) return [];
  // Middle school and high school share the one combined "students" track.
  const keys = (a1 as string[]).map((k) => (k === "middle_school" || k === "high_school" ? "students" : k));
  return [...new Set(keys)];
}

/**
 * Tracks that get a row in a per_track question. Planning A4 ("How closely should each track follow
 * Sunday?") has no row for Sunday: it is the anchor, so its alignment is always same_text.
 */
export function perTrackKeys(q: Pick<Question, "id">, answers: Record<string, unknown>): string[] {
  const tracks = selectedTracks(answers);
  return q.id === "A4" ? tracks.filter((t) => t !== "sunday") : tracks;
}

/** Value that counts as "answered". Required questions gate Submit. */
export function isAnswered(q: Question, v: unknown, answers: Record<string, unknown> = {}): boolean {
  if (v === undefined || v === null) return false;
  switch (q.type) {
    case "short":
    case "long":
    case "person":
      return typeof v === "string" && v.trim().length > 0;
    case "choice":
      return typeof v === "string" && v.length > 0;
    case "number":
      return typeof v === "number" && !Number.isNaN(v);
    case "multi":
    case "person_list":
      return Array.isArray(v) && v.length > 0;
    case "date_range": {
      const r = v as { start?: string; end?: string };
      return !!r.start && !!r.end && r.start <= r.end;
    }
    case "list":
      return Array.isArray(v) && v.length > 0 && (v as Record<string, unknown>[]).every((row) => Object.values(row).some((x) => String(x ?? "").trim()));
    case "short_upload": {
      const r = v as { text?: string; file_name?: string | null };
      return !!(r.text?.trim() || r.file_name);
    }
    case "person_multi": {
      if (q.fields) {
        const r = v as Record<string, unknown>;
        return q.fields.every((f) => {
          // Responsible AI A1 keeps its "owner" field as a list under "owners".
          const fv = f.key === "owner" ? (r.owners ?? r.owner) : r[f.key];
          if (f.key === "owner") return Array.isArray(fv) ? fv.length > 0 : typeof fv === "string" && fv.length > 0;
          if (f.type === "person_list") return Array.isArray(fv) && fv.length > 0;
          return typeof fv === "string" && fv.length > 0;
        });
      }
      return Array.isArray(v) && v.length > 0;
    }
    case "per_track": {
      const tracks = selectedTracks(answers);
      if (!tracks.length) return false;
      const r = v as { default?: string; tracks?: Record<string, unknown> } & Record<string, unknown>;
      if (q.include_default) return !!r.default && String(r.default).length > 0;
      const per = (r.tracks ?? r) as Record<string, unknown>;
      return perTrackKeys(q, answers).every((t) => {
        const x = per[t];
        if (q.item_type === "number") return typeof x === "number";
        if (q.item_type === "list") return Array.isArray(x) && x.length > 0;
        return typeof x === "string" ? x.trim().length > 0 : !!x;
      });
    }
  }
}

export function requiredMissing(def: ModuleDef, answers: Record<string, unknown>): Question[] {
  return def.questions.filter((q) => q.required && !isAnswered(q, answers[q.id], answers));
}

export function partProgress(def: ModuleDef, partKey: string, answers: Record<string, unknown>): { answered: number; total: number } {
  const qs = def.questions.filter((q) => q.part === partKey);
  return { answered: qs.filter((q) => isAnswered(q, answers[q.id], answers)).length, total: qs.length };
}

/** Pre-selected options ("default": true) for questions with no value yet. */
export function defaultAnswers(def: ModuleDef): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const q of def.questions) {
    const def_ = normOptions(q.options).filter((o) => o.default);
    if (!def_.length) continue;
    if (q.type === "multi") out[q.id] = def_.map((o) => o.value);
    else if (q.type === "choice") out[q.id] = def_[0].value;
    else if (q.type === "per_track" && q.include_default) out[q.id] = { default: def_[0].value, tracks: {} };
  }
  for (const q of def.questions) if (q.type === "number" && q.default !== undefined) out[q.id] = q.default;
  return out;
}

/**
 * AI draft scope when T4 is left open (owner decision): Sunday gets an outline, the other generating
 * tracks a full draft, everything else nothing. An adopted Responsible AI run (B1/B3) still wins.
 */
export function defaultDraftScope(key: string, rai?: Record<string, unknown> | null): string {
  if (rai) {
    const pre = t4Prefill(rai, [key])[key];
    if (pre) return pre;
  }
  if (key === "sunday") return "outline";
  return GENERATING_TRACKS.includes(key) ? "full" : "none";
}

/** T4 prefill from the adopted Responsible AI run (B1), and sunday from B3. */
export function t4Prefill(rai: Record<string, unknown> | null, tracks: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  if (!rai) return out;
  const b1 = (rai["B1"] as string[] | undefined) ?? [];
  const map: Record<string, [string, string]> = { kids: ["kids_lessons", "full"], students: ["student_outlines", "full"], groups: ["group_guides", "full"] };
  for (const t of tracks) {
    if (map[t]) out[t] = b1.includes(map[t][0]) ? map[t][1] : "none";
    else if (t !== "sunday") out[t] = "none";
  }
  if (tracks.includes("sunday")) out["sunday"] = sundayScopeFromB3(rai["B3"] as string | undefined);
  return out;
}

export function sundayScopeFromB3(b3: string | undefined): string {
  return b3 === "outlining" ? "outline" : b3 === "research_only" ? "prompts_only" : "none";
}
export function sermonModeFromB3(b3: string | undefined): "disabled" | "research_only" | "outline" {
  return b3 === "outlining" ? "outline" : b3 === "not_at_all" ? "disabled" : "research_only";
}
