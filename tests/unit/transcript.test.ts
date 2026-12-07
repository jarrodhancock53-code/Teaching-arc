import { describe, expect, it } from "vitest";
import { chunkTranscript, mergeExtractions, normalizeTranscript } from "@/lib/modules/transcript";
import type { TranscriptResult } from "@/lib/schemas/ai";

const ans = (id: string, o: Partial<TranscriptResult["answers"][number]> = {}): TranscriptResult["answers"][number] => ({ id, status: "decided", proposed_answer: "x", confidence: "stated", quotes: [{ text: "q", speaker: "s", timestamp: "t" }], dissent: "", notes: "", ...o });
const res = (answers: TranscriptResult["answers"], excluded: { location: string; reason: string }[] = []): TranscriptResult => ({ module: "planning", answers, excluded_segments: excluded, summary: { decided: 0, open: 0, dissent: 0, not_discussed: 0 } });

describe("transcript merge rules", () => {
  it("the latest stated answer wins", () => {
    const m = mergeExtractions([res([ans("D2", { proposed_answer: "Acts" })]), res([ans("D2", { proposed_answer: "Luke" })])]);
    expect(m.answers[0].proposed_answer).toBe("Luke");
  });
  it("a stated answer beats a later inferred one", () => {
    const m = mergeExtractions([res([ans("D2", { proposed_answer: "Acts" })]), res([ans("D2", { proposed_answer: "Luke", confidence: "inferred", status: "needs_review" })])]);
    expect(m.answers[0].proposed_answer).toBe("Acts");
  });
  it("otherwise the latest inferred answer wins", () => {
    const m = mergeExtractions([res([ans("D2", { proposed_answer: "A", confidence: "inferred" })]), res([ans("D2", { proposed_answer: "B", confidence: "inferred" })])]);
    expect(m.answers[0].proposed_answer).toBe("B");
  });
  it("keeps all dissent from every chunk, without repeats", () => {
    const m = mergeExtractions([res([ans("D2", { dissent: "Sam objects" })]), res([ans("D2", { dissent: "Kim objects" })]), res([ans("D2", { dissent: "Sam objects" })])]);
    expect(m.answers[0].dissent).toBe("Sam objects | Kim objects");
  });
  it("concatenates excluded segments", () => {
    const m = mergeExtractions([res([], [{ location: "a", reason: "r1" }]), res([], [{ location: "b", reason: "r2" }])]);
    expect(m.excluded_segments).toHaveLength(2);
  });
  it("with no value anywhere, keeps open and dissent statuses and never invents an answer", () => {
    const m = mergeExtractions([res([ans("D3", { status: "open", proposed_answer: null, confidence: "inferred" })]), res([ans("D3", { status: "not_discussed", proposed_answer: null, confidence: "inferred" })]), res([ans("D4", { status: "dissent", proposed_answer: null, dissent: "no" })])]);
    expect(m.answers.find((a) => a.id === "D3")).toMatchObject({ status: "open", proposed_answer: null });
    expect(m.answers.find((a) => a.id === "D4")).toMatchObject({ status: "dissent", proposed_answer: null });
  });
});

describe("transcript normalizing and chunking", () => {
  it("turns WebVTT into timestamped speaker lines", () => {
    const vtt = "WEBVTT\n\n1\n00:00:01.000 --> 00:00:04.000\n<v Pat>Decision D2: Acts.</v>\n\n2\n00:00:05.000 --> 00:00:06.000\nOpen D3: later.";
    expect(normalizeTranscript(vtt, "m.vtt")).toBe("[00:00:01] Pat: Decision D2: Acts.\n[00:00:05] Open D3: later.");
  });
  it("leaves plain text alone", () => expect(normalizeTranscript("Pat: hello\r\nAlex: hi")).toBe("Pat: hello\nAlex: hi"));
  it("keeps short transcripts whole", () => expect(chunkTranscript("a\nb")).toEqual(["a\nb"]));
  it("chunks on line boundaries with overlap", () => {
    const lines = Array.from({ length: 200 }, (_, i) => `Speaker ${i % 3}: ${"word ".repeat(20).trim()} (${i})`);
    const chunks = chunkTranscript(lines.join("\n"), 250, 25); // ~1000 char chunks, ~100 char overlap
    expect(chunks.length).toBeGreaterThan(3);
    for (const c of chunks) expect(c.length).toBeLessThan(1300);
    for (const c of chunks) for (const l of c.split("\n")) expect(lines).toContain(l); // never splits a line
    // overlap: each chunk starts with the end of the previous one
    const firstLineOfSecond = chunks[1].split("\n")[0];
    expect(chunks[0].split("\n")).toContain(firstLineOfSecond);
    // nothing is lost
    const seen = new Set(chunks.flatMap((c) => c.split("\n")));
    for (const l of lines) expect(seen.has(l)).toBe(true);
  });
});
