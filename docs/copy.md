# Teaching Arc: every user-facing string, by screen

Generated from the source on this branch so the copy can be rewritten in one place. Nothing here has been changed. Each line is `L<line>` in the file named under the screen. `{…}` marks a value the app fills in (a name, a date, a count). Strings are listed once per file, in file order.

What is not in this list, on purpose: AI-written draft text and review notes (`lib/ai`, `/prompts`, `/templates`), which this project treats as AI output text. The module questions are listed in the last section, read from `/modules/*.json`, which is read-only.

Limits of an automatic export: it finds string literals and JSX text. It can include a few internal strings that happen to read like copy, and it cannot see text assembled from several pieces except where shown with `{…}`.

## Shell (header, navigation, notifications)

**`components/shell.tsx`**

- L25: Home
- L26: Arc
- L27: Modules
- L28: Settings
- L29: Setup
- L48: Teaching Arc
- L54: Notifications
- L67: Mark all read
- L69: Nothing yet.
- L88: Menu
- L93: Main
- L106: Acting as
- L121: Mock mode
- L128: Roles:
- L130: lock authority
- L132: Mock mode: drafts are fixtures, not model output

## Login

**`app/api/login/route.ts`**

- L8: That password is not right.

**`app/login/page.tsx`**

- L12: Could not sign in.
- L17: Teaching Arc
- L18: This is a prototype. Enter the site password to continue.
- L21: Site password
- L25: Continue

## Home

**`app/(app)/page.tsx`**

- L38: Review fail: {…}
- L41: Alignment {…}: {…}
- L45: Planning the Teaching Year
- L45: Responsible AI in the Church
- L46: {…} days overdue
- L46: due today
- L46: due in {…} days
- L47: Brief missing:
- L53: {…}. Signed in as {…}.
- L53: Home
- L55: My approvals
- L56: Nothing waiting for you.
- L77: Upcoming lock deadlines
- L77: weeks ahead
- L78: Nothing is due to lock in the next eight weeks.
- L78: Open the Arc board
- L100: Open flags
- L101: No open flags.
- L117: Module progress
- L121: not started

## Arc board

**`app/(app)/arc/page.tsx`**

- L19: No arc yet. An admin can create one by adopting the Planning module.
- L25: {…}, {…} to {…}. {…}
- L25: Arc board
- L26: You can look at the arc but not change it. Planners and admins edit it.
- L57: Brief ready
- L66: (outside the arc)
- L73: No weeks yet (
- L73: Sundays in this block).
- L73: Draft this block
- L80: Sundays outside the arc
- L81: None.

## Block

**`app/(app)/arc/blocks/[id]/page.tsx`**

- L23: Block not found.
- L30: Done.
- L30: That did not work.
- L37: Drafting stopped. {…} The parts that finished are kept below as proposals. Use Retry to carry on from the part that failed.
- L39: Drafted {…} proposed weeks.
- L48: {…}. {…} to {…}{…}
- L51: Drafting…
- L51: Draft this block
- L52: Finish the draft first
- L52: Coverage updated.
- L52: Checking…
- L52: Check coverage
- L64: Drafting weeks {…} of {…}…
- L65: Starting…
- L66: A full quarter can take a few minutes. Keep this page open.
- L70: Drafting is done in parts of 4 to 6 weeks, so a full quarter can take a few minutes.
- L77: This draft is not finished.
- L77: weeks are drafted. Coverage can be checked once the draft is finished.
- L78: Retry the failed part
- L83: Block drafting and coverage are for planners and admins. You can read everything here.
- L86: Proposed weeks
- L86: Accepted {…} weeks, skipped {…}.
- L86: Accept all
- L87: These are proposals. Nothing changes until you accept a week. Weeks that already have a big idea are never overwritten.
- L88: All proposals have been accepted.
- L96: Accepted {…}.
- L96: Accept week
- L100: Gospel thread:
- L101: Pacing:
- L102: Flag:
- L109: Skipped passages
- L117: Weeks in this block
- L118: No weeks yet. A planner can draft this block.
- L127: Edit brief
- L127: Open
- L131: Big idea:
- L132: Candidates:
- L141: Coverage
- L142: No coverage report yet.
- L142: Use Check coverage.
- L155: Weeks:

