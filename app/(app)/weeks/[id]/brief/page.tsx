"use client";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useApp, useQuery } from "@/lib/data/provider";
import { Badge, Button, Card, Input, Label, Loading, Notice, PageTitle, Textarea } from "@/components/ui";
import { WeekBadge, fmtDate } from "@/components/status";
import { Guard } from "@/components/guard";
import { can } from "@/lib/auth/can";
import { briefProblems, wordCount } from "@/lib/checks/brief";
import { groupBriefProblems } from "@/components/brief-groups";
import { weekBriefStatus } from "@/lib/pipeline/transitions";
import { lockWeek, unlockWeek } from "@/lib/pipeline/pipeline";
import { generateBrief } from "@/lib/pipeline/brief";
import { lockDeadline } from "@/lib/data/helpers";
import type { Movement, Week } from "@/lib/data/types";

type Form = Pick<Week, "passage" | "working_title" | "big_idea" | "movements" | "gospel_moment" | "application" | "hard_question" | "themes" | "preacher_notes">;

export default function BriefEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { me, env, church } = useApp();
  const router = useRouter();
  const { data: week } = useQuery((s) => s.get("weeks", id), [id]);
  const [form, setForm] = useState<Form | null>(null);
  const [themesText, setThemesText] = useState("");
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{ tone: "red" | "green"; text: string; list?: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (week && !form) {
      setForm({ passage: week.passage, working_title: week.working_title, big_idea: week.big_idea, movements: week.movements, gospel_moment: week.gospel_moment, application: week.application, hard_question: week.hard_question, themes: week.themes, preacher_notes: week.preacher_notes });
      setThemesText(week.themes.join(", "));
    }
  }, [week, form]);

  if (!week || !form || !me || !church) return <Loading />;
  const locked = week.status === "locked";
  const editable = can.editArc(me) && !locked;
  const problems = briefProblems(form);
  // The same standard the lock enforces, grouped by what the planner fills in.
  const items = groupBriefProblems(problems);

  const save = async (patch: Partial<Form>) => {
    const next = { ...form, ...patch };
    setForm(next);
    if (!editable) return;
    await env.store.update("weeks", id, { ...patch, status: weekBriefStatus({ ...week, ...next, status: "planned" }) });
  };
  const setMovement = (i: number, m: Partial<Movement>) => save({ movements: form.movements.map((x, j) => (j === i ? { ...x, ...m } : x)) });
  const deadline = lockDeadline(week.date, church.rhythm.lock_lead_weeks);

  async function doLock() {
    setBusy(true);
    setMsg(null);
    const r = await lockWeek(env, id, me!);
    setBusy(false);
    if (!r.ok) return setMsg({ tone: "red", text: r.error, list: r.missing });
    sessionStorage.setItem("teaching-arc:just-locked", id);
    router.push(`/weeks/${id}`);
  }
  // Phone: first in the form, so it is not buried under every field. Desktop: in the sidebar beside the lock gate.
  const generateCard = editable && can.runArcAI(me) ? (
    <Card title="Draft the brief">
      <p className="mb-3 text-slate-700">Proposes the big idea, movements, gospel moment and application from the passage. It fills empty parts only. Anything already written stays.</p>
      <Button variant="secondary" disabled={busy || generating} onClick={doGenerate}>{generating ? "Generating…" : "Generate brief"}</Button>
    </Card>
  ) : null;

  async function doGenerate() {
    setGenerating(true);
    setMsg(null);
    const r = await generateBrief(env, id, me!);
    setGenerating(false);
    if (!r.ok) return setMsg({ tone: "red", text: r.error });
    // Load the fields from what was just saved. The cached week may not have refreshed yet.
    const saved = await env.store.get("weeks", id);
    if (saved) {
      setForm({ passage: saved.passage, working_title: saved.working_title, big_idea: saved.big_idea, movements: saved.movements, gospel_moment: saved.gospel_moment, application: saved.application, hard_question: saved.hard_question, themes: saved.themes, preacher_notes: saved.preacher_notes });
      setThemesText(saved.themes.join(", "));
    }
    setMsg({
      tone: "green",
      text: `Filled in: ${r.filled.join(", ")}.${r.kept.length ? ` Left as written: ${r.kept.join(", ")}.` : ""} This is a proposal. Read it, edit it, then lock.`,
      list: r.flags.length ? r.flags.map((f) => `For the preacher: ${f}`) : undefined,
    });
  }
  async function doUnlock() {
    setBusy(true);
    const r = await unlockWeek(env, id, me!, reason);
    setBusy(false);
    if (!r.ok) return setMsg({ tone: "red", text: r.error });
    setReason("");
    setForm(null);
    setMsg({ tone: "green", text: "Unlocked. Existing drafts are out of date and approvals are cleared. Nothing regenerates until you lock again." });
  }

  return (
    <Guard allowed={can.view(me)} who="members">
      <PageTitle sub={`${fmtDate(week.date)}. Lock deadline ${fmtDate(deadline)}.`} actions={<><WeekBadge status={week.status} />{locked && <Link href={`/weeks/${id}`}>Open week view</Link>}</>}>
        Brief: {week.passage}
      </PageTitle>
      {!can.editArc(me) && <div className="mb-4"><Notice>You can read this brief but not edit it. Planners and admins edit briefs.</Notice></div>}
      {locked && can.editArc(me) && <div className="mb-4"><Notice tone="amber" title="This week is locked.">The brief is read-only until someone with permission unlocks it.</Notice></div>}
      {msg && <div className="mb-4"><Notice tone={msg.tone}>{msg.text}{msg.list && <ul className="ml-5 list-disc">{msg.list.map((l) => <li key={l}>{l}</li>)}</ul>}</Notice></div>}

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-5">
          {generateCard && <div className="lg:hidden">{generateCard}</div>}
          <Card title="Passage">
            <Label htmlFor="passage">Key text</Label>
            <Input id="passage" disabled={!editable} value={form.passage} onChange={(e) => save({ passage: e.target.value })} />
            <div className="mt-3">
              <Label htmlFor="title">Working title</Label>
              <Input id="title" disabled={!editable} value={form.working_title} onChange={(e) => save({ working_title: e.target.value })} />
            </div>
          </Card>
          <Card title="Big idea">
            {week.big_idea_candidates.length > 0 && editable && (
              <div className="mb-3">
                <p className="mb-1 text-slate-700">Candidates from the arc draft (pick one, then edit):</p>
                <ul className="space-y-1">
                  {week.big_idea_candidates.map((c, i) => (
                    <li key={i}><Button variant="secondary" small onClick={() => save({ big_idea: c })}>Use</Button> <span>{c}</span></li>
                  ))}
                </ul>
              </div>
            )}
            <Label htmlFor="big" hint={`${wordCount(form.big_idea)} of 25 words`}>Big idea</Label>
            <Textarea id="big" disabled={!editable} value={form.big_idea} onChange={(e) => save({ big_idea: e.target.value })} />
          </Card>
          <Card title="Movements" actions={editable && form.movements.length < 4 ? <Button small variant="secondary" onClick={() => save({ movements: [...form.movements, { claim: "", ref: "" }] })}>Add movement</Button> : undefined}>
            <p className="mb-3 text-slate-700">2 to 4 movements. Each has a claim and a reference inside the passage.</p>
            <ol className="space-y-3">
              {form.movements.map((m, i) => (
                <li key={i} className="border-t border-slate-300 pt-3">
                  <Label htmlFor={`mc${i}`}>Movement {i + 1} claim</Label>
                  <Textarea id={`mc${i}`} disabled={!editable} rows={2} value={m.claim} onChange={(e) => setMovement(i, { claim: e.target.value })} />
                  <div className="mt-2 flex items-end gap-3">
                    <div className="flex-1">
                      <Label htmlFor={`mr${i}`}>Reference</Label>
                      <Input id={`mr${i}`} disabled={!editable} value={m.ref} onChange={(e) => setMovement(i, { ref: e.target.value })} />
                    </div>
                    {editable && <Button variant="quiet" small onClick={() => save({ movements: form.movements.filter((_, j) => j !== i) })}>Remove</Button>}
                  </div>
                </li>
              ))}
            </ol>
          </Card>
          <Card title="Gospel and application">
            <Label htmlFor="gm">Gospel moment</Label>
            <Textarea id="gm" disabled={!editable} value={form.gospel_moment} onChange={(e) => save({ gospel_moment: e.target.value })} />
            <div className="mt-3"><Label htmlFor="app">Application</Label>
              <Textarea id="app" disabled={!editable} value={form.application} onChange={(e) => save({ application: e.target.value })} /></div>
          </Card>
          <Card title="Optional">
            <Label htmlFor="hq">Hard question</Label>
            <Input id="hq" disabled={!editable} value={form.hard_question} onChange={(e) => save({ hard_question: e.target.value })} />
            <div className="mt-3"><Label htmlFor="th" hint="separate with commas">Themes</Label>
              <Input id="th" disabled={!editable} value={themesText} onChange={(e) => { setThemesText(e.target.value); void save({ themes: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) }); }} /></div>
            <div className="mt-3"><Label htmlFor="pn">Preacher notes</Label>
              <Textarea id="pn" disabled={!editable} value={form.preacher_notes} onChange={(e) => save({ preacher_notes: e.target.value })} /></div>
          </Card>
        </div>

        <aside className="space-y-5">
          {generateCard && <div className="hidden lg:block">{generateCard}</div>}
          <Card title="Lock gate">
            {locked ? (
              <p>Locked at version {week.version}.</p>
            ) : (
              <div className="mb-3">
                {problems.length === 0 ? (
                  <p className="mb-2"><Badge tone="green">Meets the brief standard</Badge></p>
                ) : (
                  <p className="mb-2 font-medium">{items.filter((i) => i.problems.length > 0).length} of {items.length} still need attention</p>
                )}
                <ul className="space-y-1.5" aria-label="Ready to lock checklist">
                  {items.map((i) => (
                    <li key={i.label} className="flex gap-2">
                      <span aria-hidden="true" className={i.problems.length === 0 ? "font-bold text-green-800" : "font-bold text-slate-600"}>{i.problems.length === 0 ? "\u2713" : "\u25CB"}</span>
                      <span>
                        <span className={i.problems.length === 0 ? "text-slate-700" : "font-medium"}>{i.label}</span>
                        <span className="sr-only">{i.problems.length === 0 ? ": done" : ": needs attention"}</span>
                        {i.problems.map((p) => <span key={p} className="block text-meta text-slate-700">{p}</span>)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!locked && (
              <Button disabled={!can.lockWeek(me) || problems.length > 0 || busy || generating} onClick={doLock}>
                {busy ? "Locking…" : "Lock this week"}
              </Button>
            )}
            {!locked && !can.lockWeek(me) && <p className="mt-2 text-slate-700">Only planners and admins can lock a week.</p>}
            {!locked && <p className="mt-2 text-meta text-slate-700">Locking drafts all four tracks from this brief. A person approves every draft.</p>}
          </Card>
          {locked && (
            <Card title="Unlock">
              {can.unlockWeek(me) ? (
                <>
                  <p className="mb-2 text-slate-700">Unlocking marks every draft out of date and clears approvals. Owners are told why.</p>
                  <Label htmlFor="reason">Reason (required)</Label>
                  <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} />
                  <Button className="mt-3" variant="danger" disabled={!reason.trim() || busy} onClick={doUnlock}>Unlock this week</Button>
                </>
              ) : (
                <p className="text-slate-700">Only an admin, or a planner with lock authority, can unlock a week.</p>
              )}
            </Card>
          )}
        </aside>
      </div>
    </Guard>
  );
}
