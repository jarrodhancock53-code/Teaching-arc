# BUILD_NOTES.md

Phase 1 (M0 UI prototype). Branch `m0-prototype`.

## 0. Plan (written before any code)

### DataStore interface (`/lib/data`)
Types in `lib/data/types.ts` mirror section 4 table by table (`Church`, `Member`, `Track`, `ModuleRun`, `Arc`, `Block`, `Week`, `Draft`, `WeekAlignment`, `ArcDraft`, `CoverageReport`, `AuditLog`, `Notification`, `ModelCall`). `jobs` is omitted: phase 1 has no job queue.

```ts
interface DataStore {
  // generic row access, every method async
  list<T extends TableName>(table: T, where?: Partial<Row<T>>): Promise<Row<T>[]>
  get<T>(table: T, id: string): Promise<Row<T> | null>
  insert<T>(table: T, data: NewRow<T>): Promise<Row<T>>
  update<T>(table: T, id: string, patch: Partial<Row<T>>): Promise<Row<T>>
  remove<T>(table: T, id: string): Promise<void>
  // session + store controls
  getActingMemberId(): Promise<string | null>
  setActingMemberId(id: string): Promise<void>
  subscribe(cb: () => void): () => void
  resetToSeed(): Promise<void>
  exportData(): Promise<string>
  importData(json: string): Promise<void>
}
```
`BrowserStore` keeps one JSON document in localStorage and re-reads it on every call, so tabs stay consistent. `SupabaseStore` in phase 2 implements the same interface. Screens never touch localStorage directly.

### Route list
Section 8 as written, plus `/login` (site password page), `/api/login`, `/api/ai/[kind]`, `/api/status` (mock flag, gate flag) and `/api/content/[type]/[name]` (serves `/modules`, `/templates`, `/evals` files at runtime).
`/setup`, `/`, `/modules/[module]`, `/modules/[module]/transcript`, `/modules/[module]/output`, `/arc`, `/arc/blocks/[id]`, `/weeks/[id]/brief`, `/weeks/[id]`, `/weeks/[id]/tracks/[key]`, `/weeks/[id]/glance`, `/settings`.

### Build order
1. Scaffold (Next, TS strict, Tailwind, Vitest, Playwright), `.env.example`, `.gitignore`.
2. Schemas, types, ref parser, automated checks, brief standard, `can.ts`, state transitions (with unit tests).
3. AI layer: prompt loader, `callModel` wrapper, mock fixtures, `/api/ai/[kind]`, password gate and rate limit.
4. DataStore, BrowserStore, seed, React provider, role switcher, shell.
5. Screens: Home, Settings and Setup, Arc board and Block view, Week brief, Week view and pipeline, Track review, Glance, Modules (questionnaire, transcript, output).
6. E2E (12.4), README, final BUILD_NOTES summary.

### Mock fixtures from benchmarks.md
Hand-convert each benchmark section into JSON in `lib/ai/fixtures/` (`track_sunday.json`, `track_kids.json`, `track_students.json`, `track_groups.json`, plus `second_pass_review_*`, `alignment_check`, `arc_draft`, `coverage_check`, `transcript_extract`, `module_generate`, `eval_judge`). Fields the benchmark doesn't spell out are filled with plausible text that stays inside the benchmark's claims. Every fixture is validated against its zod schema and the automated checks in a unit test. For input other than Acts 1:1-11, mock mode builds schema-valid drafts from the brief itself (labelled as mock) so locking other weeks also works.

## 1. Assumptions and decisions
When the spec was silent I chose the most restrictive behavior.

**AI layer**
- Track generators send `shared_system.txt` as the system prompt, and the filled track prompt plus the input JSON as the user message.
- Replies are validated with zod, with up to 2 retries. Mock mode is on when `MOCK_AI=1` or no key is set.
- Mock fixtures are returned verbatim for the Acts 1:1-11 benchmark. Any other passage gets schema-valid drafts built from the brief, labelled as mock.
- Rate limit is in memory, per IP, per server instance (resets on cold start).

