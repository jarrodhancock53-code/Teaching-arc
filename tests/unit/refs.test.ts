import { describe, expect, it } from "vitest";
import { canonicalBook, findReferences, formatRef, inBookAndChapterRange, isInside, parseReference, sameRef } from "@/lib/checks/refs";

describe("reference parser", () => {
  it("parses full references", () => {
    expect(formatRef(parseReference("Acts 1:8")!)).toBe("Acts 1:8");
    expect(formatRef(parseReference("Acts 1:1-11")!)).toBe("Acts 1:1-11");
    expect(formatRef(parseReference("1 Corinthians 13:4-7")!)).toBe("1 Corinthians 13:4-7");
    expect(formatRef(parseReference("John 16:7")!)).toBe("John 16:7");
    expect(formatRef(parseReference("Acts 6:8-7:60")!)).toBe("Acts 6:8-7:60");
  });
  it("handles abbreviations and en dashes", () => {
    expect(parseReference("1 Cor 13:4–7")).toMatchObject({ book: "1 Corinthians", startVerse: 4, endVerse: 7 });
    expect(parseReference("Jn 3:16")?.book).toBe("John");
    expect(parseReference("Ps 23:1-6")?.book).toBe("Psalms");
    expect(parseReference("Rom. 8:28")?.book).toBe("Romans");
    expect(canonicalBook("1jn")).toBe("1 John");
  });
  it("rejects things that are not references", () => {
    expect(parseReference("")).toBeNull();
    expect(parseReference("Hezekiah 1:1")).toBeNull();
    expect(parseReference("Acts 1:11-1")).toBeNull();
    expect(parseReference("the first week")).toBeNull();
  });
  it("finds full references in prose", () => {
    const refs = findReferences("Read Acts 1:8 aloud, then compare John 16:7 and 1 Corinthians 13:4-7.");
    expect(refs.map(formatRef)).toEqual(["Acts 1:8", "John 16:7", "1 Corinthians 13:4-7"]);
  });
  it("resolves relative references inside the passage's book", () => {
    const ctx = parseReference("Acts 1:1-11")!;
    const refs = findReferences("He appeared (1:3) and told them to wait (1:4-5). See 1:5, 8.", ctx);
    expect(refs.map(formatRef)).toEqual(["Acts 1:3", "Acts 1:4-5", "Acts 1:5", "Acts 1:8"]);
    expect(refs.every((r) => r.relative)).toBe(true);
  });
  it("does not read clock times or numbers as references", () => {
    const ctx = parseReference("Acts 1:1-11")!;
    expect(findReferences("We meet at 10:30 and there are 5 people.", ctx)).toHaveLength(0);
    expect(findReferences("There is 5 people and am 3 here", null)).toHaveLength(0);
  });
  it("checks containment", () => {
    const p = parseReference("Acts 1:1-11")!;
    expect(isInside(parseReference("Acts 1:3")!, p)).toBe(true);
    expect(isInside(parseReference("Acts 1:12")!, p)).toBe(false);
    expect(inBookAndChapterRange(parseReference("Acts 1:12")!, p)).toBe(true);
    expect(inBookAndChapterRange(parseReference("John 16:7")!, p)).toBe(false);
    expect(sameRef("Acts 1:1–5", "acts 1:1-5")).toBe(true);
  });
});
