"use client";
// Minimal shadcn-style primitives (hand-written; no Radix dependency in M0).
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const variants = {
  primary: "bg-slate-900 text-white hover:bg-slate-700 disabled:bg-slate-400",
  secondary: "bg-white text-slate-900 border border-slate-500 hover:bg-slate-100 disabled:text-slate-400 disabled:border-slate-300",
  danger: "bg-red-800 text-white hover:bg-red-700 disabled:bg-red-300",
  ghost: "text-slate-900 hover:bg-slate-200 disabled:text-slate-400",
};
export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants; small?: boolean }>(
  function Button({ variant = "primary", small, className, ...p }, ref) {
    return (
      <button
        ref={ref}
        type="button"
        {...p}
        className={cx("inline-flex items-center justify-center rounded-md font-medium disabled:cursor-not-allowed", small ? "px-3 py-1 text-[0.95rem]" : "px-4 py-2", variants[variant], className)}
      />
    );
  },
);

export function Card({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-lg border border-slate-300 bg-white p-5", className)}>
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

const tones = {
  gray: "bg-slate-200 text-slate-900",
  green: "bg-green-100 text-green-900 border border-green-700",
  amber: "bg-amber-100 text-amber-900 border border-amber-700",
  red: "bg-red-100 text-red-900 border border-red-700",
  blue: "bg-blue-100 text-blue-900 border border-blue-700",
};
export function Badge({ tone = "gray", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={cx("inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-medium", tones[tone])}>{children}</span>;
}

const field = "w-full rounded-md border border-slate-500 bg-white px-3 py-2 disabled:bg-slate-100 disabled:text-slate-600";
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

export function Notice({ tone = "blue", title, children }: { tone?: "blue" | "amber" | "red" | "green"; title?: string; children?: ReactNode }) {
  const t = { blue: "border-blue-700 bg-blue-50", amber: "border-amber-700 bg-amber-50", red: "border-red-700 bg-red-50", green: "border-green-700 bg-green-50" }[tone];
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
        <h1 className="text-2xl font-semibold">{children}</h1>
        {sub && <p className="mt-1 text-slate-700">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
