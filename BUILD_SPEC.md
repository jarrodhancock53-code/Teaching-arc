# Teaching Arc v1: Build Spec

This spec is for one unattended Claude Code build. Read all of it before writing code. Build in the milestone order in section 13, and finish each milestone's acceptance checks before moving on.

## 0. Rules for this build

1. **Content files are the source of truth.** Everything in `/prompts`, `/modules`, `/templates` and `/evals` was written by the product owner. Load them at runtime. Do not rewrite, shorten or "improve" them. You may fix invalid JSON syntax only, and you must log any such fix in `BUILD_NOTES.md`.
2. **AI never acts on its own.** No code path may lock a week, approve a draft, adopt a document or send anything to a person without a named human action. Generation, review and alignment only ever produce drafts and findings.
3. **No secrets in the repo.** Commit `.env.example` with every variable named and empty. Never commit a real key, token or `.env.local`.
4. **Mock mode is required.** With `MOCK_AI=1`, every model call returns a fixture instead of calling Anthropic. The whole app, all tests and the e2e suite must run in mock mode with no external keys except Supabase and Clerk test keys. If a credential is missing, keep building in mock mode and note it in `BUILD_NOTES.md`.
5. **No new vendors.** Use only the stack in section 2. If something seems to need another service, stop that piece, write the question in `BUILD_NOTES.md`, and continue elsewhere.
6. **Stop and ask, don't guess,** on anything that deletes data, changes permissions, or changes what the AI is allowed to draft. Write the question in `BUILD_NOTES.md` and pick the most restrictive behavior until answered.
7. **Scripture is reference only.** The app never stores or displays Bible text. It shows references; leaders read from their own Bibles.

## 0.5 Build phases

The build runs in two phases. **Phase 1 is Milestone M0 only: a UI prototype with no database, no auth service and no background jobs.** Build M0, satisfy its done list (section 0.6), and stop. Phase 2 (M1 to M9) starts only when the product owner asks for it.

Everything in sections 1 to 12 describes the finished v1. In phase 1, follow those sections for behavior, screens, prompts, checks and permissions, and apply the substitutions in section 0.6.

## 0.6 Milestone M0: UI prototype

**Goal:** the product owner can click through every screen and flow, as any role, on his laptop and on a shared link, and generate real drafts with the real prompts. No Supabase, Clerk, Resend, Google or jobs table.

### Substitutions for phase 1

| Finished v1 | Phase 1 (M0) |
| --- | --- |
| Supabase tables | A `DataStore` interface in `/lib/data` whose types match section 4 exactly, implemented by `BrowserStore` (localStorage, one JSON document). Every screen reads and writes only through `DataStore`, and every method is async so a `SupabaseStore` can replace it in phase 2 without screen changes. |
| Clerk sign-in | A role switcher in the header listing the seeded members. The selected member is the acting user for every permission check, using the same `/lib/auth/can.ts` as section 9. |
| Jobs and worker | The lock pipeline (section 5.3) runs inline from the browser: lock calls the AI route for each track in parallel, then review, then alignment, updating the store as each returns and showing progress on the week view. Same retry and regenerate rules. |
| Model calls | One server route, `/api/ai/[kind]`, loads the prompt files and calls Anthropic, or returns fixtures when `MOCK_AI=1` or no key is set. The browser sends the input; the server stores nothing. |
| Transcript storage | Upload `.txt`, `.vtt`, `.docx` (parsed in the browser with mammoth) or paste. Held in memory only and discarded after confirmation. |
| Google Docs export | "Export" opens a rendered preview of the Doc and offers a markdown download. |
| Email notifications | In-app notifications only, stored in `DataStore`. |
| RLS and audit | Audit rows are still written to `DataStore`. RLS is skipped. |

### Store controls

Settings has three buttons: **Reset sample church** (restores the seed), **Export data** (downloads the store as JSON) and **Import data** (loads a JSON export). These let the product owner move test data between his laptop and the hosted link.

### Seed data

Load on first visit and on reset:

