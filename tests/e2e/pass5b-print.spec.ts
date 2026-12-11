import { test, expect, type Page } from "@playwright/test";

// Pass 5b, PR 1. Print emulation: no chrome, ink on white, status in words and a symbol.
async function open(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  const id = await page.evaluate(() => JSON.parse(localStorage.getItem("teaching-arc:v1")!).tables.weeks.find((w: { status: string }) => w.status === "locked").id);
  return `/weeks/${id}`;
}

test("glance prints clean: no nav, buttons or tinted backgrounds; Print calls window.print", async ({ page }) => {
  const week = await open(page);
  await page.goto(`${week}/glance`);
  await expect(page.getByRole("heading", { name: /Week at a glance/ })).toBeVisible();
  await page.evaluate(() => { (window as unknown as { __printed: number }).__printed = 0; window.print = () => { (window as unknown as { __printed: number }).__printed++; }; });
  await page.getByRole("button", { name: "Print" }).click();
  expect(await page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);

  await page.emulateMedia({ media: "print" });
  await expect(page.locator("header")).toBeHidden();
  await expect(page.getByRole("button", { name: "Print" })).toBeHidden();
  await expect(page.getByRole("navigation")).toBeHidden();
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toMatch(/rgba\(0, 0, 0, 0\)|rgb\(255, 255, 255\)/);
  const font = await page.evaluate(() => getComputedStyle(document.querySelector("main p")!).fontFamily);
  expect(font).toMatch(/Serif/i);
});

test("track draft prints without tabs, sidebar actions or sticky bars", async ({ page }) => {
  const week = await open(page);
  await page.goto(`${week}/tracks/kids`);
  await expect(page.locator("article")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("header")).toBeHidden();
  await expect(page.getByRole("button", { name: "Edit" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Approve this draft" })).toBeHidden();
  await expect(page.locator("article")).toBeVisible();
  // Status is a word plus a symbol, so it survives a black-and-white printer.
  const badge = page.locator("h1 ~ *, main").locator("[data-tone]").first();
  await expect(badge).toBeVisible();
  expect((await badge.textContent())!.trim().length).toBeGreaterThan(2);
  const sym = await badge.evaluate((el) => getComputedStyle(el, "::before").content);
  expect(sym).not.toBe("none");
  expect(sym).not.toBe('""');
});
