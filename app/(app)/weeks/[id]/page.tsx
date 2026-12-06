"use client";
import { use, useState } from "react";
import Link from "next/link";
import { useApp, useQuery } from "@/lib/data/provider";
import { Badge, Button, Card, Notice, PageTitle } from "@/components/ui";
import { DraftBadge, WeekBadge, fmtDate } from "@/components/status";
import { Guard } from "@/components/guard";
import { can } from "@/lib/auth/can";
import { activeRuns, retryDraft } from "@/lib/pipeline/pipeline";
import { currentDrafts, memberName } from "@/lib/data/helpers";
import { weekSummary, isActiveDraft } from "@/lib/pipeline/transitions";

export default function WeekView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { me, env, tracks, members } = useApp();
  const [msg, setMsg] = useState("");
  const { data } = useQuery(async (s) => {
    const [week, drafts, aligns] = await Promise.all([s.get("weeks", id), s.list("drafts", { week_id: id }), s.list("week_alignments", { week_id: id })]);
    return { week, drafts, aligns };
  }, [id]);
  if (!data || !me) return <p>Loading…</p>;
  const { week, drafts, aligns } = data;
  if (!week) return <p>Week not found.</p>;
  const allowed = can.viewWeekDetail(me, tracks);
  const live = currentDrafts(drafts, week);
  const summary = weekSummary(week, drafts.filter((d) => d.week_version === week.version));
  const align = aligns.find((a) => a.week_version === week.version);
  const generating = tracks.filter((t) => t.enabled && t.generates);
  const done = live.filter((d) => !isActiveDraft(d)).length;
  const progressing = live.some(isActiveDraft);

  return (
    <Guard allowed={allowed} who="planners, admins and track owners">
      <PageTitle sub={`${fmtDate(week.date)}${week.working_title ? `. ${week.working_title}` : ""}`} actions={<><WeekBadge status={week.status} /><Badge tone="blue">{summary}</Badge><Link href={`/weeks/${id}/glance`}>Week at a glance</Link>{can.editArc(me) && <Link href={`/weeks/${id}/brief`}>Brief{week.status === "locked" ? " / unlock" : ""}</Link>}</>}>
        {week.passage}
      </PageTitle>
      {msg && <div className="mb-4"><Notice tone="red">{msg}</Notice></div>}

      <Card title="Brief summary" className="mb-5">
        <dl className="grid gap-x-6 gap-y-2 md:grid-cols-[10rem_1fr]">
          <dt className="font-medium">Big idea</dt><dd>{week.big_idea || "Not set"}</dd>
          <dt className="font-medium">Movements</dt>
          <dd><ol className="ml-5 list-decimal">{week.movements.map((m, i) => <li key={i}>{m.claim} <span className="text-slate-700">({m.ref})</span></li>)}</ol></dd>
          <dt className="font-medium">Gospel moment</dt><dd>{week.gospel_moment || "Not set"}</dd>
          <dt className="font-medium">Application</dt><dd>{week.application || "Not set"}</dd>
          {week.hard_question && (<><dt className="font-medium">Hard question</dt><dd>{week.hard_question}</dd></>)}
        </dl>
        {week.status === "locked" && <p className="mt-3 text-[0.95rem] text-slate-700">Locked at version {week.version} by {memberName(members, week.locked_by)}.</p>}
      </Card>

      {week.status !== "locked" ? (
        <Notice>This week is not locked yet, so there are no drafts. {can.editArc(me) ? <Link href={`/weeks/${id}/brief`}>Open the brief</Link> : null}</Notice>
      ) : (
        <>
          {progressing && <div className="mb-4"><Notice title={`Drafting: ${done} of ${live.length} tracks done`}>Drafts, reviews and the alignment check run in this browser tab. Keep it open.</Notice></div>}
          <div className="grid gap-4 md:grid-cols-2">
            {generating.map((t) => {
              const d = live.find((x) => x.track_id === t.id);
              const interrupted = d && isActiveDraft(d) && !activeRuns.has(d.id);
              return (
                <Card key={t.id} title={t.name} actions={d ? <DraftBadge status={d.status} /> : <Badge>No draft</Badge>}>
                  <p className="text-[0.95rem] text-slate-700">Owner: {memberName(members, t.owner_member_id)}{t.backup_member_id ? `. Backup: ${memberName(members, t.backup_member_id)}` : ""}</p>
                  {d?.content && <p className="mt-2">{(d.content as { big_idea_kids?: string; big_idea_students?: string; outline?: { big_idea?: string } | null; recap?: string }).big_idea_kids ?? (d.content as { big_idea_students?: string }).big_idea_students ?? (d.content as { outline?: { big_idea?: string } | null }).outline?.big_idea ?? (d.content as { recap?: string }).recap?.slice(0, 160)}</p>}
                  {d?.review && <p className="mt-2 text-[0.95rem]">Review: <Badge tone={d.review.overall === "ready" ? "green" : d.review.overall === "needs_changes" ? "red" : "amber"}>{d.review.overall.replace("_", " ")}</Badge></p>}
                  {d?.owner_edits.last_error && <p className="mt-2 text-red-800">{d.owner_edits.last_error}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {d && d.content && <Link href={`/weeks/${id}/tracks/${t.key}`}>Open draft</Link>}
                    {d && (d.status === "failed" || interrupted) && can.retryDraft(me, t) && (
                      <Button small variant="secondary" onClick={async () => { const r = await retryDraft(env, d.id, me); if (!r.ok) setMsg(r.error); }}>Retry</Button>
                    )}
                    {d && !can.regenerateTrack(me, t) && d.content && <span className="text-[0.95rem] text-slate-700">Only {memberName(members, t.owner_member_id)} can regenerate.</span>}
                  </div>
                </Card>
              );
            })}
          </div>
          <Card className="mt-5" title="Alignment across tracks">
            {!align ? <p className="text-slate-700">{progressing ? "Runs when every track has been reviewed." : "No alignment result yet."}</p> : (
              <ul className="space-y-3">
                {align.result.checks.map((c, i) => (
                  <li key={i}>
                    <Badge tone={c.verdict === "pass" ? "green" : c.verdict === "fail" ? "red" : "amber"}>{c.item.replace(/_/g, " ")}: {c.verdict}</Badge>
                    <p className="mt-1">{c.note}</p>
                    {c.verdict !== "pass" && c.fix && <p className="text-[0.95rem]">Fix: {c.fix}</p>}
                    {c.quotes.map((q, k) => <p key={k} className="ml-3 border-l-2 border-slate-300 pl-3 text-[0.95rem] text-slate-700">{q}</p>)}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </Guard>
  );
}
