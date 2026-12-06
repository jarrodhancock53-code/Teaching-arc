"use client";
import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp, useQuery } from "@/lib/data/provider";
import { Badge, Button, Card, Notice, Textarea } from "@/components/ui";
import { Guard } from "@/components/guard";
import { ModuleHeader } from "@/components/module-header";
import { QuestionInput } from "@/components/question-input";
import { can } from "@/lib/auth/can";
import { loadModule } from "@/lib/data/content";
import { confirmRun, currentRun, extractTranscript, startRun } from "@/lib/modules/run";
import { MAX_TRANSCRIPT_BYTES, normalizeTranscript, type MergedExtraction } from "@/lib/modules/transcript";
import { answerText } from "@/lib/modules/feeds";
import { defaultAnswers, isAnswered, normOptions, type ModuleDef, type Question } from "@/lib/modules/engine";
import { audit } from "@/lib/notify/notify";
import type { Member, ModuleName } from "@/lib/data/types";

type Decision = "accept" | "edit" | "open";

/** Make a proposed answer fit the question's type as far as is unambiguous; otherwise return undefined. */
export function coerceProposed(q: Question, v: unknown, members: Member[]): unknown {
  if (v === null || v === undefined) return undefined;
  const opts = normOptions(q.options);
  const byName = (s: string) => members.find((m) => m.name.toLowerCase() === s.trim().toLowerCase() || m.name.toLowerCase().includes(s.trim().toLowerCase()) || s.toLowerCase().includes(m.name.split(" ").slice(-1)[0].toLowerCase()))?.id;
  switch (q.type) {
    case "choice":
      return typeof v === "string" ? opts.find((o) => o.value === v || o.label.toLowerCase() === v.toLowerCase())?.value : undefined;
    case "multi":
      return Array.isArray(v) ? v.filter((x) => opts.some((o) => o.value === x)) : undefined;
    case "number":
      return typeof v === "number" ? v : undefined;
    case "date_range":
      return typeof v === "object" && v && "start" in v ? v : undefined;
    case "person":
      return typeof v === "string" ? (members.some((m) => m.id === v) ? v : byName(v)) : undefined;
    case "person_list":
      return Array.isArray(v) ? v.map((x) => (members.some((m) => m.id === x) ? x : byName(String(x)))).filter(Boolean) : undefined;
    case "short":
    case "long":
      return typeof v === "string" ? v : undefined;
    case "short_upload":
      return typeof v === "string" ? { text: v, file_name: null } : typeof v === "object" ? v : undefined;
    default:
      return typeof v === "object" ? v : undefined; // structured types must come back structured
  }
}

