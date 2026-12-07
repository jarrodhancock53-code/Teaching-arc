# Teaching Arc (Phase 1: M0 UI prototype)

A planning tool for church teaching teams. Phase 1 runs entirely in the browser: data lives in localStorage (`BrowserStore`), a header role switcher stands in for sign-in, and the lock pipeline runs inline. Phase 2 swaps in Supabase behind the same `DataStore` interface.

Content files in `/prompts`, `/modules`, `/templates` and `/evals` are the source of truth and are loaded at runtime. Do not edit them to change app behavior.

## Run locally

```bash
pnpm install
cp .env.example .env.local   # optional; leave the key empty for mock mode
pnpm dev                     # http://localhost:3000
```

First run seeds "Sample Church" (six members, four tracks, a 2027 Acts arc, week 1 locked, week 2 ready to lock). Use the role switcher in the header to act as Admin, Planner, Teacher and so on. Settings has **Reset to sample data**, **Export** and **Import**.

## Mock mode

With no `ANTHROPIC_API_KEY`, or with `MOCK_AI=1`, every AI call returns fixtures built from `evals/acts-1-1-11/benchmarks.md`, or schema-valid drafts built from the brief itself for other passages. A banner shows when mock mode is on. Add a key and set `MOCK_AI=0` to use the real model; the same routes and schemas are used.

## Environment variables (phase 1)

| Var | Purpose |
| --- | --- |
| `ANTHROPIC_API_KEY` | Real model calls. Empty means mock mode. Server only. |
| `ANTHROPIC_MODEL` | Model id, default `claude-sonnet-5-5`. |
| `MOCK_AI` | `1` forces mock mode. |
| `SITE_PASSWORD` | If set, every page and API route asks for it (hosted build). Empty disables the gate. |
| `AI_HOURLY_LIMIT` | Max AI calls per IP per hour (default 60). In memory, per server instance. |
| `AI_TIME_BUDGET_MS` | Time one AI call may spend on retries (default 120000). The first attempt always runs; a retry starts only if it should fit. |

Optional: `NEXT_PUBLIC_ALIGNMENT_DEBOUNCE_MS` (default 30000) delays the alignment re-run after draft changes.

Never commit `.env.local`. No secrets live in the repo.

## Deploy to Vercel

1. Push the repo to GitHub and import it in Vercel.
2. Add `SITE_PASSWORD`, `AI_HOURLY_LIMIT`, and optionally `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `MOCK_AI` in Project Settings.
3. Deploy. Visitors are sent to `/login` until they enter the password. Data stays in each visitor's own browser.

The in-memory rate limit is per server instance and trusts `x-forwarded-for`, so on Vercel it is a soft limit. The spending cap on the API key is the real protection.

## Tests

```bash
pnpm typecheck && pnpm lint
pnpm test        # unit tests (Vitest)
pnpm e2e         # Playwright, runs in mock mode with the role switcher
pnpm eval        # real-API eval of the benchmark week; needs a key, writes evals/out/<time>.md
pnpm eval --mock # checks the eval runner itself, not model quality
```

Playwright uses `/opt/pw-browsers/chromium` in this container; edit `playwright.config.ts` if your browser lives elsewhere.

See `BUILD_NOTES.md` for decisions, open questions and spec gaps.
