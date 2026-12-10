import { expect, test } from "@playwright/test";

const doc = (page: import("@playwright/test").Page) => page.evaluate(() => JSON.parse(localStorage.getItem("teaching-arc:v1")!));

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
});

test("the church's name is in the header, and the fonts are the self-hosted pair", async ({ page }) => {
  await expect(page.getByRole("banner").getByRole("link", { name: "Sample Church" })).toBeVisible();
  const fam = await page.getByRole("heading", { name: "Home" }).evaluate((el) => getComputedStyle(el).fontFamily);
  expect(fam).toContain("Source Serif 4 Variable");
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain("Source Sans 3 Variable");
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family));
  expect(loaded.join(" ")).toContain("Source Serif 4 Variable");
  // nothing is fetched from Google
  const external = await page.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => /fonts\.(googleapis|gstatic)\.com/.test(n)));
  expect(external).toEqual([]);
});

test("every screen has a title in the browser tab", async ({ page }) => {
  const d = await doc(page);
  const locked = d.tables.weeks.find((w: { status: string }) => w.status === "locked");
  const planned = d.tables.weeks.find((w: { status: string }) => w.status === "planned");
  const block = d.tables.blocks[0];
  const routes: [string, RegExp][] = [
    ["/", /^Home · Teaching Arc$/],
    ["/arc", /^Arc board · Teaching Arc$/],
    [`/arc/blocks/${block.id}`, /· Teaching Arc$/],
    [`/weeks/${planned.id}/brief`, /^Brief: .+ · Teaching Arc$/],
    [`/weeks/${locked.id}`, /^Acts 1:1-11 · Teaching Arc$/],
    [`/weeks/${locked.id}/glance`, /^Week at a glance: .+ · Teaching Arc$/],
    [`/weeks/${locked.id}/tracks/kids`, /^Kids: Acts 1:1-11 · Teaching Arc$/],
    ["/modules/responsible_ai", /^Responsible AI in the Church · Teaching Arc$/],
    ["/settings", /^Settings · Teaching Arc$/],
    ["/setup", /^Church setup · Teaching Arc$/],
  ];
  for (const [path, re] of routes) {
    await page.goto(path);
    await expect.poll(() => page.title(), { message: path }).toMatch(re);
  }
});

test.describe("phone header", () => {
  test.use({ viewport: { width: 390, height: 800 } });
  test("the bell with its unread count stays next to Menu", async ({ page }) => {
    const bell = page.getByRole("button", { name: "Notifications" });
    const menu = page.getByRole("button", { name: "Menu" });
    await expect(bell).toBeVisible();
    await expect(bell).toContainText(/\d+/);
    const [b, m] = [await bell.boundingBox(), await menu.boundingBox()];
    expect(Math.abs(b!.y - m!.y)).toBeLessThan(12);
    expect(m!.x - (b!.x + b!.width)).toBeLessThan(24);
    await expect(page.getByText(/^Acting as Pastor Pat$/)).toBeVisible();
  });
});

test("safety: a flag, needs changes and a failed check are louder than body text", async ({ page }) => {
  const d = await doc(page);
  const week = d.tables.weeks.find((w: { status: string }) => w.status === "locked");
  const kids = d.tables.tracks.find((t: { key: string }) => t.key === "kids");
  await page.evaluate(({ wid, tid }) => {
    const x = JSON.parse(localStorage.getItem("teaching-arc:v1")!);
    const dr = x.tables.drafts.find((q: { week_id: string; track_id: string; status: string }) => q.week_id === wid && q.track_id === tid && q.status !== "stale");
    dr.auto_checks[0] = { ...dr.auto_checks[0], ok: false, severity: "fail", detail: "Acts 9:1 is outside Acts 1:1-11." };
    dr.status = "needs_changes";
    if (dr.review) dr.review.overall = "needs_changes";
    localStorage.setItem("teaching-arc:v1", JSON.stringify(x));
  }, { wid: week.id, tid: kids.id });
  await page.goto(`/weeks/${week.id}/tracks/kids`);
  const body = await page.locator("article p.list-item").first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));

  // the faithfulness flag: full label, bigger than body text, bold, in the status colour, with a mark
  const flag = page.getByRole("note").filter({ hasText: "faithfulness: flag" });
  await expect(flag).toBeVisible();
  const label = flag.locator("p").first();
  const st = await label.evaluate((el) => ({ size: parseFloat(getComputedStyle(el).fontSize), weight: Number(getComputedStyle(el).fontWeight), color: getComputedStyle(el).color }));
  expect(st.size).toBeGreaterThan(body);
  expect(st.weight).toBeGreaterThanOrEqual(700);
  expect(st.color).not.toBe(await page.locator("article p.list-item").first().evaluate((el) => getComputedStyle(el).color));

  // a failed automated check: its own notice with the full label, in red
  const failed = page.getByRole("alert").filter({ hasText: "Automated check failed" });
  await expect(failed).toContainText("Acts 9:1 is outside Acts 1:1-11.");
  expect(await failed.locator("p").first().evaluate((el) => Number(getComputedStyle(el).fontWeight))).toBeGreaterThanOrEqual(700);
  // needs changes: the status says it in words, in the red tone
  await expect(page.getByText("Needs changes", { exact: true }).first()).toBeVisible();
});
