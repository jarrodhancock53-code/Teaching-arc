import { describe, expect, it } from "vitest";
import { BrowserStore, MemoryStorage, STORAGE_KEY } from "@/lib/data/browser-store";
import { buildSeed } from "@/lib/data/seed";
import { checkRate, cookieValid, gateToken, passwordMatches, resetRateLimits } from "@/lib/gate";
import { content, freshEnv } from "./helpers";
import { hardFails } from "@/lib/checks/checks";

describe("seed data", () => {
  it("matches section 0.6", async () => {
    const { store } = await freshEnv();
    const [church] = await store.list("churches");
    expect(church.name).toBe("Sample Church");
    expect(church.profile.tradition).toBe("Global Methodist");
    const members = await store.list("members");
    expect(members.map((m) => m.name)).toHaveLength(6);
    const pastor = members.find((m) => m.name.includes("Pastor"))!;
    expect(pastor).toMatchObject({ lock_authority: true });
    expect(pastor.roles).toEqual(expect.arrayContaining(["admin", "planner", "track_owner"]));
    expect(members.find((m) => m.name.includes("Elder"))!.roles).toEqual(["viewer"]);
    const tracks = await store.list("tracks");
    expect(tracks.map((t) => t.key)).toEqual(["sunday", "kids", "students", "groups"]);
    expect(tracks.find((t) => t.key === "sunday")!.sermon_mode).toBe("outline");
    const [arc] = await store.list("arcs");
    expect(arc.interruptions).toEqual([{ date: "2027-03-28", reason: "Easter" }]);
    const blocks = await store.list("blocks");
    expect(blocks).toHaveLength(4);
    expect(blocks[0]).toMatchObject({ name: "Q1: The Spirit Comes", start_date: "2027-01-03", end_date: "2027-03-21" });
    const runs = await store.list("module_runs");
    expect(runs.map((r) => r.status)).toEqual(["adopted", "adopted"]);
    const weeks = (await store.list("weeks")).sort((a, b) => a.date.localeCompare(b.date));
    expect(weeks.map((w) => w.status).slice(0, 4)).toEqual(["locked", "brief_ready", "planned", "planned"]);
    expect(weeks[2].big_idea).not.toBe("");
    const drafts = (await store.list("drafts")).filter((d) => d.week_id === weeks[0].id);
    expect(drafts).toHaveLength(4);
    expect(drafts.every((d) => d.status === "in_review")).toBe(true);
    expect(drafts.every((d) => hardFails(d.auto_checks!).length === 0)).toBe(true);
    expect(await store.list("week_alignments")).toHaveLength(1);
  });
});

describe("BrowserStore", () => {
  it("is async, persists in one JSON document and notifies subscribers", async () => {
    const storage = new MemoryStorage();
    const store = new BrowserStore(storage, async () => buildSeed(content));
    let n = 0;
    store.subscribe(() => n++);
    const [church] = await store.list("churches");
    await store.update("churches", church.id, { name: "Renamed" });
    expect(n).toBe(1);
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!).tables.churches[0].name).toBe("Renamed");
    // a second instance over the same storage (another tab) sees the change
    const other = new BrowserStore(storage, async () => buildSeed(content));
    expect((await other.list("churches"))[0].name).toBe("Renamed");
  });
  it("reset, export and import work", async () => {
    const { store } = await freshEnv();
    const [church] = await store.list("churches");
    await store.update("churches", church.id, { name: "Changed" });
    const exported = await store.exportData();
    await store.resetToSeed();
    expect((await store.list("churches"))[0].name).toBe("Sample Church");
    await store.importData(exported);
    expect((await store.list("churches"))[0].name).toBe("Changed");
    // the export loads into a fresh store (laptop to hosted link)
    const other = new BrowserStore(new MemoryStorage(), async () => buildSeed(content));
    await other.importData(exported);
    expect((await other.list("members"))).toHaveLength(6);
  });
  it("refuses files that are not exports", async () => {
    const { store } = await freshEnv();
    await expect(store.importData("not json")).rejects.toThrow(/valid JSON/);
    await expect(store.importData('{"hello":1}')).rejects.toThrow(/not a Teaching Arc export/);
    expect((await store.list("churches"))[0].name).toBe("Sample Church"); // untouched
  });
  it("acting member is stored with the data", async () => {
    const { store, member } = await freshEnv();
    const kim = await member("Kids");
    await store.setActingMemberId(kim.id);
    expect(await store.getActingMemberId()).toBe(kim.id);
  });
});

describe("site gate and AI rate limit", () => {
  it("password and cookie checks", () => {
    process.env.SITE_PASSWORD = "open sesame";
    expect(passwordMatches("open sesame")).toBe(true);
    expect(passwordMatches("nope")).toBe(false);
    expect(cookieValid(gateToken())).toBe(true);
    expect(cookieValid("forged")).toBe(false);
    expect(cookieValid(undefined)).toBe(false);
    delete process.env.SITE_PASSWORD;
  });
  it("enforces the hourly limit per IP and resets after an hour", () => {
    process.env.AI_HOURLY_LIMIT = "3";
    resetRateLimits();
    const t0 = 1_000_000;
    expect([1, 2, 3].map(() => checkRate("1.1.1.1", t0).ok)).toEqual([true, true, true]);
    const blocked = checkRate("1.1.1.1", t0 + 1000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(3500);
    expect(checkRate("2.2.2.2", t0).ok).toBe(true); // another IP is unaffected
    expect(checkRate("1.1.1.1", t0 + 3600_001).ok).toBe(true);
    delete process.env.AI_HOURLY_LIMIT;
    resetRateLimits();
  });
});
