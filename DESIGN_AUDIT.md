# Design audit and plan (design-pass-1)

Audit and plan only. No app code has changed yet. Screenshots are in `docs/design-audit/before/` (390px wide, mock mode, seeded Sample Church). Measurements come from a Playwright script that checks horizontal overflow and the size of every link, button and field.

## 1. Findings that hit every screen

| # | Finding | Evidence | Laws |
| --- | --- | --- | --- |
| G1 | **The phone header eats 38% of the screen.** Brand, five nav links wrapping to two rows, Notifications, "Acting as" wrapping, a Roles row with up to five badges, and the mock-mode badge stack into 324px before any content. | `header` is 324px tall on all 14 screens at 390x844 | Cognitive load, Occam, Pareto |
| G2 | **Every screen scrolls sideways by 50px at 390px.** The "Acting as" select and the Roles row push the page wider than the viewport. | `scrollWidth - clientWidth = 50` on all 14 screens | Prägnanz |
| G3 | **Tap targets are below 44px nearly everywhere.** Nav links 35px, small buttons 33 to 36px, selects 33px, inline links 20 to 26px (list titles, "Edit brief", "Open draft"). | 8 to 67 undersized targets per screen. Settings has 67, Arc 24, Block 20 | Fitts-style reach, Paradox of the active user |
| G4 | **No identity, and no single standout.** Primary buttons, selected nav and selected tabs are all slate-900. Five badge tones, all bordered, sit beside underlined links, so status, action and plain text look alike. | Home, Track review | Von Restorff, Similarity, Aesthetic-usability |
| G5 | **Links are all underlined**, including list titles and row actions. A row with a title link, a badge and a second link has three competing cues. | Arc board, Block, Week view | Prägnanz, Uniform connectedness |
| G6 | **Type and spacing are ad hoc.** `text-[0.95rem]` appears 36 times beside `text-sm`, `text-base`, `text-lg`, `text-xl`, `text-2xl`. Card padding is 3 or 5, gaps are 1, 2, 3, 4 or 5 with no rule. | grep of `app/` and `components/` | Similarity |
| G7 | **Nested grouping cues.** Arc board puts a bordered white card inside a tinted, bordered block region. Track review puts five bordered cards in a sidebar. | Arc board, Track review | "One grouping cue per cluster" |
| G8 | Copy is already plain and warm, with no em dashes in the UI. The few stiff lines are noted per screen. | grep for the em dash character finds none | |

## 2. Screens ranked by usage and importance (Pareto)

1. **Track review**: the main job, and where trust is won or lost.
2. **Home**: the landing page for every role.
3. **Week brief**: where the pastor locks a week.
4. **Arc board and Block**: planning and drafting.
5. **Week view and Glance**: the result of a lock.
6. **Modules** (questionnaire, transcript, output): used once or twice a year, but the first thing a new church sees.
7. **Settings, Setup, Login, Notifications**: rare. Polish last.

## 3. Per screen: job, laws, violations

**Track review** (`app/(app)/weeks/[id]/tracks/[key]/page.tsx`, `components/draft-view.tsx`)
- Job: read a draft, trust it, approve or ask for a change.
- Laws: Serial position, Von Restorff, Progressive disclosure, Cognitive load, Proximity.
- Violations:
  - On a phone the draft runs about 3400px and **Approve sits at the very bottom, under the draft**, so the approver scrolls past all of it before the one action the page exists for.
  - Read, Edit, Compare and Export are four equal-weight buttons.
  - Five sidebar cards (Approval, Regenerate, Automated checks, Second-pass review, History) stack at equal weight, though checks and review mostly say "pass".
  - The review notes are already pinned beside the lines they refer to, so the sidebar review list repeats them.

**Home** (`app/(app)/page.tsx`)
- Job: what needs me now?
- Laws: Cognitive load, Zeigarnik (one open loop), Serial position, Von Restorff.
- Violations:
  - Each deadline row takes three lines on a phone (title link, badge, "Brief missing: 4 items").
  - Six identical deadline rows give no sense of which one matters. The nearest should stand out.
  - "Open flags" and "Module progress" carry the same weight as "My approvals".
  - The roles row and mock badge sit above the page title on every visit.

**Week brief** (`weeks/[id]/brief/page.tsx`)
- Job: finish the brief and lock the week.
- Laws: Goal-gradient, Serial position, Default effect, Recognition over recall.
- Violations:
  - A long single form (about 3100px on a phone).
  - "Use" and "Remove" buttons are 34 to 36px.
  - What is missing for lock is a text list, not a clear checklist near the Lock button.

