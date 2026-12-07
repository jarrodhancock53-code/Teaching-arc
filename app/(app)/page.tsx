"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useApp, useQuery } from "@/lib/data/provider";
import { Badge, Card, PageTitle } from "@/components/ui";
import { DraftBadge, fmtDate } from "@/components/status";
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
  if (!data || !me || !church) return <p>Loading…</p>;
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

  return (
    <div>
      <PageTitle sub={`${church.name}. Signed in as ${me.name}.`}>Home</PageTitle>
      <div className="grid gap-5 md:grid-cols-2">
        <Card title="My approvals">
          {approvals.length === 0 ? <p className="text-slate-700">Nothing waiting for you.</p> : (
            <ul className="space-y-2">
              {approvals.map((d) => {
                const w = weeks.find((x) => x.id === d.week_id)!;
                const t = tracks.find((x) => x.id === d.track_id)!;
                return (
                  <li key={d.id} className="flex items-center justify-between gap-2">
                    <Link href={`/weeks/${w.id}/tracks/${t.key}`}>{t.name}: {w.passage}</Link>
                    <DraftBadge status={d.status} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card title="Upcoming lock deadlines" actions={<span className="text-slate-700">{lead} weeks ahead</span>}>
          {upcoming.length === 0 ? <p className="text-slate-700">No deadlines in the next eight weeks.</p> : (
            <ul className="space-y-2">
              {upcoming.map(({ w, due, missing }) => {
                const d = daysUntil(due);
                return (
                  <li key={w.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link href={can.editArc(me) ? `/weeks/${w.id}/brief` : `/arc`}>{w.passage} ({fmtDate(w.date)})</Link>
                      <Badge tone={d < 0 ? "red" : d <= 14 ? "amber" : "gray"}>{d < 0 ? `${-d} days overdue` : d === 0 ? "due today" : `due in ${d} days`}</Badge>
                    </div>
                    {missing.length > 0 && <p className="text-[0.95rem] text-slate-700">Brief missing: {missing.length} item{missing.length === 1 ? "" : "s"}</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card title="Open flags">
          {flags.length === 0 ? <p className="text-slate-700">No open flags.</p> : (
            <ul className="space-y-2">
              {flags.slice(0, 8).map((f, i) => (
                <li key={i}><Link href={f.href}>{f.where}</Link>: {f.text}</li>
              ))}
              {flags.length > 8 && <li className="text-slate-700">and {flags.length - 8} more</li>}
            </ul>
          )}
        </Card>
        <Card title="Module progress">
          <ul className="space-y-2">
            {(["responsible_ai", "planning"] as const).map((m) => {
              const r = run(m);
              return (
                <li key={m} className="flex items-center justify-between gap-2">
                  {can.runModules(me) ? <Link href={`/modules/${m}`}>{m === "planning" ? "Planning the Teaching Year" : "Responsible AI in the Church"}</Link> : <span>{m === "planning" ? "Planning the Teaching Year" : "Responsible AI in the Church"}</span>}
                  <Badge tone={r?.status === "adopted" ? "green" : r ? "amber" : "gray"}>{r ? r.status.replace("_", " ") : "not started"}</Badge>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </div>
  );
}
