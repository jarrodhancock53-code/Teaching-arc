"use client";
import Link from "next/link";
import type { Block, Draft, Week } from "@/lib/data/types";
import { currentDrafts, sundaysBetween } from "@/lib/data/helpers";
import { fmtDateShort } from "@/components/status";
import { cx } from "@/components/ui";

type State = "no_passage" | "no_brief" | "brief_ready" | "locked" | "drafting" | "in_review" | "attention" | "approved";

// Eight states, one per thing a week can be waiting on: a passage, a brief, a lock, the writer, a reviewer, a fix, or nothing.
// Each is carried three ways so colour is never the only cue: a word, a symbol, and a border pattern or weight.
const STATE: Record<State, { word: string; mark: string; cell: string }> = {
  no_passage: { word: "No passage yet", mark: "\u25CB", cell: "border-2 border-dashed border-slate-500 bg-transparent text-slate-700" },
  no_brief: { word: "No brief yet", mark: "\u25D4", cell: "border-2 border-dotted border-slate-600 bg-transparent text-slate-800" },
  brief_ready: { word: "Brief ready", mark: "\u25D1", cell: "border-2 border-slate-600 bg-leaf text-slate-800" },
  locked: { word: "Locked", mark: "\u25A0", cell: "border-2 border-brand-700 bg-brand-100 text-brand-900" },
  drafting: { word: "Drafting", mark: "\u270E", cell: "border-2 border-amber-800 bg-amber-100 text-amber-900" },
  in_review: { word: "In review", mark: "\u25C9", cell: "border-4 border-double border-brand-700 bg-leaf text-brand-900" },
  attention: { word: "Needs attention", mark: "!", cell: "border-4 border-red-800 bg-red-50 text-red-800" },
  approved: { word: "Approved", mark: "\u2713", cell: "border-2 border-green-800 bg-green-100 text-green-900" },
};

/** Legend entries, in the order a week moves through them. Needs attention sits last: it can interrupt any draft stage. */
const LEGEND: State[] = ["no_passage", "no_brief", "brief_ready", "locked", "drafting", "in_review", "approved", "attention"];

function stateOf(w: Week | undefined, drafts: Draft[]): State {
  if (!w || !w.passage) return "no_passage";
  if (w.status !== "locked") return w.status === "brief_ready" ? "brief_ready" : "no_brief";
  const live = currentDrafts(drafts, w);
  if (live.length === 0) return "locked";
  // The most urgent thing wins: a draft that needs a person to fix it, then drafts still being written, then drafts waiting for approval.
  if (live.some((d) => d.status === "needs_changes" || d.status === "failed")) return "attention";
  if (live.some((d) => d.status === "queued" || d.status === "generating")) return "drafting";
  return live.every((d) => d.status === "approved") ? "approved" : "in_review";
}

/** The year at a glance: every Sunday of the arc, grouped by block. Layout only; it reads the same data as the block list below. */
export function YearStrip({ blocks, weeks, drafts, planner }: { blocks: Block[]; weeks: Week[]; drafts: Draft[]; planner: boolean }) {
  return (
    <section aria-label="The year" id="year-strip" className="mb-8">
      <ul aria-label="Key" className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-meta text-slate-800">
        {LEGEND.map((s) => (
          <li key={s} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={cx("inline-flex h-5 w-5 items-center justify-center rounded-sm border text-sm leading-none", STATE[s].cell)}>{STATE[s].mark}</span>
            {STATE[s].word}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-x-8 gap-y-5">
        {blocks.map((b) => {
          const bw = weeks.filter((w) => w.block_id === b.id);
          const dates = Array.from(new Set([...sundaysBetween(b.start_date, b.end_date), ...bw.map((w) => w.date)])).sort();
          return (
            <div key={b.id} role="group" aria-label={b.name} className="min-w-0 basis-full md:basis-auto">
              <p className="mb-1.5 text-meta font-semibold uppercase tracking-wide text-slate-700">{b.name}</p>
              {/* Phone: one scrolling row per block (the year is four short rows, each cell still a full tap target). Desktop: the row wraps. */}
              <ol className="-mx-4 flex snap-x scroll-px-4 gap-1.5 overflow-x-auto px-4 pb-2 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pb-0">
                {dates.map((date) => {
                  const w = bw.find((x) => x.date === date);
                  const s = stateOf(w, drafts);
                  const href = w ? (w.status === "locked" || !planner ? `/weeks/${w.id}/glance` : `/weeks/${w.id}/brief`) : `/arc/blocks/${b.id}`;
                  return (
                    <li key={date} className="w-[9rem] shrink-0 snap-start">
                      <Link
                        href={href}
                        aria-label={`${w?.passage || "No passage yet"}, ${fmtDateShort(date)}, ${STATE[s].word}`}
                        className={cx("flex min-h-[4.5rem] flex-col justify-between rounded-sm px-2 py-1.5 no-underline hover:brightness-95", STATE[s].cell)}
                      >
                        <span className="text-meta">{fmtDateShort(date)}</span>
                        <span className="font-serif text-[0.95rem] font-semibold leading-tight">{w?.passage ?? "—"}</span>
                        <span className="flex items-start gap-1 text-meta font-semibold"><span aria-hidden="true">{STATE[s].mark}</span>{STATE[s].word}</span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}
      </div>
    </section>
  );
}
