"use client";
import Link from "next/link";
import { useApp, useQuery } from "@/lib/data/provider";
import { Badge, Card, Loading, PageTitle, RowLink } from "@/components/ui";
import { fmtDate, fmtDateShort } from "@/components/status";
import { ReadOnlyNote } from "@/components/guard";
import { YearStrip } from "@/components/year-strip";
import { can } from "@/lib/auth/can";
import { currentDrafts, sundaysBetween } from "@/lib/data/helpers";

export default function ArcBoard() {
  const { me, tracks } = useApp();
  const { data } = useQuery(async (s) => {
    const [arcs, blocks, weeks, drafts] = await Promise.all([s.list("arcs"), s.list("blocks"), s.list("weeks"), s.list("drafts")]);
    return { arc: arcs[0], blocks: blocks.sort((a, b) => a.sort - b.sort), weeks, drafts };
  });
  if (!data || !me) return <Loading />;
  const { arc, blocks, weeks, drafts } = data;
  const planner = can.editArc(me);
  if (!arc) return <p>No arc yet. An admin can create one by adopting the Planning module.</p>;
  const interruptions = arc.interruptions;
  const generating = tracks.filter((t) => t.enabled && t.generates);

  return (
    <div>
      <PageTitle sub={`${arc.subject}, ${arc.start_date} to ${arc.end_date}. ${arc.goal}`}>Arc board</PageTitle>
      {!planner && <div className="mb-4"><ReadOnlyNote>You can look at the arc but not change it. Planners and admins edit it.</ReadOnlyNote></div>}
      <YearStrip blocks={blocks} weeks={weeks} drafts={drafts} planner={planner} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {blocks.map((b) => {
          const bw = weeks.filter((w) => w.block_id === b.id).sort((a, c) => a.date.localeCompare(c.date));
          const blockInterruptions = interruptions.filter((i) => i.date >= b.start_date && i.date <= b.end_date);
          const items = [...bw.map((w) => ({ date: w.date, w })), ...blockInterruptions.map((i) => ({ date: i.date, i }))].sort((a, c) => a.date.localeCompare(c.date));
          const empty = sundaysBetween(b.start_date, b.end_date).length;
          const lockedCount = bw.filter((w) => w.status === "locked").length;
          return (
            // One grouping cue: the block is a single bordered card and its weeks are hairline-separated rows.
            <section key={b.id} aria-label={b.name} className="border-t border-slate-300 pt-4">
              <h2 className="text-lg font-semibold"><Link href={`/arc/blocks/${b.id}`} className="inline-flex min-h-11 items-center no-underline hover:underline">{b.name}</Link></h2>
              <p className="text-meta text-slate-700">{b.passage_range}. {b.start_date} to {b.end_date}</p>
              {bw.length > 0 && (
                <div className="mt-2">
                  <p className="text-meta font-medium">{lockedCount} of {bw.length} locked</p>
                  <div aria-hidden="true" className="mt-1 h-1.5 rounded-full bg-slate-200"><div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.round((lockedCount / bw.length) * 100)}%` }} /></div>
                </div>
              )}
              <ul className="-mx-3 mt-2 divide-y divide-slate-200">
                {items.map((it) =>
                  "w" in it && it.w ? (() => {
                    const w = it.w;
                    const locked = w.status === "locked";
                    const live = locked ? currentDrafts(drafts, w) : [];
                    const approved = live.filter((d) => d.status === "approved").length;
                    return (
                      <li key={w.id}>
                        <RowLink href={locked || !planner ? `/weeks/${w.id}/glance` : `/weeks/${w.id}/brief`} quiet={locked}>
                          <span className="flex items-center justify-between gap-2">
                            <span className={locked ? "" : "font-medium"}>{w.passage}</span>
                            {locked ? <span className="text-meta">{approved} of {live.length || generating.length} approved</span> : w.status === "brief_ready" ? <Badge tone="amber">Brief ready</Badge> : null}
                          </span>
                          <span className="block truncate text-meta text-slate-700">{fmtDateShort(w.date)}{w.working_title ? ` \u00b7 ${w.working_title}` : ""}</span>
                        </RowLink>
                      </li>
                    );
                  })() : (
                    <li key={"i" + it.date} className="px-3 py-2.5 text-slate-700">
                      <span className="block text-meta">{fmtDateShort(it.date)}</span>
                      <span className="block">{"i" in it && it.i ? it.i.reason : ""} (outside the arc)</span>
                    </li>
                  ),
                )}
              </ul>
              {bw.length === 0 && (
                <p className="mt-2 text-slate-700">
                  No weeks yet ({empty} Sundays in this block). {planner ? <Link href={`/arc/blocks/${b.id}`} className="flex min-h-11 items-center font-medium">Draft this block</Link> : null}
                </p>
              )}
            </section>
          );
        })}
      </div>
      <Card className="mt-5" title="Sundays outside the arc">
        {interruptions.length === 0 ? <p>None.</p> : <ul>{interruptions.map((i) => <li key={i.date}>{fmtDate(i.date)}: {i.reason}</li>)}</ul>}
      </Card>
    </div>
  );
}
