"use client";
import { draftBlocks } from "@/lib/export/render";
import type { ReviewResult, TrackContent } from "@/lib/schemas/ai";
import type { CheckResult } from "@/lib/checks/checks";
import { Notice, cx } from "@/components/ui";

const norm = (s: string) => s.toLowerCase().replace(/[“”"]/g, "").replace(/\s+/g, " ").trim();

/** Review notes pinned beside the draft lines they quote. */
export function DraftView({ content, review, checks }: { content: TrackContent; review: ReviewResult | null; checks: CheckResult[] | null }) {
  const blocks = draftBlocks(content);
  const findings = (review?.checks ?? []).filter((c) => c.verdict !== "pass");
  const matched = new Set<number>();
  const notesFor = (text: string) =>
    findings
      .map((f, i) => ({ f, i }))
      .filter(({ f }) => f.quote && (norm(text).includes(norm(f.quote)) || norm(f.quote).includes(norm(text))) && norm(text).length > 8)
      .map((x) => {
        matched.add(x.i);
        return x.f;
      });
  const rendered = blocks.map((b) => ({ b, notes: b.type === "h1" || b.type === "h2" || b.type === "h3" ? [] : notesFor(b.text) }));
  const unpinned = findings.filter((_, i) => !matched.has(i));
  const failed = (checks ?? []).filter((c) => !c.ok);

  return (
    <div>
      {failed.length > 0 && (
        <div className="mb-4 space-y-2">
          {failed.map((c) => (
            <Notice key={c.id} tone={c.severity === "fail" ? "red" : "amber"} title={c.severity === "fail" ? "Automated check failed" : "Automated check flag"}>
              <p>{c.label}. {c.detail}</p>
            </Notice>
          ))}
        </div>
      )}
      {unpinned.length > 0 && (
        <div className="mb-4 space-y-2">
          {unpinned.map((f, i) => (
            <Notice key={i} tone={f.verdict === "fail" ? "red" : "amber"} title={`Review: ${f.item.replace(/_/g, " ")} (${f.verdict})`}>
              <p>{f.note}</p>
              {f.fix && <p>Fix: {f.fix}</p>}
            </Notice>
          ))}
        </div>
      )}
      <article className="font-serif text-[1.0625rem] leading-[1.65] [font-optical-sizing:auto]">
        {rendered.map(({ b, notes }, i) => {
          const body =
            b.type === "h1" ? <h2 className="text-2xl font-semibold leading-tight">{b.text}</h2>
            : b.type === "h2" ? <h3 className="mt-8 border-t border-slate-300 pt-4 text-xl font-semibold leading-snug">{b.text}</h3>
            : b.type === "h3" ? <h4 className="mt-4 text-lg font-semibold">{b.text}</h4>
            : b.type === "li" ? <p className="my-1.5 ml-5 list-item marker:text-slate-600">{b.text}</p>
            : <p className="my-2">{b.text}</p>;
          if (!notes.length) return <div key={i}>{body}</div>;
          // A flagged line keeps its place in the draft. The finding sits right under it, in the status colour, with its full label.
          return (
            <div key={i}>
              <div className="-mx-2 rounded-sm bg-amber-50 px-2">{body}</div>
              {notes.map((n, k) => {
                const fail = n.verdict === "fail";
                return (
                  <aside key={k} role="note" className={cx("my-2 ml-5 border-y-2 px-3 py-2.5 font-sans text-base leading-normal", fail ? "border-red-800 bg-red-50" : "border-amber-700 bg-amber-50")}>
                    <p className={cx("flex items-center gap-2 text-lg font-bold", fail ? "text-red-800" : "text-amber-900")}>
                      <span aria-hidden="true" className={cx("inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-sm leading-none text-white", fail ? "bg-red-800" : "bg-amber-800")}>!</span>
                      {n.item.replace(/_/g, " ")}: {n.verdict}
                    </p>
                    <p className="mt-1">{n.note}</p>
                    {n.fix && <p className="mt-1">Fix: {n.fix}</p>}
                  </aside>
                );
              })}
            </div>
          );
        })}
      </article>
    </div>
  );
}
