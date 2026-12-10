"use client";
import type { ReactNode } from "react";
import { Notice } from "@/components/ui";

/** Shows children only when `allowed`; otherwise explains why (screens are hidden or read-only per role). */
export function Guard({ allowed, children, who }: { allowed: boolean; children: ReactNode; who: string }) {
  if (allowed) return <>{children}</>;
  return (
    <Notice tone="amber" title="You can't open this screen as the selected member.">
      <p>This screen is for {who}. Use the member switcher in the header to act as someone else.</p>
    </Notice>
  );
}

export function ReadOnlyNote({ children }: { children: ReactNode }) {
  return (
    <Notice tone="info">
      <p>{children}</p>
    </Notice>
  );
}
