"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useApp, useQuery } from "@/lib/data/provider";
import { Button, Card, Loading, Notice, Textarea } from "@/components/ui";
import { Guard } from "@/components/guard";
import { ModuleHeader } from "@/components/module-header";
import { can } from "@/lib/auth/can";
import { loadModule, loadTemplate } from "@/lib/data/content";
import { adoptRun, currentRun, generateOutputs } from "@/lib/modules/run";
import { markdownToHtml } from "@/lib/export/render";
import { audit } from "@/lib/notify/notify";
import type { ModuleDef } from "@/lib/modules/engine";
import type { ModuleName } from "@/lib/data/types";

export default function ModuleOutput({ params }: { params: Promise<{ module: string }> }) {
  const { module } = use(params);
  const { me, env, store, church } = useApp();
  const [def, setDef] = useState<ModuleDef | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ tone: "red" | "green"; text: string } | null>(null);
  const [preview, setPreview] = useState<Record<number, boolean>>({});
  const { data: run } = useQuery((s) => currentRun({ store: s, ai: env.ai }, module as ModuleName), [module]);
  useEffect(() => { loadModule(module).then(setDef).catch(() => setDef(null)); }, [module]);

  if (!me || !church) return <Loading />;
  if (module !== "planning" && module !== "responsible_ai") return <p>Unknown module.</p>;

  const generate = async () => {
    if (!run || !def) return;
    setBusy("Writing the documents…");
    const names = module === "responsible_ai" ? ["policy", "staff_guidance"] : ["leadership_summary"];
    const templates = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await loadTemplate(n)])));
    const r = await generateOutputs(env, run.id, def, templates, me);
    setBusy("");
    setMsg(r.ok ? { tone: "green", text: "Documents written. Read them, edit them, then adopt." } : { tone: "red", text: r.error });
  };
  const editDoc = async (i: number, body: string) => {
    if (!run?.outputs) return;
    const documents = run.outputs.documents.map((d, j) => (j === i ? { ...d, body_markdown: body, edited: true } : d));
    await store.update("module_runs", run.id, { outputs: { ...run.outputs, documents } });
  };
  const adopt = async () => {
    if (!run || !def) return;
    const r = await adoptRun(env, run.id, def, me);
    setMsg(r.ok ? { tone: "green", text: (module === "responsible_ai" ? "Adopted. AI settings, the Sunday track and the policy documents are updated." : "Adopted. Profile, tracks, arc and blocks are updated.") + (r.warnings.length ? " Note: " + r.warnings.join(" ") : "") } : { tone: "red", text: r.error });
  };
  const download = (title: string, body: string) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([body], { type: "text/markdown" }));
    a.download = `${title}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
    void audit(store, church.id, me.id, "module.export", "module_run", run?.id ?? null, { title });
  };

  const out = run?.outputs;
  return (
    <Guard allowed={can.runModules(me)} who="the church admin">
      <ModuleHeader module={module} run={run ?? null} sub="The documents the generator wrote from your confirmed answers." />
      {msg && <div className="mb-4"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      {busy && <div className="mb-4"><Notice title={busy}>This can take a minute.</Notice></div>}
      {!run && <Notice>No run yet. <Link href={`/modules/${module}`}>Start the module</Link>.</Notice>}
      {run && (run.status === "in_progress" || run.status === "extracted") && <Notice tone="amber">Answers are not confirmed yet. <Link href={`/modules/${module}`}>Finish the questions</Link> or <Link href={`/modules/${module}/transcript`}>review the transcript</Link>.</Notice>}
      {run && run.status === "confirmed" && <Card title="Ready to write"><p className="mb-3">Your answers are confirmed. The generator uses only these answers; anything left open becomes a missing section, not a guess.</p><Button disabled={!!busy} onClick={generate}>Write the documents</Button></Card>}
      {run && out && (run.status === "generated" || run.status === "adopted") && (
        <div className="space-y-5">
          {run.status === "adopted" && (
            <section aria-label="Adopted" className="border-y border-green-700 py-4">
              <h2 className="text-lg font-semibold text-green-900">Adopted {run.adopted_at && new Date(run.adopted_at).toLocaleDateString()}</h2>
              <p className="mt-1 text-slate-900">These settings are in use. The documents below are your record of what was agreed.</p>
              <p className="mt-2">
                {module === "responsible_ai" ? <>Next: <Link href="/modules/planning" className="inline-flex min-h-11 items-center font-medium">plan the teaching year</Link>.</> : <>Next: <Link href="/arc" className="inline-flex min-h-11 items-center font-medium">open the Arc board</Link>.</>}
              </p>
            </section>
          )}
          {out.missing_sections.length > 0 && (
            <Notice tone="amber" title="Some sections were left out because their answers are open.">
              <ul className="ml-5 list-disc">{out.missing_sections.map((m, i) => <li key={i}>{m.section}: needs {m.needs.map((n, k) => <span key={n}>{k > 0 && ", "}<Link href={`/modules/${module}`}>{n}</Link></span>)}</li>)}</ul>
            </Notice>
          )}
          {out.documents.map((d, i) => (
            <Card key={i} title={d.title} actions={<><Button variant="secondary" small onClick={() => setPreview({ ...preview, [i]: !preview[i] })}>{preview[i] === false ? "Preview" : preview[i] ? "Edit" : "Preview"}</Button><Button variant="secondary" small onClick={() => download(d.title, d.body_markdown)}>Download markdown</Button></>}>
              {preview[i] ? (
                <div className="rounded border border-slate-300 p-4" dangerouslySetInnerHTML={{ __html: markdownToHtml(d.body_markdown) }} />
              ) : (
                <Textarea aria-label={`Edit ${d.title}`} rows={14} value={d.body_markdown} disabled={run.status === "adopted"} onChange={(e) => editDoc(i, e.target.value)} />
              )}
              <p className="mt-2 text-meta text-slate-700">Export to Google Docs arrives in phase 2; this preview and the markdown download stand in for it.</p>
            </Card>
          ))}
          {run.status === "generated" && (
            <Card title="Adopt">
              <p className="mb-3">Adopting applies these answers to the church&apos;s settings{module === "planning" ? ", tracks, arc and blocks" : " and the Sunday track"}. Only an admin can do this, and it is recorded.</p>
              <Button onClick={adopt}>Adopt these settings</Button>
            </Card>
          )}
        </div>
      )}
    </Guard>
  );
}
