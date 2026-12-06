/** Transcript handling (spec 6.2): normalize, chunk, merge. Pure functions so they can be unit tested. */
import type { TranscriptResult } from "@/lib/schemas/ai";

export const MAX_TRANSCRIPT_BYTES = 2 * 1024 * 1024;
const CHARS_PER_TOKEN = 4;
export const CHUNK_TOKENS = 12000;
export const OVERLAP_TOKENS = 500;

/** WebVTT to "[timestamp] Speaker: text" lines. Plain text passes through unchanged. */
export function normalizeTranscript(raw: string, filename = ""): string {
  const text = raw.replace(/\r\n?/g, "\n");
  if (!/\.vtt$/i.test(filename) && !/^WEBVTT/.test(text.trim())) return text.trim();
  const out: string[] = [];
  const lines = text.split("\n");
  let ts = "";
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || /^WEBVTT/.test(line) || /^(NOTE|STYLE|REGION)\b/.test(line)) continue;
    const t = line.match(/^(?:\d+\s*)?((?:\d{1,2}:)?\d{2}:\d{2})(?:\.\d+)?\s+-->/);
    if (t) {
      ts = t[1].split(":").length === 2 ? `00:${t[1]}` : t[1].padStart(8, "0");
      continue;
    }
    if (/^\d+$/.test(line)) continue;
    const v = line.match(/^<v\s+([^>]+)>(.*?)(?:<\/v>)?$/);
    const body = (v ? v[2] : line).replace(/<[^>]+>/g, "").trim();
    if (!body) continue;
    out.push(`[${ts}] ${v ? `${v[1].trim()}: ` : ""}${body}`);
  }
  return out.join("\n");
}

/** Splits at paragraph or speaker-line boundaries, about CHUNK_TOKENS each, with OVERLAP_TOKENS of overlap. */
export function chunkTranscript(text: string, chunkTokens = CHUNK_TOKENS, overlapTokens = OVERLAP_TOKENS): string[] {
  const max = chunkTokens * CHARS_PER_TOKEN;
  const overlap = overlapTokens * CHARS_PER_TOKEN;
  if (text.length <= max) return [text];
  // Units: lines (each speaker turn is a line); very long lines are split on sentences.
  const units: string[] = [];
  for (const line of text.split("\n")) {
    if (line.length <= max / 4) units.push(line);
    else units.push(...(line.match(/[^.!?]+[.!?]*\s*/g) ?? [line]));
  }
  const chunks: string[] = [];
  let cur: string[] = [];
  let len = 0;
  for (const u of units) {
    if (len + u.length + 1 > max && cur.length) {
      chunks.push(cur.join("\n"));
      // carry back units totalling about `overlap` characters
      const carry: string[] = [];
      let c = 0;
      for (let i = cur.length - 1; i >= 0 && c < overlap; i--) {
        carry.unshift(cur[i]);
        c += cur[i].length + 1;
      }
      cur = carry;
      len = c;
    }
    cur.push(u);
    len += u.length + 1;
  }
  if (cur.length) chunks.push(cur.join("\n"));
  return chunks;
}

type Answer = TranscriptResult["answers"][number];
export interface MergedAnswer extends Answer {
  /** every chunk's dissent, kept */
  dissent: string;
}
export interface MergedExtraction {
  module: string;
  answers: MergedAnswer[];
  excluded_segments: { location: string; reason: string }[];
}

const hasValue = (a: Answer) => a.proposed_answer !== null && a.proposed_answer !== undefined && a.proposed_answer !== "";

/**
 * Merge rules: for each question, the latest chunk with a `stated` answer wins;
 * otherwise the latest `inferred`; all dissent from every chunk is kept; excluded
 * segments are concatenated.
 */
export function mergeExtractions(results: TranscriptResult[]): MergedExtraction {
  const ids: string[] = [];
  for (const r of results) for (const a of r.answers) if (!ids.includes(a.id)) ids.push(a.id);
  const answers: MergedAnswer[] = ids.map((id) => {
    const all = results.map((r) => r.answers.find((a) => a.id === id)).filter((a): a is Answer => !!a);
    const withValue = all.filter(hasValue);
    const stated = [...withValue].reverse().find((a) => a.confidence === "stated");
    const inferred = [...withValue].reverse().find((a) => a.confidence === "inferred");
    const chosen = stated ?? inferred;
    const dissent = [...new Set(all.map((a) => a.dissent.trim()).filter(Boolean))].join(" | ");
    const quotes = all.flatMap((a) => a.quotes);
    if (chosen) {
      return { ...chosen, quotes: chosen.quotes.length ? chosen.quotes : quotes, dissent };
    }
    // No value anywhere: report the strongest status seen (dissent, then open, then needs_review, else not discussed).
    const order = ["dissent", "open", "needs_review", "decided", "not_discussed"] as const;
    const status = order.find((s) => all.some((a) => a.status === s)) ?? "not_discussed";
    const latest = [...all].reverse().find((a) => a.status === status) ?? all[all.length - 1];
    return { ...latest, status: dissent && status === "not_discussed" ? "dissent" : status, proposed_answer: null, quotes, dissent };
  });
  return { module: results[0]?.module ?? "planning", answers, excluded_segments: results.flatMap((r) => r.excluded_segments) };
}
