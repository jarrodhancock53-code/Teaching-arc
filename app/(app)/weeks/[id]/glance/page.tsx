"use client";
import { use } from "react";
import Link from "next/link";
import { useApp, useQuery } from "@/lib/data/provider";
import { Badge, Button, Card, Loading, Notice, PageTitle } from "@/components/ui";
import { DraftBadge, fmtDate } from "@/components/status";
import { AllApproved, allTracksApproved } from "@/components/success";
import { currentDrafts, memberName } from "@/lib/data/helpers";

export default function Glance({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { me, tracks, members } = useApp();
  const { data } = useQuery(async (s) => {
    const [week, drafts, aligns] = await Promise.all([s.get("weeks", id), s.list("drafts", { week_id: id }), s.list("week_alignments", { week_id: id })]);
    return { week, drafts, aligns };
  }, [id]);
  if (!data || !me) return <Loading />;
  const { week, drafts, aligns } = data;
  if (!week) return <p>Week not found.</p>;
  const align = aligns.find((a) => a.week_version === week.version);
  const live = currentDrafts(drafts, week);
  const g = align?.glance;
  const expected = tracks.filter((t) => t.enabled && t.generates).length;

  return (
    <div>
      <PageTitle actions={g ? <Button variant="secondary" onClick={() => window.print()}>Print</Button> : undefined} sub={`${fmtDate(week.date)}. Read-only summary for staff and the worship lead.`}>Week at a glance: {week.passage}</PageTitle>
      {week.status !== "locked" && <Notice>This week is not locked, so there are no drafts to summarise yet. The brief so far: {week.big_idea || "no big idea yet"}.</Notice>}
      {week.status === "locked" && !g && <Notice>The alignment check has not finished yet. Check back after the drafts are reviewed.</Notice>}
      {g && (
        <div className="space-y-5">
          {allTracksApproved(live, expected) && <AllApproved count={expected} />}
          <Card title="Brief" className="break-inside-avoid">
            <p><strong>Passage:</strong> {g.passage}</p>
            <p><strong>Big idea:</strong> {g.big_idea}</p>
            <p><strong>Gospel moment:</strong> {g.gospel_moment}</p>
          </Card>
          <Card title="Tracks">
            <ul className="space-y-3">
              {tracks.filter((t) => t.enabled && t.generates).map((t) => {
                const d = live.find((x) => x.track_id === t.id);
                const line = g.tracks.find((x) => x.track === t.key);
                return (
                  <li key={t.id} className="break-inside-avoid flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <strong>{t.name}</strong> <span className="text-slate-700">(owner {memberName(members, t.owner_member_id)})</span>
                      <p>{line?.takeaway ?? "No takeaway yet."}</p>
                    </div>
                    {/* Status is read live from the drafts so approvals show at once, before the alignment re-runs. */}
                    {d ? <DraftBadge status={d.status} /> : <Badge>No draft</Badge>}
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card title="Family take-home question" className="break-inside-avoid"><p>{g.family_question || "No kids track."}</p></Card>
          {(g.service_notes.reading || g.service_notes.theme || g.service_notes.response) && (
            <Card title="Sunday service notes">
              <ul>
                {g.service_notes.reading && <li><strong>Reading:</strong> {g.service_notes.reading}</li>}
                {g.service_notes.theme && <li><strong>Theme:</strong> {g.service_notes.theme}</li>}
                {g.service_notes.response && <li><strong>Response:</strong> {g.service_notes.response}</li>}
              </ul>
            </Card>
          )}
          <Card title="Open flags" className="break-inside-avoid">
            {g.open_flags.length === 0 ? <p>None.</p> : <ul className="ml-5 list-disc">{g.open_flags.map((f, i) => <li key={i}>{f}</li>)}</ul>}
          </Card>
          <p className="text-meta text-slate-700 print:hidden">Updated {new Date(align!.updated_at).toLocaleString()}. {tracks.length ? <Link href="/arc" className="inline-flex min-h-11 items-center">Back to the arc</Link> : null}</p>
        </div>
      )}
    </div>
  );
}
