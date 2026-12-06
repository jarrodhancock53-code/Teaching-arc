/**
 * pnpm eval: real API calls (spec 12.1). Needs ANTHROPIC_API_KEY.
 * `pnpm eval --mock` runs the same plumbing on fixtures to check the runner itself; it is not an eval result.
 */
import fs from "node:fs";
import path from "node:path";
import { callModel } from "../lib/ai/call";
import { runChecks, hardFails } from "../lib/checks/checks";
import type { TrackContent, ReviewResult, AlignmentResult, EvalJudgeResult } from "../lib/schemas/ai";

const mock = process.argv.includes("--mock");
if (mock) process.env.MOCK_AI = "1";
if (!mock && !process.env.ANTHROPIC_API_KEY) {
  console.error("ANTHROPIC_API_KEY is not set. The eval runner uses real API calls. Add a key to .env.local, or use --mock to test the runner.");
  process.exit(2);
}

const dir = path.join(process.cwd(), "evals", "acts-1-1-11");
const input = JSON.parse(fs.readFileSync(path.join(dir, "input.json"), "utf8"));
const benchmarks = fs.readFileSync(path.join(dir, "benchmarks.md"), "utf8");
const sections: Record<string, string> = {};
for (const part of benchmarks.split(/\n(?=## )/)) {
  const h = part.match(/^## (.+)$/m)?.[1] ?? "";
  if (/^Sunday/.test(h)) sections.sunday = part;
  else if (/^Kids/.test(h)) sections.kids = part;
  else if (/^Students/.test(h)) sections.students = part;
  else if (/^Small group/.test(h)) sections.groups = part;
}
const KINDS = { sunday: "track_sunday", kids: "track_kids", students: "track_students", groups: "track_groups" } as const;

async function main() {
  const report: string[] = [`# Eval run ${new Date().toISOString()}${mock ? " (MOCK, plumbing check only)" : ""}`, ""];
  let failed = false;
  const fail = (m: string) => {
    failed = true;
    report.push(`**FAIL:** ${m}`, "");
    console.error("FAIL:", m);
  };
  const drafts: Record<string, TrackContent> = {};
  const statuses: Record<string, string> = {};

  for (const t of input.tracks as { key: keyof typeof KINDS }[]) {
    const res = await callModel(KINDS[t.key], { profile: input.profile, church: input.church, week: input.week, track: t });
    report.push(`## ${t.key}`, "");
    if (!res.ok) { fail(`${t.key} generation: ${res.error}`); continue; }
    const content = res.data as TrackContent;
    drafts[t.key] = content;
    const checks = runChecks(content, { passage: input.week.passage, mode: t.key === "sunday" ? "outline" : null, briefMovements: input.week.movements });
    const hard = hardFails(checks);
    if (hard.length) fail(`${t.key} automated checks: ${hard.map((c) => c.detail).join("; ")}`);
    const review = await callModel("second_pass_review", { draft_id: t.key, profile: input.profile, week: input.week, track: t, draft: content });
    if (!review.ok) fail(`${t.key} review: ${review.error}`);
    else {
      const r = review.data as ReviewResult;
      statuses[t.key] = r.overall === "needs_changes" ? "needs_changes" : "in_review";
      if (r.overall === "needs_changes") fail(`${t.key} review overall is needs_changes`);
    }
    const judge = await callModel("eval_judge", { track: t.key, draft: content, benchmark: sections[t.key] ?? "" });
    if (!judge.ok) fail(`${t.key} judge: ${judge.error}`);
    else {
      const j = judge.data as EvalJudgeResult;
      report.push(`Scores: ${JSON.stringify(j.scores)}; pass: ${j.pass}`, "");
      if (!j.pass) fail(`${t.key} judge did not pass: ${JSON.stringify(j.low_score_quotes)}`);
    }
    report.push("```json", JSON.stringify(content, null, 2), "```", "");
  }

  const al = await callModel("alignment_check", { week: input.week, drafts: Object.entries(drafts).map(([track, content]) => ({ track, status: statuses[track] ?? "in_review", content })) });
  report.push("## alignment", "");
  if (!al.ok) fail(`alignment: ${al.error}`);
  else {
    const a = al.data as AlignmentResult;
    for (const c of a.checks) if (c.verdict === "fail") fail(`alignment ${c.item}: ${c.note}`);
    report.push("```json", JSON.stringify(a, null, 2), "```", "");
  }

  const ro = await callModel("track_sunday", { profile: input.profile, church: input.church, week: input.week, track: { ...input.tracks[0], sermon_mode: "research_only" } });
  report.push("## sunday research_only", "");
  if (!ro.ok) fail(`research_only generation: ${ro.error}`);
  else if ((ro.data as { outline: unknown }).outline !== null) fail("research_only outline is not null");

  const outDir = path.join(process.cwd(), "evals", "out");
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, `${new Date().toISOString().replace(/[:.]/g, "-")}.md`);
  fs.writeFileSync(file, report.join("\n"));
  console.log(failed ? "Eval finished with failures." : "Eval passed.", "Report:", file);
  process.exit(failed ? 1 : 0);
}
main();
