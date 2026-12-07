import { expect, test } from "@playwright/test";

// Draft this block runs in parts. In mock mode every part is instant, so this checks the final state.
test("Draft this block (mock mode): warns up front, drafts in parts, then enables Check coverage", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/arc");
  await page.getByRole("link", { name: "Q2" }).click();
  await expect(page.getByText(/parts of 4 to 6 weeks.*few minutes/)).toBeVisible();
  await page.getByRole("button", { name: "Draft this block" }).click();
  await expect(page.getByText(/Drafted \d+ proposed weeks/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry the failed part" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Check coverage" })).toBeEnabled();
  // Easter (an interruption) is never proposed, and no passage is proposed twice.
  const items = await page.locator("li strong").allTextContents();
  const proposed = items.filter((t) => /:\s*Acts/.test(t));
  expect(proposed.length).toBeGreaterThan(8);
  expect(proposed.some((t) => t.includes("Mar 28") || t.includes("28 Mar"))).toBe(false);
  expect(new Set(proposed.map((t) => t.split(": ").slice(1).join(": "))).size).toBe(proposed.length);
  await page.getByRole("button", { name: "Check coverage" }).click();
  await expect(page.getByText("Coverage updated.")).toBeVisible();
});
