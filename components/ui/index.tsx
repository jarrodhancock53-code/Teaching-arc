"use client";
// Minimal shadcn-style primitives (hand-written; no Radix dependency in M0).
import Link from "next/link";
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// Three families: primary (one per screen), secondary, quiet. Danger is secondary in red, so red never shouts louder than the primary.
const variants = {
  primary: "bg-brand-700 text-white no-underline hover:bg-brand-800 disabled:bg-slate-300 disabled:text-slate-600",
  secondary: "border border-slate-400 bg-white text-slate-900 hover:bg-slate-100 disabled:border-slate-300 disabled:text-slate-500",
  quiet: "text-brand-800 hover:bg-brand-50 disabled:text-slate-500",
  danger: "border border-red-700 bg-white text-red-800 hover:bg-red-50 disabled:border-slate-300 disabled:text-slate-500",
};
export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants; small?: boolean }>(
  function Button({ variant = "primary", small, className, ...p }, ref) {
    return (
      <button
        ref={ref}
        type="button"
        {...p}
        className={cx("inline-flex min-h-11 items-center justify-center rounded-md font-medium disabled:cursor-not-allowed", small ? "px-3 text-meta" : "px-4", variants[variant], className)}
      />
    );
  },
);

export function Card({ title, actions, children, className, id }: { title?: ReactNode; actions?: ReactNode; children?: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cx("rounded-lg border border-slate-300 bg-white p-4 md:p-5", className)}>
      {(title || actions) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          {title && <h2 className="text-lg font-semibold">{title}</h2>}
          {actions && <div className="flex gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

// Quiet filled badges. The words carry the meaning; colour only backs them up.
const tones = {
  gray: "bg-slate-200 text-slate-900",
  green: "bg-green-100 text-green-900",
  amber: "bg-amber-100 text-amber-900",
  red: "bg-red-100 text-red-900",
  info: "bg-brand-100 text-brand-900",
};
export function Badge({ tone = "gray", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={cx("inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-medium", tones[tone])}>{children}</span>;
}

const field = "min-h-11 w-full rounded-md border border-slate-500 bg-white px-3 py-2 disabled:bg-slate-100 disabled:text-slate-600";
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} {...p} className={cx(field, className)} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...p }, ref) {
  return <textarea ref={ref} rows={3} {...p} className={cx(field, className)} />;
});
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, ...p }, ref) {
  return <select ref={ref} {...p} className={cx(field, className)} />;
});

export function Label({ htmlFor, children, hint }: { htmlFor?: string; children: ReactNode; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block font-medium">
      {children}
      {hint && <span className="ml-2 font-normal text-slate-700">{hint}</span>}
    </label>
  );
}

export function Notice({ tone = "info", title, children }: { tone?: "info" | "amber" | "red" | "green"; title?: string; children?: ReactNode }) {
  const t = { info: "border-brand-700 bg-brand-50", amber: "border-amber-700 bg-amber-50", red: "border-red-700 bg-red-50", green: "border-green-700 bg-green-50" }[tone];
  return (
    <div role={tone === "red" ? "alert" : "status"} className={cx("rounded-md border-l-4 p-3", t)}>
      {title && <p className="font-semibold">{title}</p>}
      {children}
    </div>
  );
}

export function PageTitle({ children, sub, actions }: { children: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold md:text-2xl">{children}</h1>
        {sub && <p className="mt-1 text-slate-700">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/**
 * A card whose body folds away. Native <details>, so it works from the keyboard and with screen readers.
 * The one-line summary says what is inside, so closing it never hides the verdict. Callers open it by
 * default whenever something inside needs a person's attention.
 */
export function Disclosure({ title, summary, defaultOpen, children, className }: { title: string; summary?: ReactNode; defaultOpen?: boolean; children: ReactNode; className?: string }) {
  return (
    <details open={defaultOpen} className={cx("group rounded-lg border border-slate-300 bg-white", className)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg p-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <h2 className="text-lg font-semibold">{title}</h2>
          {summary && <span className="block text-meta text-slate-700">{summary}</span>}
        </span>
        <svg className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </summary>
      <div className="px-4 pb-4 md:px-5 md:pb-5">{children}</div>
    </details>
  );
}

/**
 * A list row that is one tap target. The whole row is the link, so there is no small link inside it to miss.
 * Rows in one list are separated by a hairline (use `divide-y` on the list), not by a box each.
 */
export function RowLink({ href, children, className, quiet, labelled }: { href: string; children: ReactNode; className?: string; quiet?: boolean; labelled?: boolean }) {
  return (
    <Link href={href} className={cx("flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 no-underline hover:bg-slate-50", quiet ? "text-slate-700" : "text-slate-900", className)}>
      <span className="block min-w-0 flex-1">{children}</span>
      {/* One cue for every row that has no visible action label of its own. */}
      {!labelled && (
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5 shrink-0 text-brand-700" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m7 4 6 6-6 6" /></svg>
      )}
    </Link>
  );
}

/**
 * Shown while a screen's data is on its way, instead of a blank page. Quiet on purpose: grey bars, no spinner,
 * and still for anyone who asks for reduced motion. `label` carries the progress text a screen already has.
 */
export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" aria-busy="true" className="space-y-3 py-2">
      <p className="text-slate-700">{label}</p>
      <div aria-hidden="true" className="space-y-3 motion-safe:animate-pulse">
        <div className="h-7 w-2/3 rounded-md bg-slate-200 md:w-1/3" />
        <div className="h-24 rounded-lg bg-slate-200" />
        <div className="h-24 rounded-lg bg-slate-200" />
      </div>
    </div>
  );
}