- Church: "Sample Church", profile and AI settings from `/evals/acts-1-1-11/input.json`, Responsible AI and Planning module runs both adopted with plausible answers.
- Members: Pastor (admin, planner, lock authority, Sunday owner), Associate (planner), Kids lead (kids owner), Students lead (students owner), Groups lead (groups owner), Elder (viewer).
- Tracks: sunday (outline mode), kids (K-5), students (grades 6-12), groups.
- Arc: 2027 Acts, quarterly blocks. Q1 "The Spirit Comes" with Sundays from 2027-01-03 to 2027-03-21, and Easter (2027-03-28) as an interruption.
- Weeks: Acts 1:1-11 locked with the four benchmark drafts from the mock fixtures in `in_review` and an alignment result; Acts 1:12-26 at `brief_ready`; Acts 2:1-13 with a partial brief; remaining Q1 weeks `planned` with passages only.

### Hosting and protection

- Local: `pnpm dev`. Works with or without `ANTHROPIC_API_KEY`.
- Shared: deploy the GitHub repo to Vercel. Environment variables for phase 1: `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `MOCK_AI`, `SITE_PASSWORD`, `AI_HOURLY_LIMIT` (default 60).
- Middleware requires `SITE_PASSWORD` on the hosted site (a simple password page that sets an httpOnly cookie). Skip the gate when `SITE_PASSWORD` is unset.
- `/api/ai/[kind]` refuses requests without the password cookie when the gate is on, and enforces `AI_HOURLY_LIMIT` per IP with an in-memory counter. Show a friendly message when the limit is hit.

### What M0 includes from sections 5 to 12

Everything on the screen list (section 8), both modules with both paths (section 6), arc draft and coverage (section 7), the brief standard and lock gate (7.3), all automated checks (5.4), second-pass review, regenerate once rules and alignment (5.3), unlock with reason, approve, compare with last approved, Week at a glance, the permission table (section 9), mock fixtures (12.2), and the eval runner (12.1), which needs no database.

### Done list for M0

- Every screen in section 8 works for the roles allowed to use it, and is hidden or read-only for the rest.
- With `MOCK_AI=1`, the e2e flows in 12.4 pass using the role switcher instead of invites.
- With a real key, locking Acts 1:12-26 produces four drafts, reviews and an alignment result in the UI.
- Unit tests in 12.3 pass, except RLS.
- Reset, export and import work.
- The hosted build asks for the password and enforces the hourly limit.
- `README.md` covers local run, Vercel deploy, phase 1 environment variables and mock mode.
- `BUILD_NOTES.md` lists assumptions, open questions, and any place where a screen needed data or behavior the spec doesn't define.
- No secrets committed.

## 1. What we are building

Teaching Arc plans a church's year of teaching as one connected plan. A preaching team builds an arc of weeks. Each week has a brief written by people. When a week locks, the app drafts four tracks from that brief (Sunday, kids, students, small groups), reviews each draft, checks that all four align, and routes each draft to a named owner for approval and export to Google Docs. Two onboarding modules (Responsible AI, free; Planning the Teaching Year) configure the church before planning starts, either through a questionnaire or from an uploaded meeting transcript.

Out of scope for v1: billing, Planning Center integration, the Sermon Starter workspace, displayed Bible text, mobile apps, member-facing features, worship song suggestions, events, tracks beyond the four generators.

## 2. Stack

| Layer | Choice |
| --- | --- |
| App | Next.js (App Router, latest stable), TypeScript strict, Tailwind CSS |
| UI kit | shadcn/ui |
| Auth | Clerk (identity only; roles live in our database) |
| Data | Supabase Postgres with row-level security; Supabase Storage for uploads |
| AI | Anthropic TypeScript SDK; model from `ANTHROPIC_MODEL`, default `claude-sonnet-5-5` |
| Background work | `jobs` table in Postgres, processed by a worker route triggered on enqueue and by Vercel Cron every minute |
| Email | Resend |
| Google export | Google Drive and Docs APIs via OAuth, `drive.file` scope only |
| Docx parsing | `mammoth` for .docx transcripts |
| Validation | zod |
| Tests | Vitest (unit), Playwright (e2e, mock mode) |
| Hosting | Vercel |
| Package manager | pnpm |

### Environment variables (`.env.example`)

```
NEXT_PUBLIC_APP_URL=
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
CLERK_WEBHOOK_SECRET=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-sonnet-5-5
MOCK_AI=0
RESEND_API_KEY=
EMAIL_FROM=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=
TOKEN_ENCRYPTION_KEY=
CRON_SECRET=
SITE_PASSWORD=
AI_HOURLY_LIMIT=60
```

Phase 1 uses only `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `MOCK_AI`, `SITE_PASSWORD` and `AI_HOURLY_LIMIT`.