**Arc board** (`arc/page.tsx`)
- Job: see the year and open a block or a week.
- Laws: Common region, Proximity, Progressive disclosure, Goal-gradient.
- Violations:
  - A four-column board that becomes **a 2700px stack on a phone**, with a bordered white card for each week inside a tinted region.
  - Weeks are the same weight whether locked or untouched.
  - There is no per-block progress, though the data to show "3 of 12 locked" already exists.

**Block** (`arc/blocks/[id]/page.tsx`, layout and styling only)
- Job: draft the block, accept weeks, then check coverage.
- Laws: Von Restorff, Progressive disclosure, Proximity.
- Violations:
  - "Draft this block" is the primary button even when the block already has weeks, where it is a rarely wanted action.
  - A row's only tappable parts are a 20px "Edit brief" link and a 43px "Open" link.
  - Proposal cards and week rows differ in style.

**Week view and Glance** (`weeks/[id]/page.tsx`, `glance/page.tsx`)
- Job: see the four tracks and whether they agree.
- Laws: Serial position, Progressive disclosure, Proximity.
- Violations:
  - The Brief summary card (about 850px on a phone) comes before the four tracks, which are the point of the page.
  - Four track cards repeat "Only X can regenerate" lines.

**Modules** (`modules/[module]/...`)
- Job: answer 21 (Responsible AI) or 30 (Planning) questions without losing heart, then read the policy.
- Laws: Goal-gradient, Zeigarnik, Cognitive load, Recognition over recall, Peak-end.
- Violations:
  - One long page with no sense of how far along you are.
  - "Required and still open" appears only at the bottom.
  - The adopted state shows three actions at equal weight.
  - The output page ends flat, with no sense of completion (peak-end).

**Settings and Setup** (rare, admin only)
- Laws: Progressive disclosure, Occam. Violations: 7000px on a phone, 44 to 67 undersized targets, and "Store controls (prototype only)", which includes Reset, sits at the same level as Church profile.

**Login** (`app/login/page.tsx`): raw HTML controls that bypass the shared primitives. Fine in structure, so it only needs the tokens.

**Shell and Notifications** (`components/shell.tsx`): see G1 to G3. The notifications panel is 384px wide and `max-w-[90vw]`, which is acceptable once the header is compact.

## 4. Design system gaps

- **Color:** no primary. Blue is used for four unrelated things (focus ring, info notices, "lock authority" badge, unread notifications).
- **Buttons:** four variants (`primary`, `secondary`, `danger`, `ghost`), all with `py-2`, `py-1` for small. None reaches 44px, and `ghost` is unused.
- **Type:** 17px root is good for readability and stays. The scale is not defined.
- **Spacing and radius:** `rounded-md` for controls, `rounded-lg` for cards, `rounded-full` for badges. Fine, but unwritten.
- **Icons:** none, and no icon dependency. I will add two inline SVGs (menu, bell) and nothing else.
- **Copy:** consistent. Two lines read as stiff: "You can't open this screen as the selected member." and "Mock mode: drafts are fixtures, not model output". Both stay, only slightly reworded where noted.

## 5. Minimal design system (Pass 1)

Tokens go in `app/globals.css` under `@theme`, so Tailwind classes derive from them.

- **Primary:** deep teal. `brand-700 #0f766e` for fills and focus, `brand-800 #115e59` for hover and pressed, `brand-50 #f0fdfa` and `brand-100 #ccfbf1` for tints. White text on `brand-700` is 5.5:1.
- **Neutrals:** slate. Page `slate-50`, cards white, borders `slate-300`, text `slate-900`, secondary text `slate-700` (about 8:1 on white).
- **Status colors** keep their meaning and move to quiet filled badges with no border: green (approved, locked), amber (in review, due soon), red (needs changes, failed), gray (planned, stale). The old "blue" tone becomes a teal "info" tone, so blue stops meaning four things.
- **Type:** root 17px. Page title 1.5rem/600, section title 1.125rem/600, body 1rem, meta 0.9375rem (one `text-meta` utility replaces the 36 `text-[0.95rem]`).
- **Spacing:** 4px base. Page padding 16px on a phone and 24px from `md`. Card padding 16px, 20px from `md`. Vertical rhythm between blocks 16px (`space-y-4`), inside a block 8 to 12px.
- **Radius:** 8px for cards and controls, full for badges.
- **Elevation:** none by default (1px border). Shadow only on floating things (notifications panel, sticky approval bar).
- **Buttons:** three families. **Primary** (teal fill), **Secondary** (white, slate border), **Quiet** (text only, teal). Danger stays as the existing prop but renders as Secondary with red text and border. Every button has a 44px minimum height. `small` still means a smaller text size, not a smaller target.
- **Links:** underline only inside running text. Nav items, list titles and row actions are not underlined, and row actions become Quiet buttons.

