import { test, expect } from "@playwright/test";

// Pass 5b, PR 2: the year strip. Layout only; state is a word and a symbol as well as a shade.
test("year strip: every Sunday is a link, grouped by block, with the state in words", async ({ page }) => {
  await page.goto("/arc");
  const strip = page.locator("#year-strip");
  await expect(strip).toBeVisible();
  const cells = strip.locator("ol a");
  expect(await cells.count()).toBeGreaterThan(40);
  await expect(strip.getByRole("group")).toHaveCount(4);
  // The locked seed week has drafts: its cell names the state, and opens the week.
  const first = strip.locator("ol").first().locator("a").first();
  await expect(first).toHaveAttribute("aria-label", /Acts 1:1-11, .+, (Drafting|Approved|Locked)/);
  await expect(first).toContainText(/Drafting|Approved|Locked/);
  await first.click();
  await expect(page).toHaveURL(/\/weeks\/.+\/glance/);
});

test("year strip on a phone: no page overflow, cells are full tap targets", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/arc");
  await expect(page.locator("#year-strip")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const small = await page.evaluate(() => [...document.querySelectorAll("#year-strip ol a")].filter((a) => a.getBoundingClientRect().height < 44 || a.getBoundingClientRect().width < 44).length);
  expect(small).toBe(0);
});
