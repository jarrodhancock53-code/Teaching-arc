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
(filled in as the build proceeds)

## 2. Open questions for the product owner
(filled in as the build proceeds)

## 3. Gaps in the spec that a screen needed
(filled in as the build proceeds)