## Week brief

**`app/(app)/weeks/[id]/brief/page.tsx`**

- L69: Unlocked. Existing drafts are out of date and approvals are cleared. Nothing regenerates until you lock again.
- L74: {…}. Lock deadline {…}.
- L74: Open week view
- L75: Brief:
- L77: You can read this brief but not edit it. Planners and admins edit briefs.
- L78: This week is locked.
- L78: The brief is read-only until someone with permission unlocks it.
- L83: Passage
- L84: Key text
- L87: Working title
- L91: Big idea
- L94: Candidates from the arc draft (pick one, then edit):
- L97: Use
- L102: {…} of 25 words
- L105: Movements
- L105: Add movement
- L106: 2 to 4 movements. Each has a claim and a reference inside the passage.
- L110: Movement
- L114: Reference
- L117: Remove
- L123: Gospel and application
- L124: Gospel moment
- L126: Application
- L129: Optional
- L130: Hard question
- L132: separate with commas
- L132: Themes
- L134: Preacher notes
- L140: Lock gate
- L142: Locked at version
- L146: Meets the brief standard
- L148: still need attention
- L150: Ready to lock checklist
- L156: needs attention
- L166: Locking…
- L166: Lock this week
- L169: Only planners and admins can lock a week.
- L170: Locking drafts all four tracks from this brief. A person approves every draft.
- L173: Unlock
- L176: Unlocking marks every draft out of date and clears approvals. Owners are told why.
- L177: Reason (required)
- L179: Unlock this week
- L182: Only an admin, or a planner with lock authority, can unlock a week.

**`components/brief-groups.ts`**

- L7: Passage
- L8: Big idea
- L9: Movements
- L10: Gospel moment
- L11: Application
- L17: Something else

## Week view

**`app/(app)/weeks/[id]/page.tsx`**

- L27: Week not found.
- L41: Brief summary
- L42: Big idea: {…}
- L42: Big idea not set
- L46: Big idea
- L46: Not set
- L47: Movements
- L49: Gospel moment
- L50: Application
- L51: Hard question
- L53: Locked at version
- L58: planners, admins and track owners
- L59: Week at a glance
- L59: Brief
- L66: This week is not locked yet, so there are no drafts.
- L66: Open the brief
- L74: {…} drafts are being prepared
- L74: {…} drafts are ready for review
- L75: Drafting:
- L75: tracks done. Drafts, reviews and the alignment check run in this browser tab. Keep it open.
- L76: Next: each owner reviews and approves their own draft. They are told when it is ready.
- L80: Drafting: {…} of {…} tracks done
- L80: Drafts, reviews and the alignment check run in this browser tab. Keep it open.
- L88: No draft
- L89: Owner:
- L89: Backup: {…}
- L91: Review:
- L94: Open draft
- L96: Retry
- L98: Only
- L98: can regenerate.
- L104: Alignment across tracks
- L105: Runs when every track has been reviewed.
- L105: No alignment result yet.
- L111: Fix:

**`components/success.tsx`**

- L5: Zero
- L5: One
- L5: Two
- L5: Three
- L5: Four
- L5: Five
- L5: Six
- L14: Back to the Arc board
- L16: All approved
- L17: All
- L17: tracks approved
- L18: Every draft for this week has a person&apos;s approval.

## Week at a glance

**`app/(app)/weeks/[id]/glance/page.tsx`**

- L19: Week not found.
- L27: {…}. Read-only summary for staff and the worship lead.
- L27: Week at a glance:
- L28: This week is not locked, so there are no drafts to summarise yet. The brief so far:
- L28: no big idea yet
- L29: The alignment check has not finished yet. Check back after the drafts are reviewed.
- L33: Brief
- L34: Passage:
- L35: Big idea:
- L36: Gospel moment:
- L38: Tracks
- L47: No takeaway yet.
- L50: No draft
- L56: Family take-home question
- L56: No kids track.
- L58: Sunday service notes
- L60: Reading:
- L61: Theme:
- L62: Response:
- L66: Open flags
- L67: None.
- L69: Updated
- L69: Back to the arc