## 3. Repo layout

```
/app                     routes (section 8)
/components              UI components
/lib/ai                  model call wrapper, prompt loader, mock fixtures
/lib/checks              automated checks and reference parser
/lib/pipeline            lock pipeline, job handlers, state transitions
/lib/modules             questionnaire engine, transcript handling, generators
/lib/export              Google Docs rendering and upload
/lib/notify              email and in-app notifications
/lib/auth                role and permission helpers
/lib/schemas             zod schemas for every model output and record
/supabase/migrations     SQL migrations including RLS
/prompts                 provided, do not edit
/modules                 provided, do not edit
/templates               provided, do not edit
/evals                   provided fixtures plus eval runner
/tests                   unit and e2e
BUILD_NOTES.md           your questions, decisions and anything skipped
README.md                setup and run instructions
```

## 4. Data model

All tables have `id uuid primary key default gen_random_uuid()`, `created_at`, `updated_at`. Every table except `churches` carries `church_id`.

| Table | Key columns |
| --- | --- |
| `churches` | `name`, `profile jsonb` (planner record from section 6), `ai_settings jsonb`, `groups_cadence text`, `rhythm jsonb`, `export jsonb`, `google_tokens_encrypted text`, `drive_folder_id text` |
| `members` | `clerk_user_id` (null until joined), `email`, `name`, `roles text[]` (admin, planner, track_owner, viewer), `lock_authority bool`, `invited_at`, `joined_at` |
| `tracks` | `key` (sunday, kids, students, groups, or a stored non-generating key), `name`, `age_range`, `alignment`, `translation`, `ai_draft_scope`, `sermon_mode` (sunday only: research_only, outline), `enabled bool`, `generates bool`, `owner_member_id`, `backup_member_id`, `lead_weeks int`, `curriculum jsonb` |
| `module_runs` | `module` (planning, responsible_ai), `path` (solo, transcript), `status` (in_progress, extracted, confirmed, generated, adopted), `answers jsonb`, `extraction jsonb`, `transcript_path text`, `keep_transcript bool`, `outputs jsonb`, `confirmed_by`, `confirmed_at`, `adopted_by`, `adopted_at` |
| `arcs` | `subject`, `start_date`, `end_date`, `structure`, `goal`, `interruptions jsonb` |
| `blocks` | `arc_id`, `name`, `start_date`, `end_date`, `passage_range`, `theme`, `sort` |
| `weeks` | `block_id`, `date`, `passage`, `working_title`, `big_idea`, `big_idea_candidates jsonb`, `movements jsonb`, `gospel_moment`, `application`, `hard_question`, `themes text[]`, `preacher_notes`, `gospel_thread`, `status` (planned, brief_ready, locked), `version int default 0`, `locked_by`, `locked_at` |
| `drafts` | `week_id`, `track_id`, `week_version`, `status` (queued, generating, in_review, needs_changes, approved, stale, failed), `content jsonb`, `auto_checks jsonb`, `review jsonb`, `attempts int`, `owner_edits jsonb`, `approved_by`, `approved_at`, `exported_at`, `export_doc_id` |
| `week_alignments` | `week_id`, `week_version`, `result jsonb`, `glance jsonb` |
| `arc_drafts` | `block_id`, `result jsonb` (arc draft output, kept for reference) |
| `coverage_reports` | `scope` (block, arc), `block_id`, `report jsonb` |
| `jobs` | `kind`, `payload jsonb`, `status` (queued, running, done, failed), `attempts`, `run_after`, `last_error` |
| `audit_log` | `actor_member_id`, `action`, `entity`, `entity_id`, `detail jsonb` |
| `notifications` | `member_id`, `kind`, `entity`, `entity_id`, `read_at` |
| `model_calls` | `call_kind`, `input_tokens`, `output_tokens`, `ms`, `ok bool`, `error text` |

