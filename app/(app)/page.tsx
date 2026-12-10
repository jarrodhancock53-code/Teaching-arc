"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useApp, useQuery } from "@/lib/data/provider";
import { Badge, Card, Loading, PageTitle, RowLink } from "@/components/ui";
import { DraftBadge, fmtDateShort } from "@/components/status";
import { briefProblems } from "@/lib/checks/brief";
import { currentDrafts, daysUntil, lockDeadline } from "@/lib/data/helpers";
import { can } from "@/lib/auth/can";
import { checkDeadlines } from "@/lib/notify/notify";

export default function Home() {
  const { me, church, tracks, store } = useApp();
  // Stand-in for the daily deadline cron: runs when Home opens, once per week and deadline.
  useEffect(() => {
    if (church) void checkDeadlines(store, church.id);
  }, [store, church]);
  const { data } = useQuery(async (s) => {
    const [weeks, drafts, aligns, runs] = await Promise.all([s.list("weeks"), s.list("drafts"), s.list("week_alignments"), s.list("module_runs")]);
    return { weeks, drafts, aligns, runs };
  });
  if (!data || !me || !church) return <Loading />;
  const { weeks, drafts, aligns, runs } = data;
  const lead = church.rhythm.lock_lead_weeks;
  const mine = tracks.filter((t) => t.owner_member_id === me.id || t.backup_member_id === me.id);
  const approvals = drafts.filter((d) => d.status !== "stale" && mine.some((t) => t.id === d.track_id) && (d.status === "in_review" || d.status === "needs_changes"));
  const upcoming = weeks
    .filter((w) => w.status !== "locked")
    .map((w) => ({ w, due: lockDeadline(w.date, lead), missing: briefProblems(w) }))
    .filter((x) => daysUntil(x.due) <= 56)
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 6);
  const flags: { text: string; href: string; where: string }[] = [];
  for (const w of weeks.filter((x) => x.status === "locked")) {
    for (const d of currentDrafts(drafts, w)) {
      const t = tracks.find((x) => x.id === d.track_id);
      for (const f of d.content?.flags ?? []) flags.push({ text: f, where: `${w.passage}, ${t?.name}`, href: `/weeks/${w.id}/tracks/${t?.key}` });
      for (const c of d.review?.checks.filter((c) => c.verdict === "fail") ?? []) flags.push({ text: `Review fail: ${c.note}`, where: `${w.passage}, ${t?.name}`, href: `/weeks/${w.id}/tracks/${t?.key}` });
    }
    const al = aligns.find((a) => a.week_id === w.id && a.week_version === w.version);
    for (const c of al?.result.checks.filter((c) => c.verdict !== "pass") ?? []) flags.push({ text: `Alignment ${c.verdict}: ${c.note}`, where: w.passage, href: `/weeks/${w.id}/glance` });
  }
  const run = (m: string) => [...runs].filter((r) => r.module === m).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];

  const moduleName = (m: "responsible_ai" | "planning") => (m === "planning" ? "Planning the Teaching Year" : "Responsible AI in the Church");
  const dueBadge = (d: number) => <Badge tone={d < 0 ? "red" : d <= 14 ? "amber" : "gray"}>{d < 0 ? `${-d} days overdue` : d === 0 ? "due today" : `due in ${d} days`}</Badge>;
  const missingText = (n: number) => (n > 0 ? <span className="text-meta text-slate-700">Brief missing: {n} item{n === 1 ? "" : "s"}</span> : null);
  const deadlineHref = (id: string) => (can.editArc(me) ? `/weeks/${id}/brief` : `/arc`);
  const [next, ...later] = upcoming;

  return (
    <div>
      <PageTitle sub={`${church.name}. Signed in as ${me.name}.`}>Home</PageTitle>
      <div className="grid gap-4 md:grid-cols-2 md:gap-5">
        <Card title="My approvals">
          {approvals.length === 0 ? <p className="text-slate-700">Nothing waiting for you.</p> : (
            <ul className="-mx-3 divide-y divide-slate-200">
              {approvals.map((d) => {
                const w = weeks.find((x) => x.id === d.week_id)!;
                const t = tracks.find((x) => x.id === d.track_id)!;
                return (
                  <li key={d.id}>
                    <RowLink href={`/weeks/${w.id}/tracks/${t.key}`}>
                      <span className="flex items-center justify-between gap-3">
                        <span className="font-medium">{t.name}: {w.passage}</span>
                        <DraftBadge status={d.status} />
                      </span>
                    </RowLink>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* The one standout on this screen: the week that has to lock first. */}
        <Card title="Upcoming lock deadlines" actions={<span className="text-meta text-slate-700">{lead} weeks ahead</span>}>
          {!next ? <p className="text-slate-700">Nothing is due to lock in the next eight weeks. <Link href="/arc" className="flex min-h-11 items-center font-medium">Open the Arc board</Link></p> : (
            <>
              <RowLink href={deadlineHref(next.w.id)} className="mb-1 border-y border-brand-700/50 bg-brand-50 hover:bg-brand-100">
                <span className="block text-lg font-semibold">{next.w.passage} <span className="text-base font-normal text-slate-700">{fmtDateShort(next.w.date)}</span></span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">{dueBadge(daysUntil(next.due))}{missingText(next.missing.length)}</span>
              </RowLink>
              {later.length > 0 && (
                <ul className="-mx-3 divide-y divide-slate-200">
                  {later.map(({ w, due, missing }) => (
                    <li key={w.id}>
                      <RowLink href={deadlineHref(w.id)}>
                        <span className="block font-medium">{w.passage} <span className="font-normal text-slate-700">{fmtDateShort(w.date)}</span></span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">{dueBadge(daysUntil(due))}{missingText(missing.length)}</span>
                      </RowLink>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </Card>

        <Card title="Open flags">
          {flags.length === 0 ? <p className="text-slate-700">No open flags.</p> : (
            <ul className="-mx-3 divide-y divide-slate-200">
              {flags.slice(0, 8).map((f, i) => (
                <li key={i}>
                  <RowLink href={f.href}>
                    <span className="block text-meta font-medium text-slate-700">{f.where}</span>
                    <span className="block">{f.text}</span>
                  </RowLink>
                </li>
              ))}
              {flags.length > 8 && <li className="px-3 py-2 text-slate-700">and {flags.length - 8} more</li>}
            </ul>
          )}
        </Card>

        {/* Last, and quiet: leaders open these a few times a year. */}
        <Card title="Module progress">
          <ul className="-mx-3 divide-y divide-slate-200">
            {(["responsible_ai", "planning"] as const).map((m) => {
              const r = run(m);
              const badge = <Badge tone={r?.status === "adopted" ? "green" : r ? "amber" : "gray"}>{r ? r.status.replace("_", " ") : "not started"}</Badge>;
              return (
                <li key={m}>
                  {can.runModules(me) ? (
                    <RowLink href={`/modules/${m}`} quiet><span className="flex items-center justify-between gap-3"><span>{moduleName(m)}</span>{badge}</span></RowLink>
                  ) : (
                    <div className="flex min-h-11 items-center justify-between gap-3 px-3 py-2.5 text-slate-700"><span>{moduleName(m)}</span>{badge}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </div>
  );
}
