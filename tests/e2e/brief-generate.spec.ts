import { test, expect, type Page } from "@playwright/test";
import { actAs } from "./helpers";

const weekId = (page: Page, status: string) =>
  page.evaluate((st) => JSON.parse(localStorage.getItem("teaching-arc:v1")!).tables.weeks.find((w: { status: string; passage: string }) => w.status === st && w.passage).id as string, status);

test("Generate brief fills the empty parts, keeps what a person wrote, and is ready to lock", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  const id = await weekId(page, "planned");
  // Reach it the way a planner would: from the Arc board, click the week.
  await page.goto("/arc");
  await page.getByRole("link", { name: /Acts 2:1-13/ }).first().click();
  await expect(page).toHaveURL(new RegExp(`/weeks/${id}/brief`));
  await page.locator("#big").fill("My own big idea.");
  await page.getByRole("button", { name: "Generate brief" }).click();
  const note = page.getByText(/Filled in: .*movements/);
  await expect(note).toBeVisible();
  await expect(page.getByText(/Left as written: big idea/)).toBeVisible();
  await expect(page.getByText(/For the preacher: Mock mode/)).toBeVisible();
  // What the person wrote stays; the rest is filled and the lock gate is satisfied.
  await expect(page.locator("#big")).toHaveValue("My own big idea.");
  await expect(page.locator("#gm")).toHaveValue(/\[MOCK\]/);
  await expect(page.locator("#mc0")).toHaveValue("The Spirit fills them and they speak in other languages."); // the seeded movement is kept
  await expect(page.locator("#mc1")).toHaveValue(/\[MOCK\]/);
  await expect(page.getByText("Meets the brief standard")).toBeVisible();
  await expect(page.getByRole("button", { name: "Lock this week" })).toBeEnabled();
  // Nothing left to fill: the second press says so and changes nothing.
  await page.getByRole("button", { name: "Generate brief" }).click();
  await expect(page.getByText(/Nothing to fill in/)).toBeVisible();
});

test("Generate brief is not offered on a locked week or to a track owner who is not a planner", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  const locked = await weekId(page, "locked");
  const planned = await weekId(page, "planned");
  await page.goto(`/weeks/${locked}/brief`);
  await expect(page.getByRole("heading", { name: /^Brief:/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Generate brief" })).toHaveCount(0);
  await actAs(page, "Kids lead Kim");
  await page.goto(`/weeks/${planned}/brief`);
  await expect(page.getByRole("heading", { name: /^Brief:/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Generate brief" })).toHaveCount(0);
});