**RLS:** a signed-in user may `select` rows whose `church_id` matches a `members` row with their `clerk_user_id`. All writes go through server actions or route handlers using the service role, after an explicit permission check from `/lib/auth` (section 9). Write a test that a member of church A cannot read church B's rows.

**Audit:** every lock, unlock, approval, adoption, role change and export writes an `audit_log` row.

## 5. Model pipeline

### 5.1 The call wrapper (`/lib/ai/call.ts`)

`callModel(kind, { system, prompt, input })`:

1. Load the prompt file for `kind`. Fill `{{a.b}}` placeholders from `input` (simple dotted lookup; missing value renders empty and is logged).
2. System prompt: `shared_system.txt` for the four track generators; for every other call, the call's own prompt file is the system prompt.
3. User message: the input object as pretty JSON.
4. Parse the reply: strip code fences, `JSON.parse`, validate with the call's zod schema.
5. On parse or schema failure, retry up to 2 more times, appending the validation error to the user message. After 3 failures, return `{ ok: false, error }`.
6. If the reply is `{"error": ...}`, return it as a typed input error, not a retry.
7. Log a `model_calls` row every time.
8. In mock mode, return the fixture for `kind` from `/lib/ai/fixtures` after schema validation.

### 5.2 Calls

| Kind | Prompt file | Runs when | Output schema source |
| --- | --- | --- | --- |
| `arc_draft` | arc_draft.txt | Planner requests a block draft | JSON shape in prompt |
| `coverage_check` | coverage_check.txt | Planner requests coverage, or after arc edits (debounced 60s) | JSON shape in prompt |
| `transcript_extract` | transcript_extractor.txt | Transcript uploaded, per chunk | JSON shape in prompt |
| `module_generate` | profile_policy_generator.txt | Pastor confirms answers | JSON shape in prompt |
| `track_sunday`, `track_kids`, `track_students`, `track_groups` | track_*.txt with shared_system.txt | Week locks | JSON shape in each prompt |
| `second_pass_review` | second_pass_review.txt | After each track draft passes auto checks | JSON shape in prompt |
| `alignment_check` | alignment_check.txt | All generating tracks for a week version are past review | JSON shape in prompt |
| `eval_judge` | eval_judge.txt | Eval runner only | JSON shape in prompt |

Write a zod schema in `/lib/schemas` for every shape. Treat every listed field as required unless the prompt says it can be null.

### 5.3 Lock pipeline (`/lib/pipeline`)

On **lock** (permission: planner or admin):

1. Validate the brief standard (section 7.3). If it fails, refuse and return what's missing.
2. In one transaction: `weeks.status = locked`, `version += 1`, set `locked_by`, `locked_at`; mark every existing draft for this week `stale`; write audit row.
3. For each track where `enabled and generates`: create a `drafts` row (`queued`, current `week_version`) and enqueue a `generate_track` job. Skip the sunday track if `ai_settings.sermon_mode` is `disabled`.

`generate_track` job:

1. Build input: `profile`, `church`, `week` (brief fields plus `previous_week` and `next_week` passages), `track`.
2. Call the track generator. On failure after retries: status `failed`, notify owner and admins.
3. Run automated checks (section 5.4). Store in `auto_checks`. If any check is a hard fail, regenerate once with the failures appended to the input as `"fix_these"`, then re-check.
4. Call `second_pass_review`. If `overall` is `needs_changes` and `attempts < 2`, regenerate once with the review attached as `"fix_these"`, then re-check and re-review.
5. Final status: `in_review` if the last review is `ready` or `leader_decision`; `needs_changes` otherwise. Notify the owner.
6. If no draft for this week version is still `queued` or `generating`, enqueue `alignment_check`.

`alignment_check` job: input is the brief, every non-stale draft's content, and each draft's status. Store result and glance in `week_alignments`. Re-run it (debounced 30s) whenever a draft for the current version is edited or approved, so Week at a glance stays current.

