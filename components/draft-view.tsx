"use client";
import { draftBlocks } from "@/lib/export/render";
import type { ReviewResult, TrackContent } from "@/lib/schemas/ai";
import type { CheckResult } from "@/lib/checks/checks";
import { Badge, Notice } from "@/components/ui";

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
      <article className="space-y-1">
        {rendered.map(({ b, notes }, i) => {
          const body =
            b.type === "h1" ? <h2 className="mt-2 text-2xl font-semibold">{b.text}</h2>
            : b.type === "h2" ? <h3 className="mt-5 text-xl font-semibold">{b.text}</h3>
            : b.type === "h3" ? <h4 className="mt-3 text-lg font-semibold">{b.text}</h4>
            : b.type === "li" ? <p className="ml-5 list-item">{b.text}</p>
            : <p>{b.text}</p>;
          if (!notes.length) return <div key={i}>{body}</div>;
          return (
            <div key={i} className="grid gap-3 md:grid-cols-[1fr_18rem]">
              <div className="rounded bg-amber-50 px-2 ring-1 ring-amber-300">{body}</div>
              <div className="space-y-2">
                {notes.map((n, k) => (
                  <aside key={k} className="rounded border border-amber-700 bg-amber-50 p-2 text-[0.95rem]">
                    <Badge tone={n.verdict === "fail" ? "red" : "amber"}>{n.item.replace(/_/g, " ")}: {n.verdict}</Badge>
                    <p className="mt-1">{n.note}</p>
                    {n.fix && <p className="mt-1">Fix: {n.fix}</p>}
                  </aside>
                ))}
              </div>
            </div>
          );
        })}
      </article>
    </div>
  );
}