export default function TranscriptReview({ params }: { params: Promise<{ module: string }> }) {
  const { module } = use(params);
  const { me, env, members, store, church } = useApp();
  const router = useRouter();
  const [def, setDef] = useState<ModuleDef | null>(null);
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [edits, setEdits] = useState<Record<string, unknown>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const { data: run } = useQuery((s) => currentRun({ store: s, ai: env.ai }, module as ModuleName), [module]);

  useEffect(() => { loadModule(module).then(setDef).catch(() => setDef(null)); }, [module]);
  const merged = (run?.status === "extracted" ? (run.extraction as unknown as MergedExtraction | null) : null);

  // Proposed answers start as "accept" when the model gave a usable one, otherwise "open".
  useEffect(() => {
    if (!merged || !def) return;
    setDecisions((cur) => {
      if (Object.keys(cur).length) return cur;
      const d: Record<string, Decision> = {};
      for (const a of merged.answers) {
        const q = def.questions.find((x) => x.id === a.id);
        d[a.id] = q && coerceProposed(q, a.proposed_answer, members) !== undefined && (a.status === "decided") ? "accept" : "open";
      }
      return d;
    });
  }, [merged, def, members]);

  if (!me || !church) return <p>Loading…</p>;
  if (module !== "planning" && module !== "responsible_ai") return <p>Unknown module.</p>;
  if (!def) return <p>Loading…</p>;

  async function pickFile(f: File) {
    setErr("");
    if (f.size > MAX_TRANSCRIPT_BYTES) return setErr("That file is over 2 MB. Trim it or paste the part you need.");
    setFileName(f.name);
    try {
      if (/\.docx$/i.test(f.name)) {
        const mammoth = await import("mammoth/mammoth.browser");
        const res = await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() });
        setText(normalizeTranscript(res.value));
      } else setText(normalizeTranscript(await f.text(), f.name));
    } catch (e) {
      setErr(`Could not read that file: ${(e as Error).message}`);
    }
  }

  async function runExtract() {
    if (!def) return;
    setErr("");
    if (new Blob([text]).size > MAX_TRANSCRIPT_BYTES) return setErr("The transcript is over 2 MB.");
    setBusy("Reading the transcript…");
    let r = run && (run.status === "in_progress" || run.status === "extracted") && run.path === "transcript" ? run : null;
    if (!r) r = await startRun(env, module as ModuleName, "transcript", me!, defaultAnswers(def));
    const res = await extractTranscript(env, r.id, def, text, me!, (d, t) => setBusy(`Reading the transcript: part ${d} of ${t}…`));
    setBusy("");
    if (!res.ok) return setErr(res.error);
    // The transcript is held in memory only and dropped once answers are confirmed. Clear the field now: extraction is done.
    setText("");
    setDecisions({});
    setEdits({});
  }

  const ctx = {
    answers: Object.fromEntries(Object.entries(edits)), members,
    invite: async (name: string, email: string) => {
      if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email)) return null;
      const m = await store.insert("members", { church_id: church.id, clerk_user_id: null, email: email.trim(), name: name.trim(), roles: ["track_owner"], lock_authority: false, invited_at: new Date().toISOString(), joined_at: null });
      await audit(store, church.id, me.id, "member.invite", "member", m.id, { via: "transcript" });
      return m.id;
    },
  };

  async function confirm() {
    if (!merged || !run || !def) return;
    const answers: Record<string, unknown> = { ...defaultAnswers(def) };
    for (const a of merged.answers) {
      const q = def.questions.find((x) => x.id === a.id)!;
      const d = decisions[a.id];
      if (d === "accept") {
        const v = coerceProposed(q, a.proposed_answer, members);
        if (v !== undefined) answers[a.id] = v;
      } else if (d === "edit" && edits[a.id] !== undefined) answers[a.id] = edits[a.id];
      else if (d === "open") delete answers[a.id];
    }
    const r = await confirmRun(env, run.id, me!, answers, { discardTranscript: true });
    if (r.ok) router.push(`/modules/${module}/output`);
    else setErr(r.error);
  }

  const counts = merged ? { decided: merged.answers.filter((a) => a.status === "decided").length, open: merged.answers.filter((a) => a.status === "open").length, dissent: merged.answers.filter((a) => a.status === "dissent" || a.dissent).length, nd: merged.answers.filter((a) => a.status === "not_discussed").length } : null;

  return (
    <Guard allowed={can.runModules(me)} who="the church admin">
      <ModuleHeader module={module} run={run ?? null} sub="Upload or paste a leadership meeting transcript. The app proposes answers; you confirm every one." />
      {err && <div className="mb-4"><Notice tone="red">{err}</Notice></div>}
      {busy && <div className="mb-4"><Notice title={busy}>This can take a minute.</Notice></div>}

      {!merged && (!run || run.status === "in_progress" || run.status === "adopted" || run.status === "extracted") && (
        <Card title="Add the transcript">
          <p className="mb-3 text-slate-700">Accepts .txt, .vtt, .docx or pasted text, up to 2 MB. The text stays in this browser tab and is discarded when you confirm. Say “Decision D2: …”, “Open D2: …” or “Dissent on D2: …” aloud in the meeting for the strongest results.</p>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={() => fileRef.current?.click()}>Choose a file</Button>
            <input ref={fileRef} type="file" accept=".txt,.vtt,.docx" hidden aria-label="Transcript file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void pickFile(f); e.target.value = ""; }} />
            {fileName && <span>{fileName}</span>}
          </div>
          <label htmlFor="tx" className="mb-1 block font-medium">Or paste the transcript</label>
          <Textarea id="tx" rows={10} value={text} onChange={(e) => setText(e.target.value)} />
          <Button className="mt-3" disabled={!text.trim() || !!busy} onClick={runExtract}>Find the answers</Button>
          <p className="mt-2 text-[0.95rem] text-slate-700">Passages about a named person&apos;s health, family, conduct, finances or work are excluded and are not quoted.</p>
        </Card>
      )}

      {merged && counts && (
        <div className="space-y-4">
          <Card title="Review proposed answers">
            <p>{counts.decided} decided, {counts.open} open, {counts.dissent} with dissent, {counts.nd} not discussed. Nothing is saved as an answer until you accept or edit it. Leave a question open to answer it later.</p>
            {merged.excluded_segments.length > 0 && (
              <div className="mt-3"><Notice tone="amber" title={`${merged.excluded_segments.length} segment${merged.excluded_segments.length === 1 ? " was" : "s were"} left out`}>
                <ul className="ml-5 list-disc">{merged.excluded_segments.map((s, i) => <li key={i}>{s.location}: {s.reason}</li>)}</ul>
              </Notice></div>
            )}
          </Card>
          {merged.answers.map((a) => {
            const q = def.questions.find((x) => x.id === a.id);
            if (!q) return null;
            const coerced = coerceProposed(q, a.proposed_answer, members);
            const d = decisions[a.id] ?? "open";
            const tone = a.status === "decided" ? "green" : a.status === "dissent" ? "red" : a.status === "not_discussed" ? "gray" : "amber";
            return (
              <Card key={a.id}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="font-medium"><span className="mr-2 text-slate-700">{q.id}</span>{q.text}</p>
                  <span className="flex gap-2"><Badge tone={tone}>{a.status.replace("_", " ")}</Badge>{a.proposed_answer !== null && <Badge>{a.confidence}</Badge>}</span>
                </div>
                <p className="mt-2"><strong>Proposed:</strong> {coerced !== undefined ? answerText(q, coerced, { members }) || "(empty)" : a.proposed_answer !== null && a.proposed_answer !== undefined ? `${String(typeof a.proposed_answer === "string" ? a.proposed_answer : JSON.stringify(a.proposed_answer))} (needs editing to fit this question)` : "No answer proposed."}</p>
                {a.quotes.map((qt, i) => <blockquote key={i} className="mt-1 border-l-4 border-slate-300 pl-3 text-slate-800">“{qt.text}” <span className="text-[0.95rem] text-slate-700">{qt.speaker}{qt.timestamp ? `, ${qt.timestamp}` : ""}</span></blockquote>)}
                {a.dissent && <p className="mt-2 text-red-900"><strong>Dissent:</strong> {a.dissent}</p>}
                {a.notes && <p className="mt-1 text-slate-700">{a.notes}</p>}
                <fieldset className="mt-3 flex flex-wrap gap-4" aria-label={`Decision for ${q.id}`}>
                  {(["accept", "edit", "open"] as const).map((o) => (
                    <label key={o} className="flex items-center gap-2"><input type="radio" className="h-5 w-5" name={`d-${a.id}`} disabled={o === "accept" && coerced === undefined} checked={d === o} onChange={() => { setDecisions({ ...decisions, [a.id]: o }); if (o === "edit" && edits[a.id] === undefined) setEdits({ ...edits, [a.id]: coerced }); }} />{o === "accept" ? "Accept" : o === "edit" ? "Edit" : "Leave open"}</label>
                  ))}
                </fieldset>
                {d === "edit" && <div className="mt-3"><QuestionInput q={q} value={edits[a.id]} onChange={(v) => setEdits({ ...edits, [a.id]: v })} ctx={{ ...ctx, answers: { ...ctx.answers, A1: (edits["A1"] ?? merged.answers.find((x) => x.id === "A1")?.proposed_answer) } }} /></div>}
                {d === "edit" && isAnswered(q, edits[a.id], ctx.answers) && <p className="mt-1 text-green-800">Answered</p>}
              </Card>
            );
          })}
          <Card title="Confirm">
            <p className="mb-3">Confirming saves your accepted and edited answers and discards the transcript text. Open questions stay open.</p>
            <Button onClick={confirm}>Confirm these answers</Button>
          </Card>
        </div>
      )}
      {run && run.status === "confirmed" && <Notice tone="green">Answers confirmed. <Link href={`/modules/${module}/output`}>Continue to the documents</Link>.</Notice>}
    </Guard>
  );
}