On **unlock** (permission: admin, or planner with `lock_authority`): require a reason; set `status = brief_ready`; mark all drafts for the week `stale` and clear their approvals; notify owners and the church's `notify.on_change` list with the reason; audit. Nothing regenerates until the week is locked again.

**Regenerate with a note** (track owner): enqueue `generate_track` with the owner's note appended as `"owner_note"`, keep the previous content in `owner_edits` history, and reset status to `generating`.

Jobs: claim with `update ... where status = 'queued' and run_after <= now() returning` to avoid double processing; max 3 attempts with backoff of 1, 5 and 15 minutes.

### 5.4 Automated checks (`/lib/checks`)

| Check | Applies to | Result on failure |
| --- | --- | --- |
| Valid against schema | all | handled by call wrapper |
| All Scripture references inside the locked passage, or counted as cross-references | all | fail if any reference is outside the passage's book and chapter range and the total of such references exceeds 2 |
| No quoted Scripture over 25 words (text in double quotes immediately followed or preceded by a reference) | all | flag |
| Gospel moment non-empty | all | fail |
| Kids big idea 12 words or fewer | kids | fail |
| Kids story beats 5 to 8 | kids | fail |
| Group questions total 4 to 6 (observation + interpretation + application) | groups | fail |
| Students group_questions exactly 5 | students | fail |
| Sunday outline movements equal the brief's movements in count and order (compare refs) | sunday, outline mode | fail |
| Sunday outline is null in research_only mode | sunday | fail |
| Notes are 25 words or fewer each (explanation, background) | sunday | flag |

The reference parser must handle full references (`Acts 1:8`, `Acts 1:1-11`, `1 Corinthians 13:4-7`, `John 16:7`), relative references inside the passage's chapter (`(1:3)`, `(1:4-5)`, `1:5, 8`), and book abbreviations. Unit-test it.

## 6. Onboarding modules

### 6.1 Questionnaire engine

Render `/modules/*.json` generically by `type`: `short`, `long`, `choice`, `multi`, `number`, `date_range`, `list` (repeating rows with `fields`), `person` (pick a member or invite by name and email), `person_list`, `person_multi`, `short_upload`, `per_track` (one input of `item_type` per track selected in A1). Options with `"default": true` arrive pre-selected. Save on every change. Show progress per part. A question is answered when it has a value; required questions gate Submit.

`prefill_from` (planning T4) reads from the adopted Responsible AI run. When Responsible AI is adopted, its B3 answer sets the sunday track's `sermon_mode` (`not_at_all` disables the sunday track, `research_only`, `outlining` becomes `outline`) and replaces T4 for the sunday track.

### 6.2 Transcript path

1. Accept `.txt`, `.vtt`, `.docx` or pasted text, up to 2 MB. Store in Supabase Storage under the church's private path.
2. Normalize to plain text with speaker and timestamp where present.
3. Chunk at about 12,000 tokens on paragraph or speaker boundaries, with 500 tokens of overlap.
4. Run `transcript_extract` per chunk. Merge: for each question, the latest chunk with a `stated` answer wins; otherwise the latest `inferred`; all dissent from every chunk is kept; excluded segments are concatenated.
5. Review screen (section 8, screen 4) shows each question's proposed answer, quotes, confidence, status and dissent. The pastor accepts, edits or leaves open. Excluded segments appear only as a count with reasons.
6. After confirmation, delete the stored transcript unless `keep_transcript` was chosen at upload. Audit the deletion.

### 6.3 Generation and adoption

On confirm, run `module_generate` with confirmed answers and the matching templates from `/templates`. Show the documents as editable markdown with preview. Show `missing_sections` with links back to the questions. Adopt (admin only) applies:

- Responsible AI: `churches.ai_settings` (allowed drafts, human-only list, sermon_mode, doctrine reviewer, disclosure) and stores the policy and guidance documents.
- Planning: `churches.profile`, `groups_cadence`, `rhythm`, `export`; creates or updates `tracks` from A1 to A4, T2, T4, O1, O2, R2; creates the `arcs` row and blocks per D3 (quarterly blocks get four blocks by date; other structures create one block to start); sets `members.lock_authority` from D6; stores the leadership summary.

