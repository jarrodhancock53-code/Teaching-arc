"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useApp, useQuery } from "@/lib/data/provider";
import { Badge, Button, Card, Disclosure, Label, Loading, Notice, PageTitle, Textarea, cx } from "@/components/ui";
import { DraftBadge, fmtDate } from "@/components/status";
import { DraftView } from "@/components/draft-view";
import { JsonEditor } from "@/components/json-editor";
import { can } from "@/lib/auth/can";
import { approveDraft, lastApprovedSnapshot, regenerateWithNote, retryDraft, saveOwnerEdit, activeRuns } from "@/lib/pipeline/pipeline";
import { blocksToMarkdown, docName, draftBlocks, markdownToHtml } from "@/lib/export/render";
import { diffLines, flatten } from "@/lib/export/diff";
import { audit } from "@/lib/notify/notify";
import { hardFails } from "@/lib/checks/checks";
import { isActiveDraft } from "@/lib/pipeline/transitions";
import { AllApproved, allTracksApproved } from "@/components/success";
import { memberName } from "@/lib/data/helpers";
import type { TrackContent } from "@/lib/schemas/ai";
import type { Draft } from "@/lib/data/types";

// The view switch is a row of text tabs, not four buttons: the selected one is underlined.
const tab = (on: boolean) => cx("-mb-px inline-flex min-h-11 min-w-11 items-center justify-center border-b-2 px-0.5 font-medium hover:text-brand-700", on ? "border-brand-700 font-semibold text-slate-900" : "border-transparent text-slate-700");

