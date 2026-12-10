import { expect, test } from "@playwright/test";

// Rank 3: the phone approval bar only jumps to the approval card. It never approves anything itself.
test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 780 } });

  test("approval bar for an owner jumps to the approval card and approves nothing", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
    const weekId = await page.evaluate(() => {
      const doc = JSON.parse(localStorage.getItem("teaching-arc:v1")!);
      return doc.tables.weeks.find((w: { status: string }) => w.status === "locked").id as string;
    });
    const approved = () => page.evaluate(() => JSON.parse(localStorage.getItem("teaching-arc:v1")!).tables.drafts.filter((d: { status: string }) => d.status === "approved").length);

    // The compact header: no sideways scroll, and the acting name stays in view.
    await page.goto(`/weeks/${weekId}/tracks/kids`);
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByLabel("Acting as").selectOption({ label: "Kids lead Kim" });
    await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.getByText("Acting as Kids lead Kim")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

    // The owner sees the bar. It is not an approve button.
    const bar = page.getByRole("button", { name: "Review and approve" });
    await expect(bar).toBeVisible();
    await expect(page.getByRole("button", { name: "Approve this draft" })).not.toBeInViewport();
    await bar.click();
    await expect(page.getByRole("button", { name: "Approve this draft" })).toBeInViewport();
    await expect(bar).toBeHidden();
    expect(await approved()).toBe(0);

    // Checks that pass fold away; a review with a flag stays open.
    await expect(page.locator("details", { hasText: "Automated checks" })).not.toHaveAttribute("open", "");
    await expect(page.locator("details", { hasText: "Second-pass review" })).toHaveAttribute("open", "");

    // Someone who cannot approve gets no bar.
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByLabel("Acting as").selectOption({ label: "Students lead Sam" });
    await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.getByRole("button", { name: "Review and approve" })).toHaveCount(0);
  });
});

test("desktop has no phone bar and keeps the inline header", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Menu" })).toBeHidden();
  await expect(page.getByLabel("Acting as")).toBeVisible();
  await expect(page.getByRole("link", { name: "Arc", exact: true })).toBeVisible();
});
