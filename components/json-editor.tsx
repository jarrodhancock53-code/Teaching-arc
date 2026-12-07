"use client";
import { Button, Input, Textarea } from "@/components/ui";

type J = string | number | boolean | null | J[] | { [k: string]: J };
const READONLY = new Set(["track", "mode", "passage"]);

const label = (k: string) => k.replace(/_/g, " ");

/** Edits the draft's JSON fields through form inputs (spec screen 10). */
export function JsonEditor({ value, onChange, path = [] }: { value: J; onChange: (v: J) => void; path?: string[] }) {
  const key = path[path.length - 1] ?? "";
  if (typeof value === "string" || value === null) {
    const long = (value ?? "").length > 70;
    const id = `f-${path.join(".")}`;
    const set = (s: string) => onChange(value === null && s === "" ? null : s);
    return READONLY.has(key) ? (
      <p className="text-slate-700">{String(value)}</p>
    ) : long ? (
      <Textarea id={id} aria-label={path.join(" ")} value={value ?? ""} onChange={(e) => set(e.target.value)} rows={Math.min(8, Math.ceil((value ?? "").length / 80) + 1)} />
    ) : (
      <Input id={id} aria-label={path.join(" ")} value={value ?? ""} onChange={(e) => set(e.target.value)} />
    );
  }
  if (typeof value === "boolean") {
    return (
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5" /> {label(key)}
      </label>
    );
  }
  if (typeof value === "number") return <Input type="number" value={value} onChange={(e) => onChange(Number(e.target.value))} />;
  if (Array.isArray(value)) {
    const sample = value[0];
    const isPrimitive = value.every((v) => typeof v !== "object" || v === null);
    return (
      <div className="space-y-2">
        {value.map((item, i) => (
          <div key={i} className="flex items-start gap-2">
            <div className="flex-1">
              <JsonEditor value={item} path={[...path, String(i + 1)]} onChange={(v) => onChange(value.map((x, j) => (j === i ? v : x)))} />
            </div>
            <Button variant="ghost" small aria-label={`Remove ${label(key)} ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>Remove</Button>
          </div>
        ))}
        <Button
          variant="secondary" small
          onClick={() => onChange([...value, isPrimitive ? "" : sample && typeof sample === "object" && !Array.isArray(sample) ? Object.fromEntries(Object.entries(sample).map(([k, v]) => [k, typeof v === "string" ? "" : Array.isArray(v) ? [] : typeof v === "boolean" ? false : v])) : ""])}
        >
          Add to {label(key || "list")}
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {Object.entries(value).map(([k, v]) => (
        <div key={k} className={typeof v === "object" && v !== null ? "rounded-md border border-slate-300 p-3" : ""}>
          {!(typeof v === "boolean") && <p className="mb-1 font-medium capitalize">{label(k)}</p>}
          <JsonEditor value={v} path={[...path, k]} onChange={(nv) => onChange({ ...value, [k]: nv })} />
        </div>
      ))}
    </div>
  );
}
