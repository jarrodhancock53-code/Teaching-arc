# Accounts to set up

## Phase 1: UI prototype (M0)

| Service | What to create | Env vars | Required? |
| --- | --- | --- | --- |
| GitHub | A private repo, e.g. `teaching-arc` under `jarrodhancock53-code`. Copy this bundle into it. | none | Yes |
| Anthropic | An API key with a monthly spending limit set in the console. | `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | No; mock mode works without it |
| Vercel | Free account. Import the GitHub repo when you want a shared link. Add the env vars below in the project settings. | `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `MOCK_AI`, `SITE_PASSWORD`, `AI_HOURLY_LIMIT` | Only for the shared link |

Run locally with `pnpm dev` and a `.env.local` file (never commit it). Pick a `SITE_PASSWORD` you're happy to share with the people testing it.

### Phase 1 kickoff prompt for Claude Code

> Read BUILD_SPEC.md in full. Build Phase 1 only: Milestone M0 in section 0.6, the UI prototype with BrowserStore, the role switcher and the inline pipeline. Follow the rules in section 0. Use mock mode when no API key is present. Do not edit files in /prompts, /modules, /templates or /evals. Keep BUILD_NOTES.md current. Stop when the M0 done list is satisfied; do not start M1.

## Phase 2: full v1 (M1 to M9)

Create these when you're ready to move off the prototype.

| Service | What to create | Env vars |
| --- | --- | --- |
| Supabase | A new project. Copy the URL, anon key and service role key. Install the Supabase CLI locally for migrations. | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| Clerk | A new application with email sign-in, and a webhook to `/api/webhooks/clerk`. | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET` |
| Google Cloud | A project with the Drive and Docs APIs enabled, an OAuth consent screen, and an OAuth web client with redirect `http://localhost:3000/api/google/callback` (add the Vercel URL later). | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` |
| Resend | An account and API key; verify a sending domain or use the test sender. | `RESEND_API_KEY`, `EMAIL_FROM` |
| Vercel | Add the phase 2 env vars, plus crons for `/api/jobs/run` every minute and `/api/cron/deadlines` daily. | `CRON_SECRET` |

Also generate two random secrets (32+ characters) for `TOKEN_ENCRYPTION_KEY` and `CRON_SECRET`.

### Phase 2 kickoff prompt for Claude Code

> Read BUILD_SPEC.md in full, then BUILD_NOTES.md from phase 1. Build M1 to M9, starting by implementing SupabaseStore against the existing DataStore interface. Follow the rules in section 0. Do not edit files in /prompts, /modules, /templates or /evals. Stop when section 14 is satisfied.