## 6. Ranked plan (highest impact for lowest effort first)

| Rank | Change | Law served | Trade-off | Where complexity moves (Tesler) |
| --- | --- | --- | --- | --- |
| 1 | **Compact shell.** On a phone: one 56px bar with brand, bell and a Menu button. Menu opens a panel with the nav links, "Acting as" and the roles. Desktop keeps today's inline layout. Mock mode becomes a slim one-line strip. Fixes G1 and G2. | Occam, Cognitive load, Pareto | The role switcher is one tap further on a phone (it is a prototype tool). | Roles and the switcher move into the menu panel. |
| 2 | **Tokens and primitives** (colors, type, spacing, 44px targets, quiet badges, link rules). Fixes G3 to G6 everywhere at once. | Similarity, Von Restorff, Aesthetic-usability | Looks different everywhere in one go. Contrast is checked for every pair. | Styling lives in `globals.css` and `components/ui`. |
| 3 | **Track review: approval within reach.** On a phone the approval card becomes a bar fixed at the bottom of the screen, using the same button and the same disabled rules. Automated checks, Second-pass review and History become collapsible sections (open if anything is not "pass", closed if all pass). "Regenerate with a note" becomes collapsible. | Serial position, Von Restorff, Progressive disclosure | Passing checks are one tap away instead of always visible, but any flag opens its section automatically, so safety information is never hidden. | Check and review detail moves into collapsed sections with a one-line summary. |
| 4 | **Home.** Make the nearest deadline the standout, compress deadline rows to two lines, and drop "Module progress" to the end. | Von Restorff, Cognitive load, Zeigarnik | Later deadlines get less emphasis. | None. |
| 5 | **Arc board on a phone.** One grouping cue (drop the white card-in-tinted-card nesting), whole row is the tap target, locked weeks quiet, plus an "X of Y locked" line per block. | Common region, Proximity, Goal-gradient | Weeks carry less chrome. | The count is derived from data already on the page. |
| 6 | **Block.** Make "Draft this block" primary only when the block has no weeks (Secondary otherwise), and make each row one tap target. Layout and styling only: the draft flow and its text are untouched. | Von Restorff, Progressive disclosure | One extra look to find the button when weeks exist. | None. |
| 7 | **Week view.** Show the four track cards first and fold the Brief summary into a collapsible section. | Serial position, Progressive disclosure | The summary is one tap away. | Brief summary moves below the tracks. |
| 8 | **Modules.** A sticky "N of M required answered" line (Goal-gradient), a clear next step on the adopted state, and a calm completion state on the output page (Peak-end). | Goal-gradient, Zeigarnik, Peak-end | The sticky line uses 40px of screen. | The "still open" list moves to the top as the sticky line. |
| 9 | **Brief.** A "ready to lock" checklist next to the Lock button. | Goal-gradient, Recognition | None. | |
| 10 | **Settings and Setup.** Sections become collapsible, the track and owner section stays open, and Reset moves to the last section, closed. | Progressive disclosure, Occam | Admins click once more to reach rare settings. | |
| 11 | **Login, empty and loading states, success moments.** | Peak-end, Aesthetic-usability | | |

## 7. Recommendation: where to start

**Start with ranks 1 and 2 (the compact shell and the tokens).** They fix the three problems that every screen shares (header height, sideways scroll, small targets) in the fewest files, and every later change builds on them. Then do rank 3, because Track review is the screen that most decides whether people trust the tool.

## 8. What I will not change

- Element ids used by the e2e tests (`#sc-*`, `#o-*`, `#q-*`, `#inv-*`, and so on), unless a change forces it. In that case I update the tests in the same pass and say so.
- Roles, permissions, lock and approve rules, stale handling, AI output text, `lib/*`, `/prompts`, `/modules`, `/templates`, `/evals`.
- The "Acting as" switcher and the mock-mode notice. They are needed for the prototype and for honesty, only smaller on phones.
- No dark mode, no icon library, no new screens, no new data.