Re-running a module creates a new run; adopting it replaces settings and audits the change.

## 7. Planning

### 7.1 Arc board and block view

Arc board shows blocks as columns and weeks as cards (date, passage, status chip, owner approvals count). Interruption dates show as greyed cards. Planners can draft a block (`arc_draft`), which proposes weeks without overwriting any week that already has a big idea or is past `planned`. Planners accept proposals week by week or all at once.

Block view lists the block's weeks with passage, chosen big idea or candidates, gospel thread, flags, and skipped passages. Coverage findings show grouped by severity with links to weeks.

### 7.2 Week states

`planned` → `brief_ready` (all required brief fields valid) → `locked` (human action). Draft statuses per track live on `drafts`. Week view derives a summary: Locked, In review, Approved (all generating tracks approved), Exported (all approved drafts exported).

### 7.3 Brief standard (lock gate)

| Field | Rule |
| --- | --- |
| passage | parses as a valid reference |
| big_idea | non-empty, 25 words or fewer |
| movements | 2 to 4 items, each with a claim and a reference inside the passage |
| gospel_moment | non-empty |
| application | non-empty |
| hard_question, preacher_notes | optional |

The Lock button is disabled until all pass, and lists what is missing.

## 8. Screens

| # | Route | Screen | Who |
| --- | --- | --- | --- |
| 1 | `/setup` | Church setup: name church, invite people by email, assign roles | First user |
| 2 | `/` | Home: my approvals, upcoming lock deadlines, open flags, module progress | Everyone |
| 3 | `/modules/[module]` | Questionnaire (solo path) | Admin |
| 4 | `/modules/[module]/transcript` | Upload and transcript review | Admin |
| 5 | `/modules/[module]/output` | Generated documents, edit, adopt, export to Docs | Admin |
| 6 | `/arc` | Arc board | Planner, admin; read-only for others |
| 7 | `/arc/blocks/[id]` | Block view with coverage | Planner, admin |
| 8 | `/weeks/[id]/brief` | Week brief editor, lock, unlock with reason | Planner, admin |
| 9 | `/weeks/[id]` | Week view: brief summary, track cards with status, alignment results, regenerate | Planner, admin, owners |
| 10 | `/weeks/[id]/tracks/[key]` | Track review: rendered draft with review notes pinned beside the lines they quote, edit, regenerate with note, approve, compare with last approved version | Track owner, backup |
| 11 | `/weeks/[id]/glance` | Week at a glance (read-only) | All members |
| 12 | `/settings` | Profile, tracks and owners, AI settings, Drive connection, members and roles | Admin |

Render every track draft as a readable lesson, not raw JSON, with an "edit" mode that edits the JSON fields through form inputs. Owner edits save to `content` and keep the generated version in `owner_edits`.

Design: clean, calm, high contrast, readable by older leaders. Body text at least 16 px. No dark patterns, no gamification.

## 9. Roles and permissions

| Action | Admin | Planner | Track owner | Viewer |
| --- | --- | --- | --- | --- |
| Run modules, adopt outputs | Yes | No | No | No |
| Edit profile, tracks, settings, members | Yes | No | No | No |
| Draft and edit arc, blocks, briefs | Yes | Yes | No | No |
| Run arc draft and coverage | Yes | Yes | No | No |
| Lock a week | Yes | Yes | No | No |
| Unlock a locked week | Yes | Only with lock_authority | No | No |
| Edit, regenerate and approve own track | No | No | Yes | No |
| Approve as backup owner | No | No | Backup only | No |
| View weeks, drafts, Week at a glance | Yes | Yes | Yes | Yes |
| Export to Google Docs | Yes | Yes | Own track | No |

A person can hold several roles. Implement every check in `/lib/auth/can.ts` and unit-test the table.

## 10. Google Docs export

Admin connects Google in Settings (OAuth, `drive.file` scope, offline access). Store refresh tokens encrypted with `TOKEN_ENCRYPTION_KEY`. Create a "Teaching Arc" folder, or let the admin paste a folder the app created. Export one Doc per approved draft, named `YYYY-MM-DD Passage Track` (for example `2027-01-03 Acts 1:1-11 Kids`), rendered with headings and bullet lists from the draft. Re-export updates the same Doc. Export happens on demand, and automatically on approval when `export.destination` includes drive. When destination includes email, email the owner a rendered HTML copy on approval.

