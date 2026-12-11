"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp, useQuery } from "@/lib/data/provider";
import { Badge, Button, Card, Loading, Notice } from "@/components/ui";
import { Guard } from "@/components/guard";
import { ModuleHeader } from "@/components/module-header";
import { QuestionInput } from "@/components/question-input";
import { can } from "@/lib/auth/can";
import { loadModule } from "@/lib/data/content";
import { confirmRun, currentRun, startRun } from "@/lib/modules/run";
import { defaultAnswers, isAnswered, partProgress, requiredMissing, selectedTracks, t4Prefill, type ModuleDef } from "@/lib/modules/engine";
import { audit } from "@/lib/notify/notify";
import type { ModuleName } from "@/lib/data/types";

export default function Questionnaire({ params }: { params: Promise<{ module: string }> }) {
  const { module } = use(params);
  const { me, env, store, members, church } = useApp();
  const router = useRouter();
  const [def, setDef] = useState<ModuleDef | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown> | null>(null);
  const { data: run } = useQuery((s) => currentRun({ store: s, ai: env.ai }, module as ModuleName), [module]);
  const { data: planRun } = useQuery(async (s) => (await s.list("module_runs", { module: "planning" })).find((r) => r.status === "adopted") ?? null);
  const { data: raiRun } = useQuery(async (s) => (await s.list("module_runs", { module: "responsible_ai" })).find((r) => r.status === "adopted") ?? null);

  useEffect(() => { loadModule(module).then(setDef).catch(() => setDef(null)); }, [module]);
  useEffect(() => { setAnswers(null); }, [run?.id]);
  const editable = !!run && run.status !== "adopted" && (run.status === "in_progress" || run.status === "extracted");
  useEffect(() => {
    if (run && !answers) setAnswers(run.answers);
  }, [run, answers]);

  if (!me || !church) return <Loading />;
  if (module !== "planning" && module !== "responsible_ai") return <p>Unknown module.</p>;
  if (!def) return <Loading />;

  const ctx = {
    answers: answers ?? {}, members, disabled: !editable, lockedKeys: module === "planning" && raiRun ? ["sunday"] : [],
    invite: async (name: string, email: string) => {
      if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email)) return null;
      const m = await store.insert("members", { church_id: church.id, clerk_user_id: null, email: email.trim(), name: name.trim(), roles: ["track_owner"], lock_authority: false, invited_at: new Date().toISOString(), joined_at: null });
      await audit(store, church.id, me.id, "member.invite", "member", m.id, { via: `module:${module}` });
      return m.id;
    },
  };
  const save = async (id: string, v: unknown) => {
    if (!run || !answers) return;
    let next = { ...answers, [id]: v };
    // Planning T4 starts from Responsible AI B1 (and B3 for sunday) until the admin changes it.
    if (module === "planning" && id === "A1") {
      const pre = t4Prefill(raiRun?.answers ?? null, selectedTracks(next));
      const cur = (next["T4"] as { tracks?: Record<string, string> } | undefined)?.tracks ?? {};
      next = { ...next, T4: { tracks: { ...pre, ...cur, ...(raiRun && pre.sunday ? { sunday: pre.sunday } : {}) } } };
    }
    setAnswers(next);
    await store.update("module_runs", run.id, { answers: next });
  };

  const start = async () => {
    await startRun(env, module as ModuleName, "solo", me, defaultAnswers(def));
  };

  const missing = answers ? requiredMissing(def, answers) : [];
  const requiredTotal = def.questions.filter((q) => q.required).length;
  const parts = def.parts;
  return (
    <Guard allowed={can.runModules(me)} who="the church admin">
      <ModuleHeader module={module} run={run ?? null} sub={module === "planning" ? "Sets the arc, the tracks, who owns them and the rhythm. Paid module in v1; free in this prototype." : "Free. Sets what AI may and may not do at your church."} />
      {!run || run.status === "adopted" ? (
        <Card title={run ? "This module is adopted" : "Start this module"}>
          {run && <p className="mb-3">Adopted {run.adopted_at && new Date(run.adopted_at).toLocaleDateString()}. Your settings are in use. You can read the documents, or start a new run; a new run replaces the adopted settings only when you adopt it.</p>}
          {run && (
            <div className="mb-4 border-y border-brand-700/60 py-3">
              <p className="text-meta font-medium text-slate-700">Next step</p>
              {module === "responsible_ai" && !planRun ? (
                <p>Plan the teaching year. <Link href="/modules/planning" className="inline-flex min-h-11 items-center font-medium">Open Planning the Teaching Year</Link>.</p>
              ) : (
                <p>Your plan is in place. <Link href="/arc" className="inline-flex min-h-11 items-center font-medium">Open the Arc board</Link>.</p>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {run ? <Link href={`/modules/${module}/output`} className="inline-flex min-h-11 items-center rounded-md bg-brand-700 px-4 font-medium text-white no-underline hover:bg-brand-800">View adopted documents</Link> : null}
            <Button variant={run ? "secondary" : "primary"} onClick={start}>Answer the questions</Button>
            <Link href={`/modules/${module}/transcript`} className="inline-flex min-h-11 items-center rounded-md border border-slate-500 bg-transparent px-4 no-underline hover:bg-slate-50">Use a meeting transcript</Link>
          </div>
        </Card>
      ) : run.status === "confirmed" || run.status === "generated" ? (
        <Notice tone="green" title="Answers confirmed.">
          <p>Next: <Link href={`/modules/${module}/output`}>generate and review the documents</Link>.</p>
        </Notice>
      ) : !answers ? <Loading /> : (
        <div className="space-y-5">
          {run.status === "extracted" && <Notice>These answers came from a transcript review that is not confirmed yet. <Link href={`/modules/${module}/transcript`}>Continue the review</Link>.</Notice>}
          {/* Stays in view while scrolling a long form: how far along, and where to go next. */}
          <div className="sticky top-0 z-10 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-y border-slate-500 bg-paper px-1 py-2" role="status">
            <span className="font-medium">{requiredTotal - missing.length} of {requiredTotal} required answered</span>
            {missing.length > 0 ? (
              <a href={`#q-${missing[0].id}`} className="inline-flex min-h-11 items-center text-meta">Next: {missing[0].id}</a>
            ) : (
              <a href="#submit" className="inline-flex min-h-11 items-center text-meta font-medium text-green-800">All answered. Go to Submit</a>
            )}
          </div>
          <Card title="Progress">
            <ul className="grid gap-2 md:grid-cols-3">
              {parts.map((p) => {
                const pr = partProgress(def, p.key, answers);
                return <li key={p.key}><a href={`#part-${p.key}`}>{p.title}</a> <Badge tone={pr.answered === pr.total ? "green" : "gray"}>{pr.answered} of {pr.total}</Badge></li>;
              })}
            </ul>
          </Card>
          {parts.map((p) => (
            <Card key={p.key} title={p.title} className="scroll-mt-16" >
              <div id={`part-${p.key}`} />
              {p.intro && <p className="mb-3 text-slate-700">{p.intro}</p>}
              <div className="space-y-6">
                {def.questions.filter((q) => q.part === p.key).map((q) => (
                  <div key={q.id}>
                    <p className="mb-2 font-medium"><span className="mr-2 text-slate-700">{q.id}</span>{q.text}{q.required ? <span className="ml-2 text-red-800">(required)</span> : <span className="ml-2 font-normal text-slate-700">(optional)</span>}</p>
                    {q.v1_note && <p className="mb-2 text-meta text-slate-700">{q.v1_note}</p>}
                    {q.note && <p className="mb-2 text-meta text-slate-700">{q.note}</p>}
                    {module === "planning" && q.id === "T4" && <p className="mb-2 text-meta text-slate-700">{raiRun ? "Starts from your adopted Responsible AI answers. The Sunday track follows the answer to B3 and cannot be changed here." : "Responsible AI is not adopted yet, so nothing is prefilled."}</p>}
                    <QuestionInput q={q} value={answers[q.id]} onChange={(v) => save(q.id, v)} ctx={ctx} />
                    {isAnswered(q, answers[q.id], answers) && <p className="mt-1 text-meta text-green-800">Answered</p>}
                  </div>
                ))}
              </div>
            </Card>
          ))}
          <Card id="submit" title="Submit" className="scroll-mt-16">
            {missing.length > 0 ? (
              <div className="mb-3"><p className="font-medium">Required and still open:</p><ul className="ml-5 list-disc">{missing.map((q) => <li key={q.id}>{q.id}: {q.text}</li>)}</ul></div>
            ) : <p className="mb-3">All required questions are answered.</p>}
            <Button disabled={missing.length > 0} onClick={async () => { const r = await confirmRun(env, run.id, me, answers); if (r.ok) router.push(`/modules/${module}/output`); }}>Submit answers</Button>
          </Card>
        </div>
      )}
    </Guard>
  );
}
