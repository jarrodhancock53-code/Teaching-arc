import { expect, test, type Page } from "@playwright/test";
import { actAs, startBlank } from "./helpers";

const TRANSCRIPT = [
  "[00:00:10] Pat: Let's plan the year.",
  "[00:01:00] Pat: Decision D1: 2027-01-03 to 2027-12-26",
  "[00:01:10] Pat: Decision D2: Acts",
  "[00:01:20] Alex: Decision D3: quarterly blocks",
  "[00:01:30] Pat: Decision D5: People know the Spirit sends the church and take one step of witness.",
  "[00:01:40] Pat: Decision A1: sunday, kids, students, groups",
  "[00:01:50] Pat: Decision T1: Global Methodist",
  "[00:02:00] Pat: Decision T6: Every week names the gospel and invites people to trust Jesus.",
  "[00:02:10] Pat: Decision O4: both",
  "[00:02:20] Pat: Decision R1: 4",
  "[00:02:30] Alex: Open T3: we still need to talk with the elders",
].join("\n");

async function check(page: Page, group: string, label: string) {
  await page.getByRole("group", { name: group }).getByLabel(label, { exact: true }).check();
}

test("12.4 end to end in mock mode", async ({ page }) => {
  test.setTimeout(180_000);
  await startBlank(page);
  await page.goto("/setup");

  // 1. Setup church, invite a planner and a kids owner.
  await page.getByLabel("Name", { exact: true }).first().fill("Grace Church");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  for (const [name, email, role] of [["Planner Pia", "pia@example.org", "planner"], ["Kids Kim", "kim@example.org", "track owner"]]) {
    await page.locator("#inv-name").fill(name);
    await page.locator("#inv-email").fill(email);
    await page.getByLabel(`Invite as viewer`).uncheck();
    await page.getByLabel(`Invite as ${role}`).check();
    await page.getByRole("button", { name: "Send invite" }).click();
    await expect(page.getByRole("cell", { name: new RegExp(name) }).first()).toBeVisible();
    await page.getByLabel(`Invite as ${role}`).uncheck();
    await page.getByLabel("Invite as viewer").check();
  }
  await expect(page.getByLabel("Planner Pia planner")).toBeChecked();
  await expect(page.getByLabel("Kids Kim track owner")).toBeChecked();

  // 2. Responsible AI, solo path.
  await page.goto("/modules/responsible_ai");
  await page.getByRole("button", { name: "Answer the questions" }).click();
  await check(page, "Where do staff and volunteers use AI today?", "None that we know of");
  await check(page, "What is leadership's overall stance on AI?", "Allow it with limits").catch(async () => page.getByRole("group", { name: /overall stance/ }).getByLabel("Allow it with limits").check());
  await page.locator("#q-D3 select, select#q-D3").first().selectOption({ label: "First Admin" });
  await check(page, "What may AI help draft?", "Small group guides");
  await page.getByRole("group", { name: "May preachers use AI in sermon prep?" }).getByLabel("Research and outlining").check();
  await page.locator("select#q-T1").selectOption({ label: "First Admin" });
  await page.locator("#q-T2").fill("We set it aside and ask the doctrine reviewer.");
  await page.getByLabel("First Admin", { exact: true }).first().check(); // A1 owner
  await page.getByLabel("review_cycle").selectOption("annually");
  await page.locator("#q-A2").fill("Tell the church office.");
  await page.getByRole("button", { name: "Submit answers" }).click();
  await expect(page.getByRole("heading", { name: "Ready to write" })).toBeVisible();
  await page.getByRole("button", { name: "Write the documents" }).click();
  await expect(page.getByText("Documents written")).toBeVisible();
  await page.getByRole("button", { name: "Adopt these settings" }).click();
  await expect(page.getByText(/Adopted\. AI settings/)).toBeVisible();
  await page.goto("/settings");
  await page.locator("summary", { hasText: "AI settings" }).click();
  await expect(page.getByLabel("Sermon preparation")).toHaveValue("outline");

  // 3. Planning by transcript.
  await page.goto("/modules/planning/transcript");
  await page.locator("#tx").fill(TRANSCRIPT);
  await page.getByRole("button", { name: "Find the answers" }).click();
  await expect(page.getByRole("heading", { name: "Review proposed answers" })).toBeVisible();
  await expect(page.getByText("Left open by the room.").or(page.getByText("No answer proposed.")).first()).toBeVisible();
  await page.getByRole("button", { name: "Confirm these answers" }).click();
  await expect(page.getByRole("heading", { name: "Ready to write" })).toBeVisible();
  await page.getByRole("button", { name: "Write the documents" }).click();
  await expect(page.getByText("Documents written")).toBeVisible();
  await page.getByRole("button", { name: "Adopt these settings" }).click();
  await expect(page.getByText(/Adopted\. Profile, tracks, arc and blocks/)).toBeVisible();
  // transcript text is gone
  expect(await page.evaluate(() => localStorage.getItem("teaching-arc:v1")!.includes("Let's plan the year"))).toBe(false);

  // tracks and arc exist; assign owners and lock authority in Settings
  await page.goto("/settings");
  for (const key of ["sunday", "kids", "students", "groups"]) await expect(page.locator(`#o-${key}`)).toBeVisible();
  await page.locator("#o-kids").selectOption({ label: "Kids Kim" });
  await page.locator("#o-sunday").selectOption({ label: "First Admin" }).catch(() => undefined);
  // T4 was left open in the transcript, so the defaults apply, but the adopted Responsible AI run still wins:
  // it allowed only small group guides and Sunday research and outlining. So Sunday is outline, groups is full,
  // and kids and students stay at none until a person sets them.
  await expect(page.locator("#sc-sunday")).toHaveValue("outline");
  await expect(page.locator("#sc-groups")).toHaveValue("full");
  for (const key of ["kids", "students"]) {
    await expect(page.locator(`#sc-${key}`)).toHaveValue("none");
    await page.locator(`#sc-${key}`).selectOption("full");
  }
  await page.locator("#o-students").selectOption({ label: "Kids Kim" });
  await page.locator("#o-groups").selectOption({ label: "Kids Kim" });
  await expect(page.locator("#o-kids")).toHaveValue(/.+/);
  await page.goto("/arc");
  await expect(page.getByRole("heading", { name: "Q1" })).toBeVisible();

  // 4. Draft a block, accept weeks, complete a brief, lock (as the invited planner).
  await actAs(page, "Planner Pia");
  await page.getByRole("link", { name: "Q1" }).click();
  await page.getByRole("button", { name: "Draft this block" }).click();
  await expect(page.getByText(/Drafted \d+ proposed weeks/)).toBeVisible();
  await page.getByRole("button", { name: "Accept all" }).click();
  await expect(page.getByText(/Accepted \d+ weeks/)).toBeVisible();
  await page.getByRole("link", { name: "Edit brief" }).first().click();
  await expect(page.getByRole("heading", { name: /Brief: Acts 1:1-11/ })).toBeVisible();
  await page.getByRole("button", { name: "Use" }).first().click();
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Add movement" }).click();
  const moves = [["Jesus proves he is alive and tells his followers to wait for the Spirit.", "Acts 1:1-5"], ["They ask when; Jesus answers what: power and a mission.", "Acts 1:6-8"], ["Jesus leaves, and the mission starts.", "Acts 1:9-11"]];
  for (let i = 0; i < 3; i++) {
    await page.locator(`#mc${i}`).fill(moves[i][0]);
    await page.locator(`#mr${i}`).fill(moves[i][1]);
  }
  await page.locator("#gm").fill("The risen Jesus reigns and gives his Spirit.");
  await page.locator("#app").fill("Name your Jerusalem and take one step.");
  await expect(page.getByText("Meets the brief standard")).toBeVisible();
  await page.getByRole("button", { name: "Lock this week" }).click();

  // 5. Four drafts reach in_review and alignment shows.
  await expect(page.getByRole("heading", { name: "Acts 1:1-11" })).toBeVisible();
  for (const t of ["Sunday", "Kids", "Students", "Small groups"]) {
    await expect(page.locator("section", { has: page.getByRole("heading", { name: t, exact: true }) }).getByText(/In review|Needs changes/)).toBeVisible({ timeout: 30000 });
  }
  await expect(page.getByText("big idea: pass")).toBeVisible({ timeout: 30000 });
  const weekUrl = page.url();

  // 6. As the kids owner: edit, approve, check Week at a glance.
  await actAs(page, "Kids Kim");
  await page.goto(weekUrl);
  await page.getByRole("link", { name: "Open draft" }).nth(1).click();
  await expect(page.getByRole("heading", { name: /^Kids:/ }).first()).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("big_idea_kids").fill("Jesus sends his Spirit to help us.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.getByRole("button", { name: "Approve this draft" }).click();
  await expect(page.getByText(/^Approved by Kids Kim/)).toBeVisible();
  await page.goto(weekUrl + "/glance");
  await expect(page.locator("li", { hasText: "Kids" }).getByText("Approved")).toBeVisible();

  // 7. Unlock with a reason: drafts go stale, approvals clear.
  await actAs(page, "First Admin");
  await page.goto(weekUrl + "/brief");
  await page.getByRole("button", { name: "Unlock this week" }).isDisabled();
  await page.locator("#reason").fill("Movement two needs a better claim.");
  await page.getByRole("button", { name: "Unlock this week" }).click();
  await expect(page.getByText(/Unlocked\./)).toBeVisible();
  await page.goto(weekUrl);
  await expect(page.getByText("not locked yet")).toBeVisible();
  await actAs(page, "Kids Kim");
  await page.goto(weekUrl.replace(/\/weeks\/(.*)$/, "/weeks/$1/tracks/kids"));
  await expect(page.getByText("This draft is out of date.")).toBeVisible();
  await expect(page.getByText("Not approved yet.")).toBeVisible();
  await page.locator("button", { hasText: "Notifications" }).click();
  await expect(page.getByText(/was unlocked\. Reason: Movement two/)).toBeVisible();
});
