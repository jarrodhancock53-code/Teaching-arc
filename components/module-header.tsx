"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge, PageTitle, cx } from "@/components/ui";
import type { ModuleRun } from "@/lib/data/types";

export const MODULE_TITLES: Record<string, string> = { planning: "Planning the Teaching Year", responsible_ai: "Responsible AI in the Church" };

export function ModuleHeader({ module, run, sub }: { module: string; run: ModuleRun | null; sub?: string }) {
  const path = usePathname();
  const tabs = [
    { href: `/modules/${module}`, label: "Questions" },
    { href: `/modules/${module}/transcript`, label: "From a transcript" },
    { href: `/modules/${module}/output`, label: "Documents" },
  ];
  return (
    <>
      <div className="mb-3 flex gap-2">
        {Object.entries(MODULE_TITLES).map(([k, t]) => (
          <Link key={k} href={`/modules/${k}`} className={cx("inline-flex min-h-11 items-center rounded-md border px-3 no-underline", k === module ? "border-brand-700 bg-brand-700 text-white" : "border-slate-500 bg-transparent")}>{t}</Link>
        ))}
      </div>
      <PageTitle sub={sub} actions={run ? <Badge tone={run.status === "adopted" ? "green" : "amber"}>{run.status.replace("_", " ")}</Badge> : <Badge>not started</Badge>}>{MODULE_TITLES[module]}</PageTitle>
      <nav aria-label="Module steps" className="mb-5 flex gap-4 border-b border-slate-300">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} className={cx("-mb-px inline-flex min-h-11 items-center border-b-2 px-1 no-underline", path === t.href ? "border-brand-700 font-semibold" : "border-transparent")}>{t.label}</Link>
        ))}
      </nav>
    </>
  );
}
