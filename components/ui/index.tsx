"use client";
// Minimal shadcn-style primitives (hand-written; no Radix dependency in M0).
import Link from "next/link";
import { forwardRef, useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// Three families: primary (one per screen), secondary, quiet. Danger is secondary in red, so red never shouts louder than the primary.
const variants = {
  primary: "bg-brand-700 text-white no-underline hover:bg-brand-800 disabled:bg-slate-300 disabled:text-slate-600",
  secondary: "border border-slate-500 bg-transparent text-brand-700 hover:bg-brand-50 disabled:border-slate-300 disabled:text-slate-500",
  quiet: "text-brand-800 hover:bg-brand-50 disabled:text-slate-500",
  danger: "border border-red-800 bg-transparent text-red-800 hover:bg-red-50 disabled:border-slate-300 disabled:text-slate-500",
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

/**
 * A section. By default it is not a box: a hairline above, a serif heading, and space. `object` is for something that
 * is a real thing in the church's work (a track draft); `panel` is an object that carries the one action on the screen.
 */
export function Card({ title, actions, children, className, id, object, panel }: { title?: ReactNode; actions?: ReactNode; children?: ReactNode; className?: string; id?: string; object?: boolean; panel?: boolean }) {
  return (
    <section id={id} className={cx(object || panel ? "rounded-lg border border-slate-300 bg-leaf p-4 md:p-5" : "border-t border-slate-300 pt-4", panel && "border-t-[3px] border-t-brand-700", className)}>
      {(title || actions) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          {title && <h2 className="text-lg font-semibold md:text-xl">{title}</h2>}
          {actions && <div className="flex gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

// Status: a dot, the words, and a quiet tint. The words carry the meaning; colour only backs them up.
// Red is the one that must not be missed, so it is bold and ringed.
const tones = {
  gray: "font-semibold bg-slate-200 text-slate-800",
  green: "font-semibold bg-green-100 text-green-800",
  amber: "font-semibold bg-amber-100 text-amber-900",
  red: "bg-red-100 text-red-800 font-bold ring-1 ring-red-800/50",
  info: "font-semibold bg-brand-100 text-brand-700",
};
export function Badge({ tone = "gray", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span data-tone={tone} className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-meta before:h-2 before:w-2 before:shrink-0 before:rounded-full before:bg-current before:content-['']", tones[tone])}>{children}</span>;
}

const field = "min-h-11 w-full rounded-md border border-slate-500 bg-leaf px-3 py-2 disabled:bg-slate-100 disabled:text-slate-600";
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

/**
 * A note: ruled above and below, no stripe and no box. Amber and red notes are the ones that need a person, so they
 * carry a tint, a heavier rule and a bold title in the status colour. Blue and green stay quiet.
 */
export function Notice({ tone = "info", title, children }: { tone?: "info" | "amber" | "red" | "green"; title?: string; children?: ReactNode }) {
  const t = {
    info: "border-y border-brand-700/60 py-3",
    green: "border-y border-green-700 py-3",
    amber: "border-y-2 border-amber-700 bg-amber-50 px-3 py-3",
    red: "border-y-2 border-red-800 bg-red-50 px-3 py-3",
  }[tone];
  const c = { info: "text-brand-800", green: "text-green-800", amber: "text-amber-900", red: "text-red-800" }[tone];
  return (
    <div role={tone === "red" ? "alert" : "status"} className={cx(t)}>
      {title && <p className={cx("text-[1.0625rem]", c, tone === "red" || tone === "amber" ? "font-bold" : "font-semibold")}>{title}</p>}
      {children}
    </div>
  );
}

export function PageTitle({ children, sub, actions }: { children: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  const h = useRef<HTMLHeadingElement>(null);
  // Every screen's browser tab names the screen: the heading text, then the product.
  useEffect(() => {
    const t = h.current?.textContent?.trim();
    if (t) document.title = `${t} \u00b7 Teaching Arc`;
  });
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 ref={h} className="text-[1.65rem] font-semibold leading-tight tracking-tight md:text-4xl">{children}</h1>
        {sub && <p className="mt-1.5 text-slate-700">{sub}</p>}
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
    <details open={defaultOpen} className={cx("group border-t border-slate-300", className)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <h2 className="text-lg font-semibold">{title}</h2>
          {summary && <span className="block text-meta text-slate-700">{summary}</span>}
        </span>
        <svg className="h-5 w-5 shrink-0 text-slate-700 transition-transform group-open:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}

/**
 * A list row that is one tap target. The whole row is the link, so there is no small link inside it to miss.
 * Rows in one list are separated by a hairline (use `divide-y` on the list), not by a box each.
 */
export function RowLink({ href, children, className, quiet, labelled }: { href: string; children: ReactNode; className?: string; quiet?: boolean; labelled?: boolean }) {
  return (
    <Link href={href} className={cx("flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 no-underline hover:bg-slate-100", quiet ? "text-slate-700" : "text-slate-900", className)}>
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
