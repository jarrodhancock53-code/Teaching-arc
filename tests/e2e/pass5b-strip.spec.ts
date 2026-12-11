import { test, expect, type Page } from "@playwright/test";

// Year strip. Layout only; the state is a word and a symbol as well as a shade and a border.
const cell = (page: Page, passage: string) => page.locator("#year-strip ol a", { hasText: passage }).first();

async function setDrafts(page: Page, status: string, only?: string) {
  await page.evaluate(([st, only]) => {
    const x = JSON.parse(localStorage.getItem("teaching-arc:v1")!);
    const wk = x.tables.weeks.find((w: { status: string }) => w.status === "locked");
    const ds = x.tables.drafts.filter((d: { week_id: string; status: string }) => d.week_id === wk.id && d.status !== "stale");
    ds.forEach((d: { status: string }, i: number) => { if (!only || i === 0) d.status = st; });
    localStorage.setItem("teaching-arc:v1", JSON.stringify(x));
  }, [status, only ?? ""]);
}

test("year strip: every Sunday is a link, grouped by block, with the state in words", async ({ page }) => {
  await page.goto("/arc/year");
  const strip = page.locator("#year-strip");
  await expect(strip).toBeVisible();
  expect(await strip.locator("ol a").count()).toBeGreaterThan(40);
  await expect(strip.getByRole("group")).toHaveCount(4);
  const first = strip.locator("ol").first().locator("a").first();
  await expect(first).toHaveAttribute("aria-label", /Acts 1:1-11, .+, (In review|Approved)/);
  await first.click();
  await expect(page).toHaveURL(/\/weeks\/.+\/glance/);
});

test("year strip labels: no passage, no brief, brief ready", async ({ page }) => {
  await page.goto("/arc/year");
  // A week with a passage and no brief.
  await expect(cell(page, "Acts 2:1-13")).toHaveAttribute("aria-label", /Acts 2:1-13, .+, No brief yet/);
  await expect(cell(page, "Acts 2:1-13")).toContainText("No brief yet");
  await expect(cell(page, "Acts 1:12-26")).toHaveAttribute("aria-label", /, Brief ready$/);
  // A Sunday with no week at all (the second block has none in the seed).
  const empty = page.locator('#year-strip [role="group"]').nth(1).locator("a").first();
  await expect(empty).toHaveAttribute("aria-label", /^No passage yet, .+, No passage yet$/);
  await expect(empty).toContainText("No passage yet");
  // The key lists the same words.
  const key = page.getByRole("list", { name: "Key" });
  for (const w of ["No passage yet", "No brief yet", "Brief ready", "Locked", "Drafting", "In review", "Approved", "Needs attention"]) await expect(key).toContainText(w);
  expect(await page.getByText("Not planned").count()).toBe(0);
});

test("year strip states: drafting, in review, needs attention, approved", async ({ page }) => {
  await page.goto("/arc/year");
  await expect(page.locator("#year-strip")).toBeVisible();
  const label = async (p: string) => (await cell(page, p).getAttribute("aria-label"))!;
  await setDrafts(page, "in_review");
  await page.goto("/arc/year");
  expect(await label("Acts 1:1-11")).toMatch(/, In review$/);
  await setDrafts(page, "generating");
  await page.goto("/arc/year");
  expect(await label("Acts 1:1-11")).toMatch(/, Drafting$/);
  await setDrafts(page, "queued");
  await page.goto("/arc/year");
  expect(await label("Acts 1:1-11")).toMatch(/, Drafting$/);
  // Any one draft that needs changes or failed outranks the rest, and shows its own symbol.
  await setDrafts(page, "in_review");
  await setDrafts(page, "needs_changes", "one");
  await page.goto("/arc/year");
  expect(await label("Acts 1:1-11")).toMatch(/, Needs attention$/);
  await expect(cell(page, "Acts 1:1-11")).toContainText("!");
  await setDrafts(page, "in_review");
  await setDrafts(page, "failed", "one");
  await page.goto("/arc/year");
  expect(await label("Acts 1:1-11")).toMatch(/, Needs attention$/);
  await setDrafts(page, "approved");
  await page.goto("/arc/year");
  expect(await label("Acts 1:1-11")).toMatch(/, Approved$/);
});

test("year strip on a phone: no overflow, full tap targets, first cell lines up with the heading", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/arc/year");
  await expect(page.locator("#year-strip")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const small = await page.evaluate(() => [...document.querySelectorAll("#year-strip ol a")].filter((a) => a.getBoundingClientRect().height < 44 || a.getBoundingClientRect().width < 44).length);
  expect(small).toBe(0);
  const row = page.locator("#year-strip ol").first();
  const left = () => page.evaluate(() => {
    const ol = document.querySelector("#year-strip ol")!;
    return { cell: ol.querySelector("a")!.getBoundingClientRect().left, head: ol.parentElement!.querySelector("p")!.getBoundingClientRect().left };
  });
  expect((await left()).cell).toBeCloseTo((await left()).head, 0);
  // After scrolling away and snapping back, the first cell must still sit on the heading line, not on the screen edge.
  await row.evaluate((el) => { el.scrollLeft = 60; });
  await row.evaluate((el) => el.scrollTo({ left: 0, behavior: "smooth" }));
  await expect.poll(async () => { const p = await left(); return Math.abs(p.cell - p.head); }).toBeLessThan(1);
  expect(await row.evaluate((el) => getComputedStyle(el).scrollPaddingLeft)).not.toBe("auto");
});

test("the Arc board is the column view again; the year is one link away", async ({ page }) => {
  await page.goto("/arc");
  await expect(page.getByRole("heading", { name: "Arc board" })).toBeVisible();
  await expect(page.locator("#year-strip")).toHaveCount(0);
  await page.getByRole("link", { name: "See the whole year" }).click();
  await expect(page).toHaveURL(/\/arc\/year$/);
  await expect(page.getByRole("heading", { name: "The year" })).toBeVisible();
  await expect(page).toHaveTitle("The year · Teaching Arc");
  await page.getByRole("link", { name: "Back to the Arc board" }).click();
  await expect(page).toHaveURL(/\/arc$/);
});