## 11. Notifications

In-app and email (Resend) for: a draft is ready for its owner; a locked week changed (to owners and `notify.on_change`, with the reason); a lock deadline is two days away and the brief is incomplete (daily cron, to planners). Each email links to the relevant screen.

## 12. Evals and tests

### 12.1 Eval runner (`pnpm eval`)

Uses real API calls (not mock mode). For `/evals/acts-1-1-11/input.json`:

1. Generate all four tracks.
2. Run automated checks: zero hard fails required.
3. Run second-pass review: no draft may end `needs_changes`.
4. Run alignment check: no check may be `fail`.
5. Run `eval_judge` per track against the matching section of `benchmarks.md`: every track must `pass`.
6. Repeat the Sunday track in `research_only` mode and confirm `outline` is null.
7. Write a markdown report with all outputs and scores to `/evals/out/<timestamp>.md`.

If evals fail, do not change prompt files. Record the failure, the draft, and your diagnosis in `BUILD_NOTES.md` for the product owner.

### 12.2 Mock fixtures

Create `/lib/ai/fixtures` by hand-converting each benchmark in `benchmarks.md` into JSON matching its track schema, plus plausible fixtures for every other call kind built from the same Acts 1:1-11 input. Fixtures must pass their schemas and the automated checks.

### 12.3 Unit tests (Vitest)

Reference parser; every automated check; the permission table; week and draft state transitions including unlock; transcript merge rules; questionnaire required-field gating; RLS cross-church isolation (against a local Supabase).

### 12.4 End-to-end (Playwright, mock mode)

1. Setup church, invite a planner and a kids owner.
2. Run Responsible AI solo, generate, adopt; confirm sunday `sermon_mode` updates.
3. Run Planning by transcript using a short fixture transcript that uses spoken decision markers; confirm, adopt; confirm tracks and arc exist.
4. Draft a block, accept weeks, complete a brief, lock.
5. Confirm four drafts reach `in_review` and alignment shows.
6. As kids owner, edit and approve; confirm Week at a glance updates.
7. Unlock with a reason; confirm drafts are stale and approvals cleared.

## 13. Milestones

| # | Milestone | Done when |
| --- | --- | --- |
| M0 | Phase 1 UI prototype (section 0.6). Stop here until asked to continue. | Section 0.6 done list |
| M1 | Scaffold, Clerk auth, church setup, members, invites, roles, settings shell | A user can create a church, invite members, and roles gate routes |
| M2 | Migrations, RLS, audit log | Cross-church RLS test passes |
| M3 | AI wrapper, prompt loader, schemas, mock fixtures, automated checks | Unit tests for parser and checks pass; every fixture validates |
| M4 | Questionnaire engine, transcript path, module generation, adoption | E2E steps 2 and 3 pass |
| M5 | Arc board, block view, arc draft, coverage | E2E step 4 up to lock passes |
| M6 | Brief editor, lock, jobs, generate, review, regenerate, alignment | E2E step 5 passes |
| M7 | Week view, track review, approve, compare, glance, unlock | E2E steps 6 and 7 pass |
| M8 | Google export, email and in-app notifications, deadline cron | Export works against a test Drive when keys exist; otherwise mocked and noted |
| M9 | Eval runner, README, BUILD_NOTES | `pnpm test`, `pnpm e2e` pass; `pnpm eval` runs when a key exists |

Phase 2 begins by implementing `SupabaseStore` against the same `DataStore` interface, replacing the role switcher with Clerk, and moving the inline pipeline to jobs. Screens should need no changes beyond removing the role switcher and the store controls.

## 14. Done means (phase 2)

- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm e2e` all pass in mock mode.
- `README.md` explains local setup, Supabase migration, environment variables, mock mode, and how to run evals.
- `BUILD_NOTES.md` lists every assumption, every question for the product owner, anything skipped, and eval results if a key was available.
- No secrets committed.
