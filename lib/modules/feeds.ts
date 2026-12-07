/**
 * Turns confirmed answers into plain-language values keyed by the template
 * placeholders they feed, so the generator (model or mock) never sees raw values.
 */
import type { Member, Track, Church } from "@/lib/data/types";
import { defaultDraftScope, normOptions, humanize, TRACK_LABELS, selectedTracks, type ModuleDef, type Question } from "./engine";

export function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

const PHRASES: Record<string, Record<string, string>> = {
  D2: { yes: "church-managed accounts with model training turned off", no: "accounts each person chooses" },
  T3: { yes: "checked against a real source before use", no: "not required to be checked against a source" },
  X1: { never: "never (we do not label AI help)", mostly_ai: "content is mostly AI-generated", always: "AI helped in any way" },
  X3: { no: "may not", factual_only: "may only share facts like service times, and may not otherwise", yes: "may" },
  U3: { encourage: "we encourage AI use", allow_with_limits: "we allow AI use with limits", approved_only: "we allow only approved uses" },
  B3: { not_at_all: "not at all", research_only: "research and fact-checking only", outlining: "research and outlining" },
  B4: { yes: "allowed", with_disclosure: "allowed, with disclosure", no: "not allowed" },
};

const REVIEW_CYCLE: Record<string, string> = { every_6_months: "every six months", annually: "once a year" };

export interface FeedContext {
  members: Member[];
  tracks?: Track[];
  church?: Church;
}

const memberName = (id: unknown, ms: Member[]) => ms.find((m) => m.id === id)?.name ?? "";

/** Human text for one answer; used by review screens and the generator input. */
export function answerText(q: Question, v: unknown, ctx: FeedContext): string {
  if (v === undefined || v === null) return "";
  const phrase = PHRASES[q.id]?.[String(v)];
  if (phrase) return phrase;
  const opts = normOptions(q.options);
  switch (q.type) {
    case "choice":
      return opts.find((o) => o.value === v)?.label ?? humanize(String(v));
    case "multi":
      return joinList((v as string[]).map((x) => (opts.find((o) => o.value === x)?.label ?? humanize(x)).toLowerCase()));
    case "person":
      return memberName(v, ctx.members);
    case "person_list":
      return joinList((v as string[]).map((id) => memberName(id, ctx.members)).filter(Boolean));
    case "date_range": {
      const r = v as { start?: string; end?: string };
      return `${r.start ?? ""} to ${r.end ?? ""}`;
    }
    case "list":
      return (v as Record<string, unknown>[]).map((row) => Object.values(row).filter(Boolean).join(": ")).join("; ");
    case "short_upload":
      return (v as { text?: string }).text ?? "";
    case "number":
      return String(v);
    default:
      return typeof v === "string" ? v : JSON.stringify(v);
  }
}

/** Feed values and feed-to-question map for the generator. */
export function buildFeeds(def: ModuleDef, answers: Record<string, unknown>, ctx: FeedContext): { feed_values: Record<string, unknown>; feed_questions: Record<string, string> } {
  const values: Record<string, unknown> = {};
  const fq: Record<string, string> = {};
  const put = (key: string, val: unknown, qid: string) => {
    fq[key] = qid;
    if (val !== undefined && val !== null && val !== "") values[key] = val;
  };

  if (def.module === "responsible_ai") {
    for (const q of def.questions) {
      const v = answers[q.id];
      for (const feed of q.feeds ?? []) {
        if (!feed.startsWith("policy.")) continue;
        if (q.id === "A1") {
          const r = (v ?? {}) as { owners?: string[]; owner?: string[]; review_cycle?: string };
          const owners = r.owners ?? r.owner ?? [];
          if (feed === "policy.owner") put(feed, joinList(owners.map((id) => memberName(id, ctx.members)).filter(Boolean)), q.id);
          if (feed === "policy.review_cycle") put(feed, r.review_cycle ? REVIEW_CYCLE[r.review_cycle] ?? humanize(r.review_cycle) : "", q.id);
          continue;
        }
        if (q.id === "U2") {
          put(feed, (Array.isArray(v) ? (v as Record<string, string>[]) : []).map((r) => `${r.tool} (${r.account ?? "unknown"} account)`).join("; "), q.id);
          continue;
        }
        put(feed, v === undefined ? "" : answerText(q, v, ctx), q.id);
      }
    }
    if (ctx.church) put("profile.tradition", ctx.church.profile.tradition, "profile");
    return { feed_values: values, feed_questions: fq };
  }

  // planning
  const q = (id: string) => def.questions.find((x) => x.id === id)!;
  const a = answers;
  const range = a["D1"] as { start?: string; end?: string } | undefined;
  put("arc.start", range?.start, "D1");
  put("arc.end", range?.end, "D1");
  put("arc.subject", a["D2"], "D2");
  put("arc.structure", a["D3"] ? answerText(q("D3"), a["D3"], ctx).toLowerCase() : "", "D3");
  put("arc.goal", a["D5"], "D5");
  const ints = (a["D4"] as { date: string; reason: string }[] | undefined) ?? [];
  put("arc.interruptions", ints.map((i) => `${i.date} (${i.reason})`).join(", ") || "none planned", "D4");
  put("profile.tradition", (a["T1"] as { text?: string } | undefined)?.text, "T1");
  const t2 = a["T2"] as { default?: string } | undefined;
  put("profile.translation", t2?.default, "T2");
  put("profile.sensitive_topics", a["T3"], "T3");
  put("profile.gospel_response", a["T6"], "T6");
  put("rhythm.lock_lead_weeks", a["R1"], "R1");
  put("rhythm.block_planning", a["R3"] ? answerText(q("R3"), a["R3"], ctx).toLowerCase() : "", "R3");
  put("rhythm.retro", a["R4"], "R4");
  put("goals.outcomes", a["S1"], "S1");
  put("goals.measures", a["S2"] ? answerText(q("S2"), a["S2"], ctx) : "", "S2");
  const d6 = a["D6"] as { arc_owner?: string } | undefined;
  put("roles.arc_owner", memberName(d6?.arc_owner, ctx.members), "D6");
  const tracks = selectedTracks(a);
  const per = (id: string) => ((a[id] as { tracks?: Record<string, unknown> } | undefined)?.tracks ?? (a[id] as Record<string, unknown> | undefined) ?? {}) as Record<string, unknown>;
  const align = per("A4");
  const owners = per("O1");
  const leads = per("R2");
  const ages = per("A2");
  const scope = per("T4");
  put(
    "tracks",
    tracks.map((t) => ({
      name: TRACK_LABELS[t] ?? humanize(t),
      age_range: String(ages[t] ?? ""),
      alignment: humanize(String(t === "sunday" ? "same_text" : align[t] ?? "")).toLowerCase(),
      owner: memberName(owners[t], ctx.members),
      lead_weeks: String(leads[t] ?? a["R1"] ?? ""),
    })),
    "A1",
  );
  put(
    "ai.draft_scope_by_track",
    tracks.map((t) => `${TRACK_LABELS[t] ?? humanize(t)}: ${humanize(String(scope[t] ?? defaultDraftScope(t))).toLowerCase()}`).join("; "),
    "T4",
  );
  return { feed_values: values, feed_questions: fq };
}
