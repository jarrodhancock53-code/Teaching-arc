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

---

# Pass 1 log (ranks 1, 2 and 3)

Approved with four changes, all applied: (1) the phone approval bar is never a one-tap Approve, (2) the acting member's name stays visible in the compact header, (3) two success states are defined for Pass 4 (below), (4) every changed screen has 1280px before and after images in `docs/design-audit/pass1/`. Pass 1 is three commits: shell, tokens and primitives, then Track review.

## What changed

| Commit | Change | Law | Trade-off |
| --- | --- | --- | --- |
| Shell | Phone header is one 56px bar: brand, bell, Menu. A slim second line always shows "Acting as <name>" and the mock-mode flag. The nav, the member switcher and the roles open under Menu. From `md` up the header is the same single row as before. One DOM serves both layouts, so there is still one switcher and one nav. | Occam, Cognitive load, Pareto | The switcher is one tap further away on a phone. The name is always visible, so you never lose track of who is acting. Mock mode shows as "Mock mode" on the strip, with the full wording inside the menu. |
| Tokens and primitives | Teal primary and slate neutrals in `globals.css` (`@theme`). Buttons are primary, secondary and quiet (danger is secondary in red), all at least 44px tall. Badges are quiet filled pills with no border. The old "blue" tone is now a teal "info" tone. `text-meta` replaces 36 uses of `text-[0.95rem]`. Radius is 8px. Login now uses the shared primitives. | Similarity, Von Restorff, Aesthetic-usability | Everything looks different at once. Desktop controls are about 11px taller because the 44px rule applies at every width. |
| Track review | The approval card keeps its place and its rules. On a phone a bar at the bottom shows the draft's status and a "Review and approve" button that scrolls to the approval card and focuses it. It appears only when this member can approve now, and hides while the card is on screen. Automated checks, Second-pass review and History fold away with a one-line summary, and Regenerate with a note is folded. A section opens by default whenever something in it needs a person: any check that is not a pass, any review verdict that is not a pass, an overall result other than ready, or a note being typed. | Serial position, Von Restorff, Progressive disclosure | Passing checks are one tap away. Anything that is not a pass opens by itself, so the safety information is never hidden. |

## A bug found on the way, fixed in commit 2

The global `a { underline }` rule sat outside any CSS layer, so it beat every Tailwind utility. The brand and the nav links carried `no-underline` and were underlined anyway. The base rules now sit in `@layer base`, so `no-underline` works as written.

## Unchanged on purpose

- The approval logic: the needs-changes acknowledgement, the hard-check block on Approve, and every disabled rule. The bar only scrolls. A test checks that clicking it approves nothing.
- The text of the AI-generated draft and review, and every id the e2e tests use. No tests had to change.
- Desktop structure: same header row, same two-column Track review.

## Measured at 390px (before to after)

| Screen | Sideways scroll | Targets under 44px | Header height |
| --- | --- | --- | --- |
| Home | 50 to 0 | 17 to 10 | 324 to 90 |
| Arc | 50 to 0 | 24 to 16 | 324 to 90 |
| Block | 50 to 0 | 20 to 12 | 324 to 90 |
| Brief | 50 to 0 | 14 to 0 | 324 to 90 |
| Week view | 50 to 0 | 14 to 6 | 324 to 90 |
| Track review | 50 to 0 | 11 to 1 | 324 to 90 |
| Glance | 50 to 0 | 8 to 1 | 324 to 90 |
| Module questionnaire | 50 to 0 | 10 to 1 | 324 to 90 |
| Settings | 50 to 0 | 67 to 38 | 324 to 90 |

What is left under 44px is inline text links in list rows (Pass 2 makes whole rows the tap target) and the checkbox squares in Settings and Setup (Pass 3). Every button, select and field now passes.

## Desktop at 1280px

Same structure on all 14 screens. No horizontal overflow and no console errors. Page heights moved by between -13px and +68px (the Brief page is the +68, from 44px controls). Before and after images are in `docs/design-audit/pass1/`. The e2e suite runs at 1280px and passes unchanged.

## Contrast (WCAG)

Every text pair is at least 5.4:1 and every control boundary at least 4.7:1. White on the primary button is 5.47:1, links on the page are 7.25:1, badge text is 8.2 to 8.4:1, secondary text is 9.9:1, and the focus ring is 5.47:1 against white.

## Keyboard and screen reader basics

- Menu and Notifications are real buttons with `aria-expanded`. Menu also has `aria-controls`. A closed menu is `display: none`, so its links are not reachable by Tab.
- The folded sections are native `<details>` and `<summary>`, so they work from the keyboard. Each title stays a heading.
- The approval bar's button moves focus to the approval card, which can take focus but is not in the tab order.
- The focus ring is 3px teal on every control.

