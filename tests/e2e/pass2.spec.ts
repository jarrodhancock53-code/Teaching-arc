import { expect, test } from "@playwright/test";

const PRIMARY = "rgb(30, 75, 115)"; // brand-700, the ink-blue accent

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
});

const weekId = (page: import("@playwright/test").Page, status: string) =>
  page.evaluate((st) => JSON.parse(localStorage.getItem("teaching-arc:v1")!).tables.weeks.find((w: { status: string }) => w.status === st).id as string, status);

test("Home: the nearest deadline leads, and Module progress comes last", async ({ page }) => {
  const headings = await page.locator("main h2").allTextContents();
  expect(headings).toEqual(["My approvals", "Upcoming lock deadlines", "Open flags", "Module progress"]);
  const deadlines = page.locator("section", { has: page.getByRole("heading", { name: "Upcoming lock deadlines" }) }).getByRole("link");
  await expect(deadlines.first()).toContainText("Acts 1:12-26");
  await expect(deadlines.first()).toContainText("due in");
  // a row is one link, so the passage and its badge are in the same tap target
  await deadlines.first().click();
  await expect(page.getByRole("heading", { name: "Brief: Acts 1:12-26" })).toBeVisible();
});

test("Arc board: one card per block, X of Y locked, and each week row is one link", async ({ page }) => {
  await page.goto("/arc");
  const q1 = page.locator("section[aria-label^='Q1']");
  await expect(q1.getByText("1 of 12 locked")).toBeVisible();
  const row = q1.getByRole("link", { name: /Acts 1:12-26/ });
  await expect(row).toContainText("Brief ready");
  await expect(row).toContainText("Waiting Together");
  await row.click();
  await expect(page.getByRole("heading", { name: "Brief: Acts 1:12-26" })).toBeVisible();
});

test("Block: Draft this block is primary only when the block has no weeks", async ({ page }) => {
  await page.goto("/arc");
  await page.getByRole("link", { name: "Q1" }).click();
  const draft = page.getByRole("button", { name: "Draft this block" });
  await expect(draft).toBeVisible();
  expect(await draft.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(PRIMARY); // Q1 has weeks
  await page.goto("/arc");
  await page.getByRole("link", { name: "Q3" }).click();
  expect(await page.getByRole("button", { name: "Draft this block" }).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(PRIMARY); // Q3 is empty
  // each week row is one link
  await page.goto("/arc");
  await page.getByRole("link", { name: "Q1" }).click();
  await expect(page.getByRole("link", { name: /Acts 1:12-26.*Edit brief/s })).toBeVisible();
});

test("Week view: tracks come first, the brief summary is folded once locked and open before", async ({ page }) => {
  const locked = await weekId(page, "locked");
  await page.goto(`/weeks/${locked}`);
  const tracks = page.getByRole("heading", { name: "Sunday", exact: true });
  const brief = page.locator("details", { has: page.getByRole("heading", { name: "Brief summary" }) });
  await expect(tracks).toBeVisible();
  await expect(brief).toBeVisible();
  await expect(brief).not.toHaveAttribute("open", "");
  const [tY, bY] = [(await tracks.boundingBox())!.y, (await brief.boundingBox())!.y];
  expect(tY).toBeLessThan(bY);
  await brief.locator("summary").click();
  await expect(brief.getByText("Movements")).toBeVisible();

  // an unlocked week has no tracks, so the brief is what the page is for and stays open
  const planned = await weekId(page, "planned");
  await page.goto(`/weeks/${planned}`);
  await expect(page.locator("details", { has: page.getByRole("heading", { name: "Brief summary" }) })).toHaveAttribute("open", "");
});