**Permissions (UI-only, no real auth in M0)**
- Owners and backups must hold the `track_owner` role. Backups can edit, regenerate, retry and approve (owner decision, after M0 review).
- Admins and planners cannot edit, regenerate or approve a track unless they own it. Everyone can open a track review read-only.
- Members are never deleted. The church always keeps at least one admin.
- Locked briefs are read-only. Editing an approved draft clears the approval.
- Approving a `needs_changes` draft needs an acknowledgement checkbox. Hard check failures block approval.
- Retrying a failed or interrupted draft is allowed for admin, planner or the owner.

**Planning module and settings**
- Adoption derives settings from confirmed answers, not from the model's `planner_record`.
- Adopting Planning never replaces an arc that already has weeks (rule 6, avoids deleting data). It keeps the arc and returns a warning.
- T4 left open (owner decision, option 2): Sunday defaults to `outline`; kids, students and groups to `full`; other tracks to `none`. An adopted Responsible AI run (B1/B3) still wins. An admin can change any of these in Settings. See `defaultDraftScope` in `lib/modules/engine.ts`.
- Sunday scope mapping: B3 outlining → `outline`, research_only → `prompts_only`, not_at_all → `none`.
- Middle school and high school share one combined `students` track (owner decision): choosing either in A1 gives the `students` track. Other extra tracks (preschool, young adults, and so on) are stored as non-generating.
- `adopting_body` is "the leadership team". `keep_transcript` is always false. Uploaded files keep only the file name.

**Pipeline**
- Generation → checks → regenerate once on hard fail → second-pass review → regenerate once on `needs_changes` → status → notify owner → alignment once nothing is queued or generating.
- Conditional atomic writes (`update(..., {unless})`) stop a draft that went stale (unlock mid-run) from being overwritten.
- Alignment re-runs are debounced (`NEXT_PUBLIC_ALIGNMENT_DEBOUNCE_MS`, default 30000).
- Outside-reference limit counts distinct references (2). Bare chapters in prose are ignored; relative references resolve only inside the passage's chapters.
- Coverage check runs manually only (no 60 s auto-run).

**Other**
- Deadline notifications (owner decision): `checkDeadlines` notifies admins and planners once per week and deadline date when an unlocked week's lock deadline is within 7 days or past. With no cron in phase 1, it runs when Home opens; phase 2 should call it from `/api/cron/deadlines`.
- Drive connection is a disabled placeholder. Export is a preview plus a markdown download.
- Seed: Sample Church, 6 members, 4 tracks, 2027 Acts arc, 12 Q1 weeks. Week 1 locked with fixture drafts, week 2 (Acts 1:12-26) brief_ready, week 3 partial. Easter 2027-03-28 is an interruption in Q2.
- Planning A4 ("How closely should each track follow Sunday?") has no Sunday row: Sunday is the anchor, so its alignment is always `same_text`, it is excluded from the required check, and it never blocks Submit. Only A4 is affected; no other per_track question or Responsible AI question has this problem (`perTrackKeys` in `lib/modules/engine.ts`).
- Draft this block timed out on Vercel (504 FUNCTION_INVOCATION_TIMEOUT, "client disconnected" in the Anthropic console): one `arc_draft` call writing a whole quarter outlasted the function. **Chunking is the real fix, not the higher `maxDuration`.** `draftBlock` now drafts 4 to 6 weeks at a time, one call after another, and merges them. The 120 s to 300 s `maxDuration` raise only adds headroom for a single part.
  - Each part is told its position ("weeks 6 to 10 of 13"), the block theme and arc goal, the previous part's last passage, and the passages, working titles and big idea candidates already drafted (passages also go in `must_skip`). The prompt file is untouched; these travel as extra input fields.
  - Part boundaries are chosen by the model at a natural literary break (the code offers up to 6 Sundays and the model ends where the text breaks, at least 4 unless fewer remain). A part that returns no weeks after others did means the passage range ran out, which ends the draft as complete with a note.
  - Parts are saved as they finish (`arc_drafts.progress`). If a part fails, the finished parts stay as proposals and "Retry the failed part" continues from there without redoing the finished ones. A first-part failure saves nothing and leaves an earlier proposal alone. Check coverage is held back until the draft is complete.
  - `callModel` limits: `max_tokens` 16000 for `arc_draft` and `coverage_check`, 8192 for the rest. A reply cut off at `max_tokens` is not retried ("The reply was cut off"). `AI_TIME_BUDGET_MS` (default 120000) stops retries that would not fit; the first attempt is never cut short by it (the SDK request timeout is 280 s, under the 300 s limit). Non-JSON server errors now show the HTTP status and any Vercel error code.