export default function TrackReview({ params }: { params: Promise<{ id: string; key: string }> }) {
  const { id, key } = use(params);
  const { me, env, tracks, members, church } = useApp();
  const track = tracks.find((t) => t.key === key);
  const { data } = useQuery(async (s) => {
    const [week, drafts] = await Promise.all([s.get("weeks", id), s.list("drafts", { week_id: id })]);
    return { week, drafts };
  }, [id]);
  const [mode, setMode] = useState<"read" | "edit" | "compare" | "export">("read");
  const [edit, setEdit] = useState<TrackContent | null>(null);
  const [note, setNote] = useState("");
  const [ack, setAck] = useState(false);
  const [msg, setMsg] = useState<{ tone: "red" | "green"; text: string } | null>(null);
  const [snapshot, setSnapshot] = useState<Awaited<ReturnType<typeof lastApprovedSnapshot>>>(null);

  const draft: Draft | undefined = data && track ? data.drafts.filter((d) => d.track_id === track.id && d.week_version === data.week?.version).sort((a, b) => b.created_at.localeCompare(a.created_at))[0] : undefined;
  const staleOnly: Draft | undefined = data && track && !draft ? data.drafts.filter((d) => d.track_id === track.id).sort((a, b) => b.created_at.localeCompare(a.created_at))[0] : undefined;
  const shown = draft ?? staleOnly;

  useEffect(() => {
    if (mode === "compare" && shown) void lastApprovedSnapshot(env, shown).then(setSnapshot);
  }, [mode, shown, env]);

  // The phone approval bar hides itself while the approval card is on screen.
  const [approvalInView, setApprovalInView] = useState(false);
  useEffect(() => {
    const el = document.getElementById("approval");
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setApprovalInView(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, [shown?.id, shown?.status]);

  if (!data || !me || !church) return <Loading />;
  const { week } = data;
  if (!week || !track) return <p>Week or track not found.</p>;
  const owner = can.editTrack(me, track);
  const approver = can.approveTrack(me, track);
  const content = shown?.content ?? null;
  const weekLive = data.drafts.filter((d) => d.week_version === week.version).sort((a, b) => b.created_at.localeCompare(a.created_at)).filter((d, i, all) => all.findIndex((x) => x.track_id === d.track_id) === i);
  const expectedTracks = tracks.filter((t) => t.enabled && t.generates).length;
  const active = shown ? isActiveDraft(shown) : false;
  const interrupted = !!shown && active && !activeRuns.has(shown.id);
  const stale = shown?.status === "stale";
  const failedChecks = shown?.auto_checks ? hardFails(shown.auto_checks) : [];
  // Same condition that shows the Approve button in the card. The phone bar only appears when there is something to approve.
  const canApproveNow = !!shown && approver && !stale && !active && (shown.status === "in_review" || shown.status === "needs_changes");
  const goToApproval = () => {
    const el = document.getElementById("approval");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
    el?.focus({ preventScroll: true });
  };
  const checksToLook = (shown?.auto_checks ?? []).filter((c) => !c.ok).length;
  const reviewToLook = (shown?.review?.checks ?? []).filter((c) => c.verdict !== "pass").length;

  const act = async (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) => {
    setMsg(null);
    const r = await fn();
    setMsg(r.ok ? { tone: "green", text: ok } : { tone: "red", text: r.error ?? "That did not work." });
    return r.ok;
  };

  const md = content ? blocksToMarkdown(draftBlocks(content)) : "";
  const name = docName(week.date, week.passage, track.name);

  async function download() {
    if (!shown || !content) return;
    const blob = new Blob([md], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${name}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
    await env.store.update("drafts", shown.id, { exported_at: new Date().toISOString(), export_doc_id: `preview:${name}` });
    await audit(env.store, church!.id, me!.id, "draft.export", "draft", shown.id, { name, destination: "markdown_download" });
  }

  return (
    <div className={canApproveNow ? "pb-24 md:pb-0" : undefined}>
      <PageTitle
        sub={<>{fmtDate(week.date)}. Owner: {memberName(members, track.owner_member_id)}. Backup: {memberName(members, track.backup_member_id)}. <Link href={`/weeks/${id}`} className="inline-flex min-h-11 items-center print:hidden">Week view</Link></>}
        actions={shown ? <DraftBadge status={shown.status} /> : undefined}
      >
        {track.name}: {week.passage}
      </PageTitle>
      {msg && <div className="mb-4"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      {!owner && !approver && <div className="mb-4"><Notice>You can read this draft. Only {memberName(members, track.owner_member_id)}{track.backup_member_id ? ` and the backup ${memberName(members, track.backup_member_id)}` : ""} can act on it.</Notice></div>}
      {allTracksApproved(weekLive, expectedTracks) && <AllApproved count={expectedTracks} href={`/weeks/${id}`} next="See the week" />}
      {!shown && (
        <Notice tone="amber">
          <p>There is no draft for this track yet. Drafts appear after the week is locked.</p>
          <p className="mt-1">{week.status !== "locked" && can.editArc(me) ? <Link href={`/weeks/${id}/brief`} className="inline-flex min-h-11 items-center font-medium">Open the brief to lock this week</Link> : <Link href={`/weeks/${id}`} className="inline-flex min-h-11 items-center font-medium">Back to the week</Link>}</p>
        </Notice>
      )}
      {stale && <div className="mb-4"><Notice tone="amber" title="This draft is out of date.">The week was unlocked. Nothing regenerates until it is locked again.</Notice></div>}
      {shown?.status === "failed" && <div className="mb-4"><Notice tone="red" title="Generation failed">{shown.owner_edits.last_error}</Notice></div>}
      {(active && !interrupted) && <Notice title="Generating…">This draft is being written and reviewed. It will appear here when it is done.</Notice>}
      {interrupted && <Notice tone="amber" title="Generation was interrupted">The page was closed or reloaded before this finished.</Notice>}
      {shown && (shown.status === "failed" || interrupted) && can.retryDraft(me, track) && (
        <Button className="mt-3" onClick={() => act(() => retryDraft(env, shown.id, me), "Retrying.")}>Retry</Button>
      )}

      {shown && content && (
        <>
          <div className="mb-6 flex flex-wrap gap-x-5 border-b border-slate-300 print:hidden" role="group" aria-label="View">
            <button type="button" aria-pressed={mode === "read"} className={tab(mode === "read")} onClick={() => setMode("read")}>Read</button>
            {owner && !stale && !active && <button type="button" aria-pressed={mode === "edit"} className={tab(mode === "edit")} onClick={() => { setEdit(JSON.parse(JSON.stringify(content))); setMode("edit"); }}>Edit</button>}
            <button type="button" aria-pressed={mode === "compare"} className={tab(mode === "compare")} onClick={() => setMode("compare")}>Compare with last approved</button>
            {shown.status === "approved" && can.exportTrack(me, track) && <button type="button" aria-pressed={mode === "export"} className={tab(mode === "export")} onClick={() => setMode("export")}>Export</button>}
          </div>

          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <Card object className="lg:px-9 lg:py-8">
              {mode === "read" && <DraftView content={content} review={shown.review} checks={shown.auto_checks} />}
              {mode === "edit" && edit && (
                <div>
                  <JsonEditor value={edit as never} onChange={(v) => setEdit(v as unknown as TrackContent)} />
                  <div className="mt-4 flex gap-2">
                    <Button onClick={async () => { if (await act(() => saveOwnerEdit(env, shown.id, me, edit), "Saved. Your edit keeps the generated version in the history.")) setMode("read"); }}>Save changes</Button>
                    <Button variant="secondary" onClick={() => setMode("read")}>Cancel</Button>
                  </div>
                </div>
              )}
              {mode === "compare" && (
                !snapshot ? <p>There is no approved version to compare with yet.</p> : (
                  <div>
                    <p className="mb-3 text-slate-700">Comparing with the version {memberName(members, snapshot.approved_by)} approved on {new Date(snapshot.approved_at).toLocaleString()} (week version {snapshot.week_version}). <Badge tone="red">removed</Badge> <Badge tone="green">added</Badge></p>
                    <pre className="whitespace-pre-wrap font-sans">
                      {diffLines(flatten(snapshot.content), flatten(content)).filter((l) => l.kind !== "same").map((l, i) => (
                        <div key={i} className={l.kind === "added" ? "bg-green-100" : "bg-red-100"}>{l.kind === "added" ? "+ " : "- "}{l.text}</div>
                      ))}
                    </pre>
                    {diffLines(flatten(snapshot.content), flatten(content)).every((l) => l.kind === "same") && <p>No differences.</p>}
                  </div>
                )
              )}
              {mode === "export" && (
                <div>
                  <p className="mb-2 text-slate-700">Preview of the Google Doc <strong>{name}</strong>. Google export arrives in phase 2; for now you can download this as markdown.</p>
                  <div className="rounded border border-slate-300 bg-leaf p-4" dangerouslySetInnerHTML={{ __html: markdownToHtml(md) }} />
                  <Button className="mt-3" onClick={download}>Download markdown</Button>
                  {shown.exported_at && <p className="mt-2 text-meta">Exported {new Date(shown.exported_at).toLocaleString()}.</p>}
                </div>
              )}
            </Card>

            <aside className="approval-aside space-y-6 lg:sticky lg:top-4 lg:self-start">
              <div id="approval" tabIndex={-1} className="scroll-mt-4 rounded-sm outline-none">
              <Card panel title="Approval">
                {shown.status === "approved" ? <p>Approved by {memberName(members, shown.approved_by)} on {shown.approved_at && new Date(shown.approved_at).toLocaleString()}.</p> : <p className="text-slate-700">Not approved yet.</p>}
                {approver && !stale && !active && (shown.status === "in_review" || shown.status === "needs_changes") && (
                  <div className="mt-3">
                    {shown.status === "needs_changes" && (
                      <label className="mb-2 flex min-h-11 items-start gap-2"><input type="checkbox" className="mt-1 h-5 w-5" checked={ack} onChange={(e) => setAck(e.target.checked)} /> I have read the review findings and still want to approve.</label>
                    )}
                    <Button disabled={failedChecks.length > 0 || (shown.status === "needs_changes" && !ack)} onClick={() => act(() => approveDraft(env, shown.id, me), "Approved.")}>Approve this draft</Button>
                    {failedChecks.length > 0 && <p className="mt-2 font-semibold text-red-800">Fix the failed automated checks first.</p>}
                  </div>
                )}
                {!approver && <p className="mt-2 text-slate-700 print:hidden">Only the owner or backup can approve.</p>}
              </Card>
              </div>
              <div className="border-b border-slate-300">
              {owner && !stale && !active && (
                <Disclosure title="Regenerate with a note" summary="Ask for a different draft" defaultOpen={note.length > 0}>
                  <Label htmlFor="note">Tell the drafter what to change</Label>
                  <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} />
                  <Button className="mt-3" variant="secondary" onClick={async () => { if (await act(async () => { const r = await regenerateWithNote(env, shown.id, me, note); return r; }, "Regenerating. Your previous version stays in the history.")) setNote(""); }}>Regenerate</Button>
                  <p className="mt-2 text-meta text-slate-700">Regenerating clears any approval.</p>
                </Disclosure>
              )}
              <Disclosure title="Automated checks" summary={checksToLook === 0 ? `All ${(shown.auto_checks ?? []).length} passed` : `${checksToLook} to look at`} defaultOpen={checksToLook > 0}>
                <ul className="space-y-1.5">
                  {(shown.auto_checks ?? []).map((c) => (
                    <li key={c.id} className={c.ok ? undefined : cx("border-y-2 px-2 py-1.5 font-bold", c.severity === "fail" ? "border-red-800 bg-red-50 text-red-800" : "border-amber-700 bg-amber-50 text-amber-900")}>
                      {c.ok ? <Badge tone="green">pass</Badge> : <Badge tone={c.severity === "fail" ? "red" : "amber"}>{c.severity}</Badge>} {c.label}
                    </li>
                  ))}
                </ul>
              </Disclosure>
              <Disclosure
                title="Second-pass review"
                summary={!shown.review ? "No review" : reviewToLook === 0 ? `${shown.review.overall.replace("_", " ")}. All ${shown.review.checks.length} passed` : `${shown.review.overall.replace("_", " ")}. ${reviewToLook} to look at`}
                defaultOpen={!shown.review || shown.review.overall !== "ready" || reviewToLook > 0}
              >
                {!shown.review ? <p>No review.</p> : (
                  <>
                    <p className="mb-2">Overall: <Badge tone={shown.review.overall === "ready" ? "green" : shown.review.overall === "needs_changes" ? "red" : "amber"}>{shown.review.overall.replace("_", " ")}</Badge></p>
                    <ul className="space-y-1.5">{shown.review.checks.map((c, i) => <li key={i} className={c.verdict === "pass" ? undefined : cx("border-y-2 px-2 py-1.5 font-bold", c.verdict === "fail" ? "border-red-800 bg-red-50 text-red-800" : "border-amber-700 bg-amber-50 text-amber-900")}><Badge tone={c.verdict === "pass" ? "green" : c.verdict === "fail" ? "red" : "amber"}>{c.verdict}</Badge> {c.item.replace(/_/g, " ")}</li>)}</ul>
                  </>
                )}
              </Disclosure>
              <Disclosure title="History" summary={`${shown.owner_edits.history.length} ${shown.owner_edits.history.length === 1 ? "entry" : "entries"}`}>
                <ul className="space-y-1 text-meta">{shown.owner_edits.history.map((h, i) => <li key={i}>{new Date(h.at).toLocaleString()}: {h.kind}{h.by ? ` by ${memberName(members, h.by)}` : ""}{h.note ? ` (${h.note})` : ""}</li>)}</ul>
              </Disclosure>
              </div>
            </aside>
          </div>
        </>
      )}

      {/* Phone only. Never approves anything itself: it shows where the draft stands and jumps to the approval card,
          which keeps its own acknowledgement and check rules. Hidden while that card is on screen. */}
      {canApproveNow && shown && !approvalInView && (
        <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t border-slate-500 bg-paper px-4 py-3 shadow-[0_-2px_8px_rgba(35,31,27,0.08)] md:hidden">
          <DraftBadge status={shown.status} />
          <Button className="whitespace-nowrap" onClick={goToApproval}>Review and approve</Button>
        </div>
      )}
    </div>
  );
}
