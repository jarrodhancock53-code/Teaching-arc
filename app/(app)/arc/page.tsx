"use client";
import Link from "next/link";
import { useApp, useQuery } from "@/lib/data/provider";
import { Badge, Card, PageTitle } from "@/components/ui";
import { WeekBadge, fmtDate } from "@/components/status";
import { ReadOnlyNote } from "@/components/guard";
import { can } from "@/lib/auth/can";
import { currentDrafts, sundaysBetween } from "@/lib/data/helpers";

export default function ArcBoard() {
  const { me, tracks } = useApp();
  const { data } = useQuery(async (s) => {
    const [arcs, blocks, weeks, drafts] = await Promise.all([s.list("arcs"), s.list("blocks"), s.list("weeks"), s.list("drafts")]);
    return { arc: arcs[0], blocks: blocks.sort((a, b) => a.sort - b.sort), weeks, drafts };
  });
  if (!data || !me) return <p>Loading…</p>;
  const { arc, blocks, weeks, drafts } = data;
  const planner = can.editArc(me);
  if (!arc) return <p>No arc yet. An admin can create one by adopting the Planning module.</p>;
  const interruptions = arc.interruptions;
  const generating = tracks.filter((t) => t.enabled && t.generates);

  return (
    <div>
      <PageTitle sub={`${arc.subject}, ${arc.start_date} to ${arc.end_date}. ${arc.goal}`}>Arc board</PageTitle>
      {!planner && <div className="mb-4"><ReadOnlyNote>You can look at the arc but not change it. Planners and admins edit it.</ReadOnlyNote></div>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {blocks.map((b) => {
          const bw = weeks.filter((w) => w.block_id === b.id).sort((a, c) => a.date.localeCompare(c.date));
          const blockInterruptions = interruptions.filter((i) => i.date >= b.start_date && i.date <= b.end_date);
          const items = [...bw.map((w) => ({ date: w.date, w })), ...blockInterruptions.map((i) => ({ date: i.date, i }))].sort((a, c) => a.date.localeCompare(c.date));
          const empty = sundaysBetween(b.start_date, b.end_date).length;
          return (
            <section key={b.id} aria-label={b.name} className="rounded-lg border border-slate-300 bg-stone-100 p-3">
              <h2 className="text-lg font-semibold"><Link href={`/arc/blocks/${b.id}`}>{b.name}</Link></h2>
              <p className="mb-3 text-[0.95rem] text-slate-700">{b.passage_range}. {b.start_date} to {b.end_date}</p>
              <ul className="space-y-2">
                {items.map((it) =>
                  "w" in it && it.w ? (
                    <li key={it.w.id} className="rounded-md border border-slate-300 bg-white p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[0.95rem] text-slate-700">{fmtDate(it.w.date)}</span>
                        <WeekBadge status={it.w.status} />
                      </div>
                      <Link href={it.w.status === "locked" || !planner ? `/weeks/${it.w.id}/glance` : `/weeks/${it.w.id}/brief`} className="font-medium">{it.w.passage}</Link>
                      {it.w.working_title && <p className="text-[0.95rem]">{it.w.working_title}</p>}
                      {it.w.status === "locked" && (() => {
                        const live = currentDrafts(drafts, it.w);
                        const ap = live.filter((d) => d.status === "approved").length;
                        return <p className="mt-1 text-[0.95rem]"><Badge tone={ap === live.length && live.length ? "green" : "gray"}>{ap} of {live.length || generating.length} approved</Badge></p>;
                      })()}
                    </li>
                  ) : (
                    <li key={"i" + it.date} className="rounded-md border border-dashed border-slate-400 bg-slate-200 p-3 text-slate-700">
                      <span className="text-[0.95rem]">{fmtDate(it.date)}</span>
                      <p>{"i" in it && it.i ? it.i.reason : ""} (outside the arc)</p>
                    </li>
                  ),
                )}
              </ul>
              {bw.length === 0 && <p className="text-slate-700">No weeks yet ({empty} Sundays in this block).</p>}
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
