import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
});

test("rows with no action label carry a chevron; rows with a label do not", async ({ page }) => {
  const approvals = page.locator("section", { has: page.getByRole("heading", { name: "My approvals" }) }).getByRole("link").first();
  await expect(approvals.locator("svg")).toHaveCount(1);
  await page.goto("/arc");
  await expect(page.locator("section[aria-label^='Q1']").getByRole("link", { name: /Acts 1:12-26/ }).locator("svg")).toHaveCount(1);
  await page.goto("/arc/blocks/" + (await page.evaluate(() => JSON.parse(localStorage.getItem("teaching-arc:v1")!).tables.blocks[0].id)));
  const row = page.getByRole("link", { name: /Acts 1:12-26.*Edit brief/s });
  await expect(row).toBeVisible();
  await expect(row.locator("svg")).toHaveCount(0);
});

test("Modules: sticky required-answered line counts up as answers are given", async ({ page }) => {
  await page.goto("/modules/responsible_ai");
  // the seed church has adopted this module: next step and documents come first
  await expect(page.getByText("Next step")).toBeVisible();
  await expect(page.getByRole("link", { name: "View adopted documents" })).toBeVisible();
  await page.getByRole("button", { name: "Answer the questions" }).click();
  const line = page.getByRole("status").filter({ hasText: "required answered" });
  await expect(line).toBeVisible();
  const read = async () => {
    const m = (await line.innerText()).match(/(\d+) of (\d+) required answered/)!;
    return { done: Number(m[1]), total: Number(m[2]) };
  };
  const before = await read();
  expect(before.total).toBeGreaterThan(0);
  await expect(line.getByRole("link", { name: /Next:/ })).toBeVisible();
  await page.locator("#q-A2").fill("Tell the church office.");
  await expect.poll(async () => (await read()).done).toBeGreaterThan(before.done);
  expect(await line.evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
});

test("Modules: the adopted output page shows a calm completion note", async ({ page }) => {
  await page.goto("/modules/responsible_ai/output");
  const note = page.locator("section[aria-label='Adopted']");
  await expect(note).toContainText("These settings are in use");
  await expect(note.getByRole("link", { name: "plan the teaching year" })).toBeVisible();
});

test("Brief: the ready-to-lock checklist matches the standard", async ({ page }) => {
  await page.goto("/arc");
  await page.getByRole("link", { name: /Acts 1:12-26/ }).first().click();
  const list = page.getByRole("list", { name: "Ready to lock checklist" });
  await expect(page.getByText("Meets the brief standard")).toBeVisible();
  await expect(list.getByRole("listitem")).toHaveCount(5);
  await expect(list.getByText("needs attention")).toHaveCount(0);
  await page.goto("/arc");
  await page.getByRole("link", { name: /Acts 2:1-13/ }).first().click();
  await expect(page.getByText(/still need attention/)).toBeVisible();
  await expect(list.getByText("Big idea: needs attention").or(list.getByText("needs attention").first())).toBeVisible();
  await expect(page.getByRole("button", { name: "Lock this week" })).toBeDisabled();
});

test("Settings: tracks and owners open, store controls last and closed", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  const sections = page.locator("details");
  await expect(sections.first()).toBeVisible();
  const titles = await sections.locator("summary h2").allTextContents();
  expect(titles[titles.length - 1]).toContain("Store controls");
  await expect(sections.filter({ hasText: "Tracks and owners" }).first()).toHaveAttribute("open", "");
  await expect(sections.last()).not.toHaveAttribute("open", "");
  await expect(page.getByRole("button", { name: "Reset sample church" })).toBeHidden();
  await page.locator("summary", { hasText: "Store controls" }).click();
  await expect(page.getByRole("button", { name: "Reset sample church" })).toBeVisible();
});
