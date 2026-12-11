import { expect, test } from "@playwright/test";
import { actAs } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
});

test("seed: lock Acts 1:12-26 produces four drafts, reviews and an alignment result", async ({ page }) => {
  await page.goto("/arc");
  await page.getByRole("link", { name: "Acts 1:12-26" }).first().click();
  await expect(page.getByRole("heading", { name: "Brief: Acts 1:12-26" })).toBeVisible();
  await expect(page.getByText("Meets the brief standard")).toBeVisible();
  await page.getByRole("button", { name: "Lock this week" }).click();
  await expect(page.getByRole("heading", { name: "Acts 1:12-26" })).toBeVisible();
  for (const t of ["Sunday", "Kids", "Students", "Small groups"]) {
    await expect(page.locator("section", { has: page.getByRole("heading", { name: t, exact: true }) }).getByText("In review")).toBeVisible({ timeout: 20000 });
  }
  await expect(page.getByText("big idea: pass")).toBeVisible({ timeout: 20000 });
});

test("roles: screens are hidden or read-only for the wrong role", async ({ page }) => {
  await actAs(page, "Elder Eli");
  await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);
  await page.goto("/settings");
  await expect(page.getByText("You can't open this screen")).toBeVisible();
  await page.goto("/arc");
  await expect(page.getByText("You can look at the arc but not change it")).toBeVisible();
  await page.getByRole("link", { name: "Acts 1:1-11" }).first().click(); // read-only goes to the glance
  await expect(page.getByRole("heading", { name: /Week at a glance/ })).toBeVisible();
  await actAs(page, "Kids lead Kim");
  await page.goto("/modules/planning");
  await expect(page.getByText("You can't open this screen")).toBeVisible();
  await actAs(page, "Associate Alex");
  await page.goto("/arc");
  await page.getByRole("link", { name: "Acts 1:12-26" }).first().click();
  await expect(page.getByRole("button", { name: "Lock this week" })).toBeEnabled();
});

test("store controls: export, import and reset", async ({ page }) => {
  await page.goto("/settings");
  await page.locator("summary", { hasText: "Church profile" }).click();
  await page.locator("summary", { hasText: "Store controls" }).click();
  await page.getByLabel("Tradition").fill("Changed tradition");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export data" }).click()]);
  const path = await download.path();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Reset sample church" }).click();
  await expect(page.getByLabel("Tradition")).toHaveValue("Global Methodist");
  await page.getByLabel("Import file").setInputFiles(path!);
  await expect(page.getByText("Imported.")).toBeVisible();
  await expect(page.getByLabel("Tradition")).toHaveValue("Changed tradition");
});
