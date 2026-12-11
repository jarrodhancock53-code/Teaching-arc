"use client";
import Link from "next/link";
import { useApp, useQuery } from "@/lib/data/provider";
import { Loading, PageTitle } from "@/components/ui";
import { YearStrip } from "@/components/year-strip";
import { can } from "@/lib/auth/can";

/** The year strip, on its own page so the Arc board stays the column view. Same data as the board; layout only. */
export default function YearPage() {
  const { me } = useApp();
  const { data } = useQuery(async (s) => {
    const [arcs, blocks, weeks, drafts] = await Promise.all([s.list("arcs"), s.list("blocks"), s.list("weeks"), s.list("drafts")]);
    return { arc: arcs[0], blocks: blocks.sort((a, b) => a.sort - b.sort), weeks, drafts };
  });
  if (!data || !me) return <Loading />;
  const { arc, blocks, weeks, drafts } = data;
  if (!arc) return <p>No arc yet. An admin can create one by adopting the Planning module.</p>;
  return (
    <div>
      <PageTitle sub={<>{arc.subject}, {arc.start_date} to {arc.end_date}. <Link href="/arc" className="inline-flex min-h-11 items-center">Back to the Arc board</Link></>}>The year</PageTitle>
      <YearStrip blocks={blocks} weeks={weeks} drafts={drafts} planner={can.editArc(me)} />
    </div>
  );
}
