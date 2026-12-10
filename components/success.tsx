"use client";
import Link from "next/link";
import type { Draft } from "@/lib/data/types";

const WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six"];
export const countWord = (n: number) => WORDS[n] ?? String(n);

/** True when every track that should have a draft has a current draft and a person approved all of them. */
export function allTracksApproved(live: Draft[], expected: number): boolean {
  return expected > 0 && live.length >= expected && live.every((d) => d.status === "approved");
}

/** Success state 2. Calm and short: what is true now, and the one next step. No other celebration anywhere. */
export function AllApproved({ count, href = "/arc", next = "Back to the Arc board" }: { count: number; href?: string; next?: string }) {
  return (
    <section aria-label="All approved" role="status" className="mb-4 rounded-md border-l-4 border-green-700 bg-green-50 p-3">
      <p className="font-semibold text-green-900">All {countWord(count).toLowerCase()} tracks approved</p>
      <p className="mt-1">Every draft for this week has a person&apos;s approval. <Link href={href} className="font-medium">{next}</Link>.</p>
    </section>
  );
}
