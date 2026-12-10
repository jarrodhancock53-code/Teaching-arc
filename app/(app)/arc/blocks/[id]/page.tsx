"use client";
import { use, useState } from "react";
import Link from "next/link";
import { useApp, useQuery } from "@/lib/data/provider";
import { Badge, Button, Card, Loading, Notice, PageTitle, RowLink } from "@/components/ui";
import { WeekBadge, fmtDate } from "@/components/status";
import { Guard } from "@/components/guard";
import { can } from "@/lib/auth/can";
import { acceptAll, acceptProposal, draftBlock, isProtectedWeek, runCoverage, type DraftProgressEvent } from "@/lib/pipeline/arc";

export default function BlockView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { me, env } = useApp();
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ tone: "red" | "green"; text: string } | null>(null);
  const [progress, setProgress] = useState<DraftProgressEvent | null>(null);
  const { data } = useQuery(async (s) => {
    const [block, weeks, drafts, reports] = await Promise.all([s.get("blocks", id), s.list("weeks"), s.list("arc_drafts", { block_id: id }), s.list("coverage_reports")]);
    return { block, weeks: weeks.filter((w) => w.block_id === id).sort((a, b) => a.date.localeCompare(b.date)), proposal: drafts[0], report: reports.find((r) => r.block_id === id && r.scope === "block") };
  }, [id]);
  if (!data || !me) return <Loading />;
  const { block, weeks, proposal, report } = data;
  if (!block) return <p>Block not found.</p>;

  const run = async (label: string, fn: () => Promise<{ ok: boolean; error?: string } & Record<string, unknown>>, okText?: (r: Record<string, unknown>) => string) => {
    setBusy(label);
    setMsg(null);
    const r = await fn();
    setBusy("");
    setMsg(r.ok ? { tone: "green", text: okText?.(r) ?? "Done." } : { tone: "red", text: r.error ?? "That did not work." });
  };
  const unfinished = !!proposal?.progress && !proposal.progress.complete;
  const draft = (resume: boolean) =>
    run("draft", async () => {
      const r = await draftBlock(env, id, me, { resume, onProgress: setProgress });
      setProgress(null);
      if (r.ok && !r.complete) return { ...r, ok: false, error: `Drafting stopped. ${r.error ?? ""} The parts that finished are kept below as proposals. Use Retry to carry on from the part that failed.` };
      return r;
    }, (r) => `Drafted ${(r.result as { weeks: unknown[] }).weeks.length} proposed weeks.`);
  const weekFor = (date: string) => weeks.find((w) => w.date === date);
  const props = proposal?.result.weeks ?? [];
  const pending = props.filter((p) => { const w = weekFor(p.date); return !(w && (w.passage === p.passage && w.working_title === p.working_title)); });
  const order = { gap: 0, watch: 1, note: 2 } as const;

  return (
    <Guard allowed={true} who="everyone">
      <PageTitle
        sub={`${block.passage_range}. ${block.start_date} to ${block.end_date}${block.theme ? `. ${block.theme}` : ""}`}
        actions={can.runArcAI(me) ? (
          <>
            <Button variant={weeks.length === 0 ? "primary" : "secondary"} disabled={!!busy} onClick={() => draft(false)}>{busy === "draft" ? "Drafting…" : "Draft this block"}</Button>
            <Button variant="secondary" disabled={!!busy || unfinished} title={unfinished ? "Finish the draft first" : undefined} onClick={() => run("cov", () => runCoverage(env, "block", id, me), () => "Coverage updated.")}>{busy === "cov" ? "Checking…" : "Check coverage"}</Button>
          </>
        ) : undefined}
      >
        {block.name}
      </PageTitle>
      {can.runArcAI(me) && (
        <div className="mb-4">
          {busy === "draft" ? (
            <Notice>
              <span role="status">
                {progress
                  ? `Drafting weeks ${[...progress.done.map((p) => `${p.from} to ${p.to}`), `${progress.current?.from} to ${progress.current?.to}`].join(", ")} of ${progress.total}…`
                  : "Starting…"}{" "}
                A full quarter can take a few minutes. Keep this page open.
              </span>
            </Notice>
          ) : (
            <p className="text-meta text-slate-700">Drafting is done in parts of 4 to 6 weeks, so a full quarter can take a few minutes.</p>
          )}
        </div>
      )}
      {unfinished && busy !== "draft" && can.runArcAI(me) && (
        <div className="mb-4">
          <Notice tone="amber">
            <p>{proposal!.progress!.error ?? "This draft is not finished."} {proposal!.result.weeks.length} of {proposal!.progress!.total} weeks are drafted. Coverage can be checked once the draft is finished.</p>
            <div className="mt-2"><Button small disabled={!!busy} onClick={() => draft(true)}>Retry the failed part</Button></div>
          </Notice>
        </div>
      )}
      {msg && <div className="mb-4"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      {!can.runArcAI(me) && <div className="mb-4"><Notice>Block drafting and coverage are for planners and admins. You can read everything here.</Notice></div>}

      {props.length > 0 && can.editArc(me) && (
        <Card className="mb-5" title="Proposed weeks" actions={<Button disabled={!!busy || pending.length === 0} onClick={() => run("all", () => acceptAll(env, id, props, me).then((r) => ({ ok: true, ...r })), (r) => `Accepted ${r.accepted} weeks, skipped ${r.skipped}.`)}>Accept all</Button>}>
          <p className="mb-3 text-slate-700">These are proposals. Nothing changes until you accept a week. Weeks that already have a big idea are never overwritten.</p>
          {pending.length === 0 && <p>All proposals have been accepted.</p>}
          <ul className="space-y-3">
            {pending.map((p) => {
              const w = weekFor(p.date);
              return (
                <li key={p.date} className="rounded-md border border-slate-300 bg-leaf p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>{fmtDate(p.date)}: {p.passage}</strong>
                    <Button small disabled={!!busy || (!!w && isProtectedWeek(w))} onClick={() => run("one" + p.date, () => acceptProposal(env, id, p, me), () => `Accepted ${p.passage}.`)}>Accept week</Button>
                  </div>
                  <p>{p.working_title}</p>
                  <ul className="ml-5 list-disc">{p.big_idea_candidates.map((c, i) => <li key={i}>{c} <Badge>candidate</Badge></li>)}</ul>
                  <p className="text-meta">Gospel thread: {p.gospel_thread}</p>
                  {p.pacing_note && <p className="text-meta">Pacing: {p.pacing_note}</p>}
                  {p.flags.map((f, i) => <p key={i} className="text-meta text-amber-900">Flag: {f}</p>)}
                </li>
              );
            })}
          </ul>
          {proposal!.result.skipped_passages.length > 0 && (
            <div className="mt-3">
              <p className="font-medium">Skipped passages</p>
              <ul className="ml-5 list-disc">{proposal!.result.skipped_passages.map((s, i) => <li key={i}>{s.ref}: {s.reason}</li>)}</ul>
            </div>
          )}
          <p className="mt-3 text-slate-700">{proposal!.result.block_summary}</p>
        </Card>
      )}

      <Card title="Weeks in this block">
        {weeks.length === 0 && <p className="text-slate-700">No weeks yet. A planner can draft this block.</p>}
        <ul className="-mx-3 divide-y divide-slate-200">
          {weeks.map((w) => (
            <li key={w.id}>
              <RowLink labelled href={w.status === "locked" ? `/weeks/${w.id}` : `/weeks/${w.id}/brief`}>
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <strong>{fmtDate(w.date)}: {w.passage}</strong>
                  <span className="flex items-center gap-3">
                    <WeekBadge status={w.status} />
                    <span className="font-medium text-brand-800">{can.editArc(me) && w.status !== "locked" ? "Edit brief" : "Open"}</span>
                  </span>
                </span>
                {w.working_title && <span className="block">{w.working_title}</span>}
                {w.big_idea ? <span className="block text-meta"><strong>Big idea:</strong> {w.big_idea}</span> : w.big_idea_candidates.length > 0 ? (
                  <span className="block text-meta"><strong>Candidates:</strong><span className="mt-0.5 block">{w.big_idea_candidates.map((c, i) => <span key={i} className="block">{c}</span>)}</span></span>
                ) : null}
                {w.gospel_thread && <span className="block text-meta"><strong>Gospel thread:</strong> {w.gospel_thread}</span>}
              </RowLink>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mt-5" title="Coverage">
        {!report ? <p className="text-slate-700">No coverage report yet.{can.runArcAI(me) ? " Use Check coverage." : ""}</p> : (
          <div className="space-y-3">
            <p>{report.report.summary}</p>
            {(["gap", "watch", "note"] as const).map((sev) => {
              const f = report.report.findings.filter((x) => x.severity === sev);
              if (!f.length) return null;
              return (
                <div key={sev}>
                  <h3 className="font-semibold capitalize"><Badge tone={sev === "gap" ? "red" : sev === "watch" ? "amber" : "gray"}>{sev}</Badge></h3>
                  <ul className="mt-1 space-y-2">
                    {f.sort((a, b) => order[a.severity] - order[b.severity]).map((x, i) => (
                      <li key={i}>
                        <p>{x.finding}</p>
                        <p className="text-meta text-slate-700">Weeks: {x.weeks.map((d, k) => { const w = weekFor(d); return <span key={d}>{k > 0 && ", "}{w ? <Link href={w.status === "locked" ? `/weeks/${w.id}` : `/weeks/${w.id}/brief`}>{d}</Link> : d}</span>; })} {x.refs.length > 0 && `(${x.refs.join(", ")})`}</p>
                        <p className="text-meta">{x.suggestion}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </Guard>
  );
}
