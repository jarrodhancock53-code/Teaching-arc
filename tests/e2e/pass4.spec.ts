import { expect, test } from "@playwright/test";

const doc = (page: import("@playwright/test").Page) => page.evaluate(() => JSON.parse(localStorage.getItem("teaching-arc:v1")!));

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
});

test("success 1: after Lock the week view says four drafts are being prepared", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/arc");
  await page.getByRole("link", { name: /Acts 1:12-26/ }).first().click();
  await page.getByRole("button", { name: "Lock this week" }).click();
  await expect(page).toHaveURL(/\/weeks\/[^/]+$/);
  await expect(page.getByText(/Four drafts are (being prepared|ready for review)/)).toBeVisible();
  await expect(page.getByText(/Next: each owner reviews and approves/)).toBeVisible();
  await expect(page.getByLabel("All approved")).toHaveCount(0);
});

test("success 2: all four tracks approved shows only when the fourth is approved", async ({ page }) => {
  const d = await doc(page);
  const week = d.tables.weeks.find((w: { status: string }) => w.status === "locked");
  await page.goto(`/weeks/${week.id}`);
  await expect(page.getByRole("heading", { name: week.passage })).toBeVisible();
  await expect(page.getByLabel("All approved")).toHaveCount(0);
  await page.evaluate((wid) => {
    const x = JSON.parse(localStorage.getItem("teaching-arc:v1")!);
    for (const dr of x.tables.drafts) if (dr.week_id === wid) dr.status = "approved";
    localStorage.setItem("teaching-arc:v1", JSON.stringify(x));
  }, week.id);
  await page.goto(`/weeks/${week.id}`);
  await expect(page.getByLabel("All approved")).toContainText("All four tracks approved");
  await expect(page.getByLabel("All approved").getByRole("link")).toHaveText("Back to the Arc board");
  await page.goto(`/weeks/${week.id}/glance`);
  await expect(page.getByLabel("All approved")).toBeVisible();
});

test("empty states give one sentence and one action", async ({ page }) => {
  // Arc board: a block with no weeks
  await page.goto("/arc");
  await expect(page.locator("section[aria-label^='Q3']").getByRole("link", { name: "Draft this block" })).toBeVisible();
  // Home: nothing due
  await page.evaluate(() => {
    const x = JSON.parse(localStorage.getItem("teaching-arc:v1")!);
    for (const w of x.tables.weeks) if (w.status !== "locked") w.date = "2031" + w.date.slice(4);
    localStorage.setItem("teaching-arc:v1", JSON.stringify(x));
  });
  await page.goto("/");
  await expect(page.getByText(/Nothing is due to lock in the next eight weeks/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Open the Arc board" })).toBeVisible();
  // Track review: no draft yet
  const d = await doc(page);
  const planned = d.tables.weeks.find((w: { status: string }) => w.status === "planned");
  await page.goto(`/weeks/${planned.id}/tracks/kids`);
  await expect(page.getByText("There is no draft for this track yet.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open the brief to lock this week" })).toBeVisible();
});

test.describe("keyboard only, on a phone", () => {
  test.use({ viewport: { width: 390, height: 780 } });

  test("Menu opens with Enter, reaches its links by Tab, and Escape closes it and returns focus", async ({ page }) => {
    const menu = page.getByRole("button", { name: "Menu" });
    await menu.focus();
    await page.keyboard.press("Enter");
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Home" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(menu).toBeFocused();
  });

  test("approval: the bar, the card and Approve all work without a mouse", async ({ page }) => {
    const d = await doc(page);
    const week = d.tables.weeks.find((w: { status: string }) => w.status === "locked");
    await page.goto(`/weeks/${week.id}/tracks/kids`);
    const menu = page.getByRole("button", { name: "Menu" });
    await menu.focus();
    await page.keyboard.press("Enter");
    await page.getByLabel("Acting as").selectOption({ label: "Kids lead Kim" });
    await page.keyboard.press("Escape");
    const bar = page.getByRole("button", { name: "Review and approve" });
    await bar.focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe("approval");
    for (let i = 0; i < 8; i++) {
      if (await page.getByRole("button", { name: "Approve this draft" }).evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press("Tab");
    }
    await expect(page.getByRole("button", { name: "Approve this draft" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Approved.", { exact: true })).toBeVisible();
  });
});

test("the week header says Locked once while drafts are being written", async ({ page }) => {
  const d = await doc(page);
  const week = d.tables.weeks.find((w: { status: string }) => w.status === "locked");
  await page.evaluate((wid) => {
    const x = JSON.parse(localStorage.getItem("teaching-arc:v1")!);
    for (const dr of x.tables.drafts) if (dr.week_id === wid) dr.status = "generating";
    localStorage.setItem("teaching-arc:v1", JSON.stringify(x));
  }, week.id);
  await page.goto(`/weeks/${week.id}`);
  await expect(page.getByRole("heading", { name: week.passage })).toBeVisible();
  await expect(page.getByText("Locked", { exact: true })).toHaveCount(1);
});
