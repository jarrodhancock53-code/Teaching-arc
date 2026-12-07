import { expect, test } from "@playwright/test";
import { startBlank } from "./helpers";

// Regression: A4 ("How closely should each track follow Sunday?") must not ask about Sunday itself.
test("Planning A4 has no Sunday row and the questionnaire can be submitted", async ({ page }) => {
  await startBlank(page);
  await page.goto("/modules/planning");
  await page.getByRole("button", { name: "Answer the questions" }).click();
  await expect(page.getByRole("button", { name: "Submit answers" })).toBeVisible();

  // Fill every required answer except A4, straight into the in-progress run, so the test does not depend on 40 form fields.
  await page.evaluate(() => {
    const doc = JSON.parse(localStorage.getItem("teaching-arc:v1")!);
    const run = doc.tables.module_runs.find((r: { module: string; status: string }) => r.module === "planning");
    run.answers = {
      ...run.answers,
      D1: { start: "2028-01-02", end: "2028-12-24" }, D2: "Luke", D3: "one_series", D5: "x", R1: 6,
      A1: ["sunday", "kids"], A2: { tracks: { sunday: "adults", kids: "K-5" } },
      T1: { text: "Methodist", file_name: null }, T2: { default: "ESV", tracks: {} },
      T4: { tracks: { sunday: "outline", kids: "full" } }, T6: "gospel",
      O1: { tracks: { sunday: "m-admin", kids: "m-admin" } }, O4: "both",
      D6: { arc_owner: "m-admin", lock_authority: ["m-admin"] },
    };
    localStorage.setItem("teaching-arc:v1", JSON.stringify(doc));
  });
  await page.reload();

  const a4 = page.getByText("How closely should each track follow Sunday?").locator("xpath=..");
  await expect(a4.getByLabel("Kids", { exact: true })).toBeVisible();
  await expect(a4.getByLabel("Sunday", { exact: true })).toHaveCount(0);
  // A4 is still required for Kids, so Submit stays disabled until it is answered.
  await expect(page.getByRole("button", { name: "Submit answers" })).toBeDisabled();
  await a4.getByLabel("Kids", { exact: true }).selectOption("same_text");
  await expect(page.getByRole("button", { name: "Submit answers" })).toBeEnabled();
  await page.getByRole("button", { name: "Submit answers" }).click();
  await expect(page.getByRole("heading", { name: "Ready to write" })).toBeVisible();
});