- `checkDeadlines` runs one check at a time per store and church. Home runs it from an effect that React can run twice, and two overlapping runs wrote every deadline notification twice. Overlapping calls now share one run, and each week re-reads the notifications just before writing.
- TypeScript is pinned to 6.0 because typescript-eslint does not support TS 7. The React-compiler lint rules `set-state-in-effect` and `refs` are warnings, not errors, because the code uses load-on-mount effects deliberately.

## 2. Open questions for the product owner
Answered: T4 left open uses per-track defaults (option 2); re-adopting Planning keeps the arc and warns (keep as is); middle and high school share one `students` track; deadline notification added; backups can edit.

Still open:
1. Hosted build: choose the `SITE_PASSWORD` and `AI_HOURLY_LIMIT` to set in Vercel.
2. Real-key path not yet verified. Before the first real run, set a spending limit on the Anthropic key. Then run pnpm eval and lock Acts 1:12-26 once to confirm four drafts come back.

## 3. Gaps in the spec that a screen needed
- Where a track generator's filled prompt goes (system vs user message).
- What "adopt" does when the arc already exists.
- How Sunday scope maps from the Planning answers.
- Behavior for T4 left open (now decided, see section 1).
- Whether backups may edit.
- What approving a `needs_changes` draft requires.
- Whether editing an approved draft keeps the approval.
- How outside references are counted, and how relative references like "v. 5" resolve.
- What the Drive screen does before Phase 2.

## 4. Summary (end of M0)

**What works** (M0 done list)
- Every section 8 screen: Home, Setup, Settings, Arc, Block, Week brief, Week view, Track review, Glance, and the module questionnaire, transcript and output screens. Role switcher gates each by role (hidden or read-only).
- Lock pipeline: locking Acts 1:12-26 yields four drafts, second-pass reviews and an alignment result (in mock mode here). Unlock marks drafts stale.
- Reset, export and import in Settings.
- Hosted build: with `SITE_PASSWORD` set, pages redirect to `/login`, `/api/*` returns 401 without the cookie, and `AI_HOURLY_LIMIT` returns 429 with a friendly message. I verified this by running the production build with `SITE_PASSWORD=hunter2 AI_HOURLY_LIMIT=3`.
- README covers local run, Vercel deploy, env vars and mock mode. No secrets are committed (`.env.local` is ignored).

**What is mocked**
- All AI output (no key). Fixtures come from `evals/acts-1-1-11/benchmarks.md`. The Drive connection is a disabled placeholder and no email is sent; deadline notifications are in-app only.

**Test results**
- Unit: 133 passed (10 files). RLS tests are excluded as the spec allows.
- E2E (Playwright, mock mode): 6 passed (6 of 6), including the full 12.4 flow, role gating, and reset/export/import.
- `pnpm typecheck` clean; `pnpm lint` 0 errors (15 warnings); `pnpm build` passes.
- `pnpm eval --mock` runs the eval runner end to end. It is a plumbing check, not a quality result.

**Not verified**
- The real-key path. No key was available, so "with a real key, locking Acts 1:12-26 gives four drafts" and `pnpm eval` have not run against the real model.

**What I need from you**
- An `ANTHROPIC_API_KEY` (with a spending limit) to run the real-key check and `pnpm eval`.
- Answers to the open questions above (the `SITE_PASSWORD` and `AI_HOURLY_LIMIT` choices).
- A `SITE_PASSWORD` for the Vercel deployment.