## Defined for Pass 4: two success states and nothing else

1. After Lock: "Four drafts are being prepared." Shown on the week view right after a lock, calm and brief, with the plain next step (each owner will be notified when their draft is ready).
2. After the last approval: "All four tracks approved." Shown on the week view and the glance when the fourth track is approved.

No other celebration anywhere.

## Found, out of scope, queued as its own task

Opening Home on a fresh store creates each "Lock deadline" notification twice (4 rows instead of 2). It comes from `checkDeadlines` in `lib/notify/notify.ts`, outside this pass's allowed folders, so I did not touch it.

## Pass 2 log (Home, Arc board, Block, Week view)

- Home: the nearest lock deadline is the one standout row; later deadlines take two lines on a phone; Module progress is the quietest card, at the end.
- Arc board: each block is one card with an "X of Y locked" line and a thin progress bar; the whole row is the tap target; locked weeks are quiet; planned weeks carry no badge.
- Block: layout only. "Draft this block" is primary only when the block has no weeks, otherwise secondary. Each week row is one tap target. The draft flow, progress text and chunking are untouched.
- Week view: the four track cards come first. Brief summary is a folded section below (open while the week is unlocked, closed once locked).
- 390px: undersized tap targets on these four screens went from 10, 16, 12 and 6 to 0 each; no horizontal overflow; no console errors.
- Images: `docs/design-audit/pass2/`, before and after at 390 and 1280.
- Gate: typecheck clean, lint 0 errors (15 existing warnings), 133 unit tests, build compiles, 12 e2e (8 existing plus 4 in `tests/e2e/pass2.spec.ts`).

## Pass 3 log (row cue, Modules, Brief, Settings and Setup)

- Row cue: every `RowLink` without a visible action label now ends in one teal chevron (Home, Arc, and the Block rows that do not carry an "Edit brief" or "Open" label keep that label instead of a chevron).
- Modules: a sticky "N of M required answered" line with a link to the next open question; the adopted state leads with a "Next step" and makes "View adopted documents" the primary action; the output page shows a calm "Adopted" note with the next step.
- Brief: the Lock gate is a five-item "ready to lock" checklist (passage, big idea, movements, gospel moment, application), each with its own reason when open. Same rules as before, since it reads `briefProblems`.
- Settings: sections fold. Tracks and owners and Members stay open; Church profile, AI settings and Google Drive are closed with a one-line summary; Store controls (Reset) is last and closed. Setup keeps its two cards open.
- Checkbox rows are 44px tall. The members table scrolls sideways inside its card on a phone instead of crushing its columns.
- Images: `docs/design-audit/pass3/`. Gate: typecheck clean, lint 0 errors (15 existing warnings), 133 unit tests, build compiles, 17 e2e (12 existing, 5 new in `tests/e2e/pass3.spec.ts`; two existing tests now open a folded section first).

## Pass 4 log (success states, empty and loading states, login, accessibility)

- Success 1, after Lock: the week view says "Four drafts are being prepared" with the existing progress text and one next step (each owner reviews and approves, and is told when it is ready). When drafting ends it reads "Four drafts are ready for review". Shown once, right after the lock (the Brief screen sets a flag in session storage), so a reload shows the plain page.
- Success 2, after the last approval: "All four tracks approved" with one link back to the Arc board. On the week view and the glance, and on the track page where the approval happens. It shows only when every track that should have a draft has an approved current draft.
- Empty states: Arc block with no weeks (Draft this block, planners only), Home with nothing due (Open the Arc board), Track review with no draft (Open the brief to lock this week, or Back to the week).
- Loading: one quiet placeholder (`Loading` in `components/ui`) in place of the blank "Loading…" line on all 12 screens. Still under reduced motion.
- Login uses the shared primitives, an error Notice and a full-width button on a phone.
- Brief checklist groups live in `components/brief-groups.ts`. A unit test checks that every message in `lib/checks/brief.ts` maps to a group, by driving each branch and by scanning the source for new messages. A message with no group lands under "Something else", so Lock can never be blocked with an empty checklist.
- Accessibility: contrast 1666 text elements on 15 screens at 390 and 1280, no pair under 4.5:1 (lowest 5.47:1, white on the primary button). Focus ring on all 185 keyboard tab stops (3px teal; the only exception is the Next.js dev badge). Escape now closes the Menu and the bell panel and returns focus to the button. Keyboard-only Menu and approval flows are covered by e2e.