## Track review

**`app/(app)/weeks/[id]/tracks/[key]/page.tsx`**

- L56: Week or track not found.
- L79: That did not work.
- L101: Owner:
- L101: Backup:
- L101: Week view
- L107: You can read this draft. Only
- L107: and the backup {…}
- L107: can act on it.
- L108: See the week
- L111: There is no draft for this track yet. Drafts appear after the week is locked.
- L112: Open the brief to lock this week
- L112: Back to the week
- L115: This draft is out of date.
- L115: The week was unlocked. Nothing regenerates until it is locked again.
- L116: Generation failed
- L117: Generating…
- L117: This draft is being written and reviewed. It will appear here when it is done.
- L118: Generation was interrupted
- L118: The page was closed or reloaded before this finished.
- L120: Retrying.
- L120: Retry
- L126: Read
- L127: Edit
- L128: Compare with last approved
- L129: Export
- L139: Saved. Your edit keeps the generated version in the history.
- L139: Save changes
- L140: Cancel
- L145: There is no approved version to compare with yet.
- L147: Comparing with the version
- L147: approved on
- L147: (week version
- L153: No differences.
- L159: Preview of the Google Doc
- L159: Google export arrives in phase 2; for now you can download this as markdown.
- L161: Download markdown
- L162: Exported
- L169: Approval
- L170: Approved by
- L170: Not approved yet.
- L174: I have read the review findings and still want to approve.
- L176: Approved.
- L176: Approve this draft
- L177: Fix the failed automated checks first.
- L180: Only the owner or backup can approve.
- L184: Regenerate with a note
- L184: Ask for a different draft
- L185: Tell the drafter what to change
- L187: Regenerating. Your previous version stays in the history.
- L187: Regenerate
- L188: Regenerating clears any approval.
- L191: Automated checks
- L191: All {…} passed
- L191: {…} to look at
- L197: Second-pass review
- L198: No review
- L198: {…}. All {…} passed
- L198: {…}. {…} to look at
- L201: No review.
- L203: Overall:
- L208: History
- L209: by {…}
- L221: Review and approve

**`components/draft-view.tsx`**

- L31: Automated check failed
- L31: Automated check flag
- L40: Review: {…} ({…})
- L42: Fix:

**`components/json-editor.tsx`**

- L42: Remove {…} {…}
- L42: Remove
- L49: Add to

## Modules: questionnaire

**`app/(app)/modules/[module]/page.tsx`**

- L35: Unknown module.
- L53: T4
- L68: the church admin
- L69: Sets the arc, the tracks, who owns them and the rhythm. Paid module in v1; free in this prototype.
- L69: Free. Sets what AI may and may not do at your church.
- L71: This module is adopted
- L71: Start this module
- L72: Adopted
- L72: Your settings are in use. You can read the documents, or start a new run; a new run replaces the adopted settings only when you adopt it.
- L75: Next step
- L77: Plan the teaching year.
- L77: Open Planning the Teaching Year
- L79: Your plan is in place.
- L79: Open the Arc board
- L84: View adopted documents
- L85: Answer the questions
- L86: Use a meeting transcript
- L90: Answers confirmed.
- L91: Next:
- L91: generate and review the documents
- L95: These answers came from a transcript review that is not confirmed yet.
- L95: Continue the review
- L98: required answered
- L102: All answered. Go to Submit
- L105: Progress
- L123: Starts from your adopted Responsible AI answers. The Sunday track follows the answer to B3 and cannot be changed here.
- L123: Responsible AI is not adopted yet, so nothing is prefilled.
- L125: Answered
- L131: Submit
- L133: Required and still open:
- L134: All required questions are answered.
- L135: Submit answers

**`components/module-header.tsx`**

- L7: Planning the Teaching Year
- L7: Responsible AI in the Church
- L12: Questions
- L13: From a transcript
- L14: Documents
- L23: not started
- L24: Module steps

**`components/question-input.tsx`**

- L25: Choose a person
- L27: Invite someone new…
- L31: Name
- L32: Email
- L35: Enter a name and a valid email.
- L39: Add
- L53: Choose
- L67: Invite
- L103: Start
- L103: {…} start
- L104: End
- L104: {…} end
- L116: Remove
- L119: Add a row
- L152: Optional upload (only the file name is kept in this prototype):
- L153: {…} upload
- L155: Attached:
- L164: Choose ministries in the earlier question first.
- L170: Default for the church
- L171: Default
- L191: Curriculum name

## Modules: transcript

**`app/(app)/modules/[module]/transcript/page.tsx`**

- L81: Unknown module.
- L86: That file is over 2 MB. Trim it or paste the part you need.
- L95: Could not read that file: {…}
- L102: The transcript is over 2 MB.
- L103: Reading the transcript…
- L106: Reading the transcript: part {…} of {…}…
- L145: the church admin
- L146: Upload or paste a leadership meeting transcript. The app proposes answers; you confirm every one.
- L148: This can take a minute.
- L151: Add the transcript
- L152: Accepts .txt, .vtt, .docx or pasted text, up to 2 MB. The text stays in this browser tab and is discarded when you confirm. Say “Decision D2: …”, “Open D2: …” or “Dissent on D2: …” aloud in the meeting for the strongest results.
- L154: Choose a file
- L155: Transcript file
- L158: Or paste the transcript
- L160: Find the answers
- L161: Passages about a named person&apos;s health, family, conduct, finances or work are excluded and are not quoted.
- L167: Review proposed answers
- L168: with dissent,
- L168: not discussed. Nothing is saved as an answer until you accept or edit it. Leave a question open to answer it later.
- L170: {…} segment{…} left out
- L187: Proposed:
- L187: {…} (needs editing to fit this question)
- L187: No answer proposed.
- L189: Dissent:
- L191: Decision for {…}
- L193: Accept
- L193: Edit
- L193: Leave open
- L196: A1
- L197: Answered
- L201: Confirm
- L202: Confirming saves your accepted and edited answers and discards the transcript text. Open questions stay open.
- L203: Confirm these answers
- L207: Answers confirmed.
- L207: Continue to the documents

## Modules: documents

**`app/(app)/modules/[module]/output/page.tsx`**

- L27: Unknown module.
- L31: Writing the documents…
- L36: Documents written. Read them, edit them, then adopt.
- L46: Adopted. AI settings, the Sunday track and the policy documents are updated.
- L46: Adopted. Profile, tracks, arc and blocks are updated.
- L46: Note:
- L59: the church admin
- L60: The documents the generator wrote from your confirmed answers.
- L62: This can take a minute.
- L63: No run yet.
- L63: Start the module
- L64: Answers are not confirmed yet.
- L64: Finish the questions
- L64: review the transcript
- L65: Ready to write
- L65: Your answers are confirmed. The generator uses only these answers; anything left open becomes a missing section, not a guess.
- L65: Write the documents
- L69: Adopted
- L71: These settings are in use. The documents below are your record of what was agreed.
- L73: Next:
- L73: plan the teaching year
- L73: open the Arc board
- L78: Some sections were left out because their answers are open.
- L83: Preview
- L83: Edit
- L83: Download markdown
- L87: Edit {…}
- L89: Export to Google Docs arrives in phase 2; this preview and the markdown download stand in for it.
- L93: Adopt
- L94: Adopting applies these answers to the church&apos;s settings
- L94: tracks, arc and blocks
- L94: and the Sunday track
- L94: Only an admin can do this, and it is recorded.
- L95: Adopt these settings

## Settings

**`app/(app)/settings/page.tsx`**

- L24: Unassigned
- L36: Exported. The file holds the whole store.
- L41: Imported. The store now matches that file.
- L48: the church admin
- L49: Profile, tracks, AI settings, members and store controls.
- L49: Settings
- L52: Church profile
- L52: Not set
- L54: Tradition
- L55: Translation
- L56: Voice
- L57: Where the profile is silent, drafts flag the topic instead of picking a side.
- L57: Sensitive topics
- L58: Gospel response
- L59: Small group cadence
- L60: Weeks before Sunday a brief must lock
- L64: Tracks and owners
- L64: {…} of {…} tracks on
- L70: coming soon
- L71: Enabled
- L74: Owner
- L75: Backup
- L76: Ages
- L77: Follows Sunday
- L78: Same text
- L78: Same theme
- L78: Same block
- L80: AI may draft
- L81: Full
- L81: Outline
- L81: Prompts only
- L81: Nothing
- L82: Weeks of notice needed
- L89: AI settings
- L89: Sermon preparation: not at all
- L89: Sermon preparation: research only
- L89: Sermon preparation: research and outline
- L92: Sunday track only
- L92: Sermon preparation
- L100: Not at all (Sunday track off)
- L101: Research only
- L102: Research and outline
- L106: Doctrine reviewer
- L113: When the church says AI helped
- L115: Never
- L115: When content is mostly AI-generated
- L115: Always
- L118: Always done by people:
- L118: not set
- L118: These change through the Responsible AI module.
- L122: Google Drive connection
- L122: Not available yet
- L123: Not available in the prototype. In phase 2 an admin connects Google here (drive.file scope). For now, approved drafts export as a rendered preview and a markdown download.
- L124: Connect Google Drive
- L129: Store controls (prototype only)
- L129: Export, import and reset. Reset replaces everything in this browser.
- L130: All data lives in this browser. Export and import move it between your laptop and the hosted link.
- L132: Reset to the sample church? This replaces everything in this browser.
- L132: Reset to the sample church.
- L132: Reset sample church
- L133: Export data
- L134: Import data
- L135: Import file

## Setup

**`app/(app)/setup/page.tsx`**

- L17: the church admin (the first user)
- L18: Name the church, invite people and give them roles.
- L18: Church setup
- L19: Church name
- L20: Name
- L26: Save name
- L27: Saved.

**`components/members-editor.tsx`**

- L11: Members and roles
- L27: The church needs at least one admin.
- L39: Enter a name and a valid email.
- L40: That email is already a member.
- L51: In this prototype an invite adds the person to the member switcher; no email is sent. Members are never deleted here.
- L55: Name
- L55: Email
- L55: Roles
- L55: Lock authority
- L68: {…} lock authority
- L75: Invite someone
- L82: Invite as {…}
- L85: Send invite

## Shared components (statuses, notices, loading, guard)

**`components/guard.tsx`**

- L9: You can't open this screen as the selected member.
- L10: This screen is for
- L10: Use the member switcher in the header to act as someone else.

**`components/status.tsx`**

- L9: Queued
- L9: Generating
- L9: In review
- L9: Needs changes
- L9: Approved
- L9: Out of date
- L9: Failed
- L14: Planned
- L14: Brief ready
- L14: Locked
- L17: T12:00:00

**`components/ui/index.tsx`**

- L11: border border-slate-400 bg-white text-slate-900 hover:bg-slate-100 disabled:border-slate-300 disabled:text-slate-500
- L13: border border-red-700 bg-white text-red-800 hover:bg-red-50 disabled:border-slate-300 disabled:text-slate-500
- L54: min-h-11 w-full rounded-md border border-slate-500 bg-white px-3 py-2 disabled:bg-slate-100 disabled:text-slate-600
- L136: Loading…

## Page titles and metadata

**`app/(app)/layout.tsx`**



**`app/layout.tsx`**

- L4: Teaching Arc
- L4: Plan a church's year of teaching as one connected plan.

## Messages built in lib/ and shown on screens

Errors, notifications, brief-standard messages and exported document wording. They live in `lib/`, which this pass does not edit.

**`lib/pipeline/pipeline.ts`**

- L95: You do not have permission to lock a week.
- L97: Week not found.
- L98: This week is already locked.
- L100: The brief does not meet the standard yet.
- L103: The brief is not ready.
- L189: {…} draft for {…} failed: {…}
- L239: The second-pass review could not run. Review this draft carefully, or regenerate.
- L241: {…} draft for {…} is ready for your review.
- L287: You do not have permission to unlock a week.
- L288: Give a reason for unlocking.
- L290: This week is not locked.
- L307: {…} was unlocked. Reason: {…}
- L317: Draft not found.
- L319: Only the track owner can regenerate this draft.
- L320: This draft is out of date. The week was unlocked or relocked.
- L321: This draft is already generating.
- L325: Replaced by regeneration
- L337: You do not have permission to retry this draft.
- L339: This draft is not failed or interrupted.
- L347: Only the track owner can edit this draft.
- L348: This draft cannot be edited right now.
- L366: Only the track owner or backup can approve this draft.
- L367: This draft is out of date.
- L368: Only a draft in review can be approved.
- L369: Fix the failed automated checks before approving.
- L370: There is nothing to approve.

**`lib/pipeline/arc.ts`**

- L54: This is one part of a longer block that is drafted in order, one part at a time.
- L55: Fill the offered Sundays in canonical order, continuing directly after previous_last_passage (null means start at the beginning of the block's passage range).
- L56: End at a natural literary break: use at least 4 of the offered Sundays (all of them if fewer remain) and at most all of them, and leave the rest empty for the next part.
- L57: Do not repeat any passage in must_skip or earlier_weeks, and do not reuse their working titles or big idea candidates.
- L58: Do not list passages that belong to later parts in skipped_passages. Keep the block theme and the arc goal in view.
- L72: You do not have permission to run the arc draft.
- L75: Block not found.
- L84: There is no unfinished draft to continue.
- L99: {…} of {…} weeks drafted in {…} part{…}. {…}
- L136: Weeks {…} to {…}: {…}
- L139: The passage range ended with {…} Sunday{…} still open.
- L152: Weeks {…} to {…}: the draft came back with no new weeks.
- L162: There are no open Sundays in this block to draft.
- L170: You do not have permission to edit the arc.
- L198: You do not have permission to run coverage.

**`lib/pipeline/transitions.ts`**

- L16: Week is not ready to lock
- L21: Week is not locked
- L22: A reason is required to unlock
- L54: Planned
- L55: Brief ready
- L57: Locked
- L60: Exported
- L60: Approved
- L62: In review

**`lib/notify/notify.ts`**

- L62: was due
- L62: is due
- L63: Lock deadline for {…} {…} {…}.{…}

**`lib/checks/brief.ts`**

- L20: Passage must be a valid reference, such as Acts 1:1-11.
- L21: Big idea is empty.
- L22: Big idea is {…} words; the limit is 25.
- L24: Add 2 to 4 movements.
- L26: Movement {…} needs a claim.
- L28: Movement {…} needs a valid reference.
- L29: Movement {…} reference {…} is outside {…}.
- L31: Gospel moment is empty.
- L32: Application is empty.

**`lib/checks/checks.ts`**

- (no text)

**`lib/modules/run.ts`**

- L34: Only an admin can run modules.
- L52: Only an admin can confirm answers.
- L63: Only an admin can generate module documents.
- L65: Run not found.
- L73: the leadership team
- L89: weekly, after Sunday
- L89: weekly, before Sunday
- L89: every other week
- L89: varies by group
- L97: Only an admin can adopt module outputs.
- L100: Generate the documents before adopting.
- L108: B3
- L109: A1
- L115: B1
- L116: B2
- L117: T1
- L118: X1
- L119: X2
- L144: T2
- L154: T5
- L155: T3
- L156: T6
- L158: A5
- L161: R1
- L162: R3
- L163: R4
- L164: O5
- L165: S1
- L165: S2
- L165: S3
- L166: A6
- L168: O4
- L172: A2
- L172: A4
- L172: T4
- L172: O1
- L172: O2
- L172: R2
- L172: A3
- L211: D6
- L225: D1
- L228: D2
- L231: D3
- L232: D5
- L233: D4
- L241: The arc already has weeks, so its subject, dates and blocks were left as they are. Only the goal and the Sundays outside the arc were updated. Replacing an arc is not available in this prototype.
- L253: Q{…}
- L256: Block 1

**`lib/modules/engine.ts`**

- L50: Sunday
- L51: Preschool
- L52: Kids
- L53: Middle school
- L54: High school
- L55: Students
- L56: Young adults
- L57: Small groups
- L58: Men's and women's
- L59: Worship
- L65: A1
- L175: B1
- L181: B3

**`lib/modules/transcript.ts`**

- (no text)

**`lib/export/render.ts`**

- L65: Flags for the leader

**`lib/auth/can.ts`**

- (no text)

**`lib/data/store.ts`**

- L34: No church in the store

**`lib/data/browser-store.ts`**

- L32: This file is not a Teaching Arc export.
- L37: Table {…} is not a list.
- L40: The export has no church.
- L77: Store is not initialised
- L113: {…}/{…} not found
- L154: That file is not valid JSON.

**`lib/gate.ts`**

- (no text)

## Module questions (read from /modules/*.json, not edited)

### Planning the Teaching Year (`modules/planning.json`)

**Part: Direction**. These answers set the arc's shape and who controls it.

- D1: When does the teaching year start and end?
- D2: What book, theme or story carries the year?
- D3: How is the year divided?
  - option: One long series
  - option: Quarterly blocks
  - option: Seasonal series
  - option: A mix
- D4 (optional): Which Sundays break the arc? Think Christmas, Easter, Pentecost, missions, baptisms, guest speakers.
- D5: By the end of the year, what should be different in your people because of this teaching?
- D6: Who sets the arc, and who can change a week after it is locked?

**Part: Alignment**. These answers decide which tracks exist and how tightly each one follows Sunday.

- A1: Which ministries will follow the arc?
  - v1_note: v1 generates for sunday, kids, students and groups only. Other selections are stored and shown as 'coming soon'. middle_school and high_school map to the students generator with their own age_range.
  - option: Sunday service
  - option: Preschool
  - option: Kids
  - option: Middle school
  - option: High school
  - option: Students (combined)
  - option: Young adults
  - option: Small groups
  - option: Men's or women's groups
  - option: Worship planning
- A2: What ages or grades does each track serve?
- A3 (optional): What curriculum does each ministry use now, and will you keep it, pause it, or drop it?
- A4: How closely should each track follow Sunday?
  - option: Same text that week
  - option: Same theme, different text
  - option: Same block only
- A5 (optional): When do small groups meet relative to Sunday, and how often?
  - option: Weekly, after Sunday
  - option: Weekly, before Sunday
  - option: Every other week
  - option: Monthly
  - option: Varies by group
- A6 (optional): Should worship planning see the arc, and how far ahead?
  - option: No
  - option: Yes, 2 weeks ahead
  - option: Yes, 4 weeks ahead
  - option: Yes, 6 weeks ahead

**Part: Theology and voice**. These answers become the guardrails every generated draft follows.

- T1: What is your tradition or denomination? Upload a doctrinal statement if you have one.
- T2: Which Bible translation do you use, and does any track use a different one?
  - option: NIV
  - option: ESV
  - option: CSB
  - option: NLT
  - option: NIrV
  - option: KJV
  - option: NKJV
  - option: NRSVue
  - option: Other
- T3 (optional): Which topics need extra care or a set position? Examples: baptism, communion, spiritual gifts, end times, sexuality. Say what your position is.
- T4: What may AI draft for each track?
  - note: For the sunday track this answer is replaced by Responsible AI B3 when that module is adopted.
  - option: A full draft
  - option: An outline
  - option: Discussion prompts only
  - option: Nothing
- T5 (optional): What voice should guides have, and what words or framings should they avoid?
- T6: Does every week need a clear gospel moment, and how does your church describe the response to it?

**Part: Ownership**. These answers name a person for every approval, so nothing ships without one.

- O1: Who owns and approves each track?
- O2 (optional): Who approves when that owner is away?
- O3 (optional): Who should be able to view the plan without editing it?
  - option: Staff
  - option: Volunteer leaders
  - option: Elders or council
- O4: Where should finished guides go?
  - option: A Google Drive folder
  - option: Email to the owner
  - option: Both
- O5 (optional): Who should be told when a locked week changes?

**Part: Rhythm**. These answers set the deadlines the planner enforces.

- R1: How many weeks before Sunday must a week's brief be locked?
- R2 (optional): How many weeks of notice does each track need to prepare?
- R3 (optional): When do you plan the next block?
  - option: At the start of each quarter
  - option: Partway through the block before
- R4 (optional): When do you review a finished block, and who is in the room?

**Part: Success**. These answers become the questions in each block's retro.

- S1 (optional): At the end of the year, what would make leadership say the teaching worked?
- S2 (optional): What will you watch?
  - option: Group attendance
  - option: Kids take-home use
  - option: Student retention
  - option: A congregation survey
  - option: Stories
- S3 (optional): In past years, what broke alignment between Sunday and the rest of the church?

### Responsible AI in the Church (`modules/responsible_ai.json`)

**Part: Current use**

- U1: Where do staff and volunteers use AI today?
  - option: Announcements
  - option: Social posts
  - option: Sermon research
  - option: Translation
  - option: Images
  - option: Admin email
  - option: None that we know of
- U2 (optional): Which AI tools are in use, and on personal or church accounts?
- U3: What is leadership's overall stance on AI?
  - option: Encourage it
  - option: Allow it with limits
  - option: Allow only approved uses
- U4 (optional): What worries leadership most about AI?

**Part: Data**

- D1: What may never be put into an AI tool?
  - option: Prayer requests
  - option: Counseling or care notes
  - option: Giving records
  - option: Children's information
  - option: Member contact data
  - option: Personnel matters
- D2: Must church work use church-managed accounts with model training turned off?
  - option: Yes
  - option: No
- D3: Who approves a new AI tool before staff use it?

**Part: Boundaries**

- B1: What may AI help draft?
  - option: Announcements
  - option: Emails
  - option: Social posts
  - option: Small group guides
  - option: Kids lessons
  - option: Student outlines
  - option: Translations
  - option: Meeting summaries
  - option: Budget narratives
- B2: What must always be done by a person?
  - option: Sermon manuscripts
  - option: Pastoral care and counseling
  - option: Responses to prayer requests
  - option: Decisions about people
  - option: Doctrinal statements
- B3: May preachers use AI in sermon prep?
  - option: Not at all
  - option: Research and fact-checking only
  - option: Research and outlining
- B4: May the church use AI-generated images, voices or video?
  - option: Yes
  - option: Yes, with disclosure
  - option: No

**Part: Truth**

- T1: Who checks AI-drafted teaching for doctrinal accuracy before it is used?
- T2: What happens when AI output conflicts with Scripture or your tradition?
- T3: Must history, statistics and quotes from AI be checked against a real source before use?
  - option: Yes
  - option: No

**Part: Disclosure**

- X1: When does the church say AI helped?
  - option: Never
  - option: When content is mostly AI-generated
  - option: Always
- X2 (optional): How should that disclosure read?
- X3: May AI ever speak to people as the church, such as a website chatbot or automatic replies?
  - option: No
  - option: Only for facts like service times
  - option: Yes

**Part: Accountability**

- A1: Who owns this policy, and how often is it reviewed?
- A2: How does someone report an AI mistake or misuse?
- A3: Who must read and acknowledge the policy?
  - option: Staff
  - option: Volunteers who lead
  - option: Leadership
- A4 (optional): Is there denominational guidance on AI you need to follow? Upload it if so.