## Pass 5a log (identity: tokens, all screens)

Direction approved from the style tile (`docs/style-tile/`): warm paper, dark ink, one ink-blue accent, Source Serif 4 for page titles, passage names, big ideas and draft text, Source Sans 3 for controls and labels. Both are self-hosted from `@fontsource-variable` packages; no request goes to Google.

- Tokens: the slate scale is now warm neutrals, brand is the ink blue, green, amber and red are the muted status hues. Existing utility class names are unchanged, so every screen picked the palette up at once. New `paper` and `leaf` colours.
- Fewer boxes: `Card` is a ruled section by default. `object` (a track draft, a track card on the week view) and `panel` (the approval) keep a box. `Disclosure` is a ruled row. The left-stripe notice is gone: blue and green notes are ruled above and below; amber and red notes carry a tint, a 2px rule and a bold title in the status colour. Status badges have a dot and the words; red is bold and ringed.
- Safety salience: a flag that needs a leader decision is a tinted note right under the line it is about, with its full label ("faithfulness: flag") in 18px bold in the status colour and a "!" mark. Failed or flagged checks in the sidebar are ruled, tinted and bold. "Needs changes" and "fail" badges are bold and ringed. An e2e test checks the label is larger and heavier than body text and a different colour.
- Header: the church's name in serif replaces the product name. The notification bell with its unread count stays next to Menu on a phone, and "Acting as <name>" stays on the slim second line.
- Titles and favicon: each route has a static tab title, and each page's heading refines it ("Brief: Acts 2:1-13 · Teaching Arc"). The favicon is the ink-blue square with a paper arc.
- Track review: the view switch is text tabs; the draft is a leaf in serif; approval is the one raised panel; regenerate, checks, review and history are ruled rows.
- Contrast: `docs/design-audit/pass5a-contrast.md` lists every text colour pair measured in the production build (2034 text elements, 27 pairs, none under 4.5:1; lowest 5.45:1).
- Copy: nothing changed. `docs/copy.md` is the export for rewriting.

## Pass 5b, PR 2: year strip on the Arc board

New `components/year-strip.tsx`, placed above the existing block list on `/arc`. Every Sunday of the year, grouped by block; each cell is a link carrying the date, the passage and the state. State is a word, a symbol and a border/fill pattern: Not planned (dashed, empty circle), Brief ready (half circle), Locked (solid square), Drafting (pencil), Approved (check). A key sits above the strip. Phone: one horizontally scrolling row per block, with the next cell peeking so the scroll is visible. Desktop: each block's row wraps. No lib/, permission or rule changes; same data as the list below. Sundays outside the arc stay in their existing card, not in the strip. Four existing e2e selectors that clicked a passage link by name now take `.first()`, because the passage appears in the strip and in the list; ids unchanged.
## Pass 5b, PR 1: printable week at a glance

Print stylesheet (`@media print` at the end of `app/globals.css`) for the Week at a glance screen and the track draft view. Letter, 0.55in margins, serif, ink on white. Hides the header, nav, buttons, tabs, status banners and the sidebar actions; keeps the approval line. Badges get a text symbol per tone (check, cross, ellipsis, info, circle) because their colour dot is a background and does not print. Flags and failed checks stay larger and bold, with a ringed "!" and the full label. A "Print" button on the glance screen calls `window.print()` and nothing else. No lib/, permission or copy changes. Evidence in `docs/design-audit/pass5b-print/` (PDFs and page images).

## Pass 5c: year strip review fixes

`components/year-strip.tsx` now has eight states, each a word, a symbol and a border pattern: No passage yet (dashed, ○), No brief yet (dotted, ◔), Brief ready (◑), Locked (■), Drafting (queued or generating; ✎), In review (all written, waiting for approval; double border, ◉), Needs attention (any draft needs changes or failed; thick red border, "!"), Approved (✓). Needs attention outranks Drafting, which outranks In review. Phone rows have scroll padding so the first cell lines up with the heading after a snap. Cells widened to 9rem so "Needs attention" fits. Contrast of every state pair: lowest 6.77:1; non-text borders 3.4:1 or more. Screenshots in `docs/design-audit/pass5c-strip-fixes/`.

## Pass 5d: year strip moves to its own page

The year strip is now at `/arc/year` ("The year"), linked from the Arc board with "See the whole year" and back with "Back to the Arc board". The Arc board is the column view again, as before Pass 5b. The strip component is unchanged. The six e2e selectors that took `.first()` only because the passage was shown twice on `/arc` are back to their originals. Screenshots in `docs/design-audit/pass5d/`.
