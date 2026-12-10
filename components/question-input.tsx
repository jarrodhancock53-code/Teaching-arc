"use client";
import { useState } from "react";
import { Button, Input, Select, Textarea } from "@/components/ui";
import { normOptions, perTrackKeys, selectedTracks, TRACK_LABELS, humanize, type FieldDef, type Question } from "@/lib/modules/engine";
import type { Member } from "@/lib/data/types";

export interface InputCtx {
  answers: Record<string, unknown>;
  members: Member[];
  invite: (name: string, email: string) => Promise<string | null>;
  disabled?: boolean;
  lockedKeys?: string[];
}

type Props = { q: Question; value: unknown; onChange: (v: unknown) => void; ctx: InputCtx };

function PersonPicker({ value, onChange, ctx, id, label }: { value: string | undefined; onChange: (v: string) => void; ctx: InputCtx; id: string; label: string }) {
  const [inviting, setInviting] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  return (
    <div>
      <Select id={id} aria-label={label} disabled={ctx.disabled} value={value ?? ""} onChange={(e) => (e.target.value === "__new" ? setInviting(true) : onChange(e.target.value))}>
        <option value="">Choose a person</option>
        {ctx.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        <option value="__new">Invite someone new…</option>
      </Select>
      {inviting && (
        <div className="mt-2 grid gap-2 rounded-md border border-slate-300 p-3 md:grid-cols-[1fr_1fr_auto]">
          <Input aria-label="Name" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input aria-label="Email" placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button small onClick={async () => {
            const id2 = await ctx.invite(name, email);
            if (!id2) return setErr("Enter a name and a valid email.");
            onChange(id2);
            setInviting(false);
            setName(""); setEmail(""); setErr("");
          }}>Add</Button>
          {err && <p className="text-red-800 md:col-span-3">{err}</p>}
        </div>
      )}
    </div>
  );
}

function Field({ f, value, onChange, ctx, id }: { f: FieldDef; value: unknown; onChange: (v: unknown) => void; ctx: InputCtx; id: string }) {
  const opts = normOptions(f.options);
  if (f.type === "person") return <PersonPicker id={id} label={f.key} value={value as string} onChange={onChange} ctx={ctx} />;
  if (f.type === "person_list") return <PersonList value={(value as string[]) ?? []} onChange={onChange} ctx={ctx} id={id} />;
  if (f.type === "choice") return (
    <Select id={id} aria-label={f.key} disabled={ctx.disabled} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose</option>{opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </Select>
  );
  return <Input id={id} aria-label={f.key} disabled={ctx.disabled} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
}

function PersonList({ value, onChange, ctx, id }: { value: string[]; onChange: (v: string[]) => void; ctx: InputCtx; id: string }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-4">
        {ctx.members.map((m) => (
          <label key={m.id} className="flex min-h-11 items-center gap-2"><input type="checkbox" className="h-5 w-5" disabled={ctx.disabled} checked={value.includes(m.id)} onChange={() => onChange(value.includes(m.id) ? value.filter((x) => x !== m.id) : [...value, m.id])} />{m.name}</label>
        ))}
      </div>
      <PersonPicker id={`${id}-add`} label="Invite" value={undefined} onChange={(v) => !value.includes(v) && onChange([...value, v])} ctx={ctx} />
    </div>
  );
}

export function QuestionInput({ q, value, onChange, ctx }: Props) {
  const id = `q-${q.id}`;
  const opts = normOptions(q.options);
  switch (q.type) {
    case "short":
      return <Input id={id} aria-label={q.text} disabled={ctx.disabled} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
    case "long":
      return <Textarea id={id} aria-label={q.text} disabled={ctx.disabled} rows={4} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
    case "number":
      return <Input id={id} aria-label={q.text} disabled={ctx.disabled} type="number" min={q.min} max={q.max} value={(value as number | undefined) ?? ""} onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))} />;
    case "choice":
      return (
        <fieldset aria-label={q.text} className="space-y-1">
          {opts.map((o) => (
            <label key={o.value} className="flex items-center gap-2"><input type="radio" className="h-5 w-5" name={id} disabled={ctx.disabled} checked={value === o.value} onChange={() => onChange(o.value)} />{o.label}</label>
          ))}
        </fieldset>
      );
    case "multi":
      return (
        <fieldset aria-label={q.text} className="grid gap-1 md:grid-cols-2">
          {opts.map((o) => {
            const cur = (value as string[]) ?? [];
            return <label key={o.value} className="flex min-h-11 items-center gap-2"><input type="checkbox" className="h-5 w-5" disabled={ctx.disabled} checked={cur.includes(o.value)} onChange={() => onChange(cur.includes(o.value) ? cur.filter((x) => x !== o.value) : [...cur, o.value])} />{o.label}</label>;
          })}
        </fieldset>
      );
    case "date_range": {
      const r = (value as { start?: string; end?: string }) ?? {};
      return (
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2">Start <Input aria-label={`${q.text} start`} type="date" disabled={ctx.disabled} value={r.start ?? ""} onChange={(e) => onChange({ ...r, start: e.target.value })} /></label>
          <label className="flex items-center gap-2">End <Input aria-label={`${q.text} end`} type="date" disabled={ctx.disabled} value={r.end ?? ""} onChange={(e) => onChange({ ...r, end: e.target.value })} /></label>
        </div>
      );
    }
    case "list": {
      const rows = (value as Record<string, unknown>[]) ?? [];
      const fields = q.fields ?? [];
      return (
        <div className="space-y-2">
          {rows.map((row, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              {fields.map((f) => <div key={f.key} className="min-w-40 flex-1"><Field f={f} id={`${id}-${i}-${f.key}`} ctx={ctx} value={row[f.key]} onChange={(v) => onChange(rows.map((r, j) => (j === i ? { ...r, [f.key]: v } : r)))} /></div>)}
              {!ctx.disabled && <Button variant="quiet" small onClick={() => onChange(rows.filter((_, j) => j !== i))}>Remove</Button>}
            </div>
          ))}
          {!ctx.disabled && <Button variant="secondary" small onClick={() => onChange([...rows, Object.fromEntries(fields.map((f) => [f.key, ""]))])}>Add a row</Button>}
        </div>
      );
    }
    case "person":
      return <PersonPicker id={id} label={q.text} value={value as string} onChange={onChange} ctx={ctx} />;
    case "person_list":
      return <PersonList id={id} value={(value as string[]) ?? []} onChange={onChange} ctx={ctx} />;
    case "person_multi": {
      if (!q.fields) return <PersonList id={id} value={(value as string[]) ?? []} onChange={onChange} ctx={ctx} />;
      const r = (value as Record<string, unknown>) ?? {};
      // Responsible AI A1 stores owners as a list under "owners"; planning D6 uses its own field keys.
      return (
        <div className="space-y-3">
          {q.fields.map((f) => {
            const key = f.key === "owner" ? "owners" : f.key;
            const fv = f.key === "owner" ? (r.owners as string[] | undefined) ?? [] : r[f.key];
            return (
              <div key={f.key}>
                <p className="mb-1 font-medium">{humanize(f.key)}</p>
                {f.key === "owner" ? <PersonList id={`${id}-${f.key}`} value={fv as string[]} onChange={(v) => onChange({ ...r, [key]: v })} ctx={ctx} /> : <Field f={f} id={`${id}-${f.key}`} ctx={ctx} value={fv} onChange={(v) => onChange({ ...r, [key]: v })} />}
              </div>
            );
          })}
        </div>
      );
    }
    case "short_upload": {
      const r = (value as { text?: string; file_name?: string | null }) ?? {};
      return (
        <div className="space-y-2">
          <Input id={id} aria-label={q.text} disabled={ctx.disabled} value={r.text ?? ""} onChange={(e) => onChange({ ...r, text: e.target.value })} />
          <label className="block">
            <span className="mr-2">Optional upload (only the file name is kept in this prototype):</span>
            <input type="file" disabled={ctx.disabled} aria-label={`${q.text} upload`} onChange={(e) => onChange({ ...r, file_name: e.target.files?.[0]?.name ?? null })} />
          </label>
          {r.file_name && <p className="text-slate-700">Attached: {r.file_name}</p>}
        </div>
      );
    }
    case "per_track": {
      const tracks = selectedTracks(ctx.answers);
      const r = (value as { default?: string; tracks?: Record<string, unknown> }) ?? {};
      const per = r.tracks ?? {};
      const setTrack = (k: string, v: unknown) => onChange({ ...r, tracks: { ...per, [k]: v } });
      if (!tracks.length) return <p className="text-slate-700">Choose ministries in the earlier question first.</p>;
      const item = q.item_type ?? "short";
      return (
        <div className="space-y-3">
          {q.include_default && (
            <div>
              <p className="mb-1 font-medium">Default for the church</p>
              <Select aria-label="Default" disabled={ctx.disabled} value={r.default ?? ""} onChange={(e) => onChange({ ...r, default: e.target.value })}>
                <option value="">Choose</option>{opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            </div>
          )}
          {perTrackKeys(q, ctx.answers).map((t) => {
            const lab = TRACK_LABELS[t] ?? humanize(t);
            const v = per[t];
            return (
              <div key={t} className="grid items-start gap-2 md:grid-cols-[10rem_1fr]">
                <span className="pt-2 font-medium">{lab}</span>
                {item === "choice" ? (
                  <Select aria-label={`${lab}`} disabled={ctx.disabled || !!ctx.lockedKeys?.includes(t)} value={(v as string) ?? ""} onChange={(e) => setTrack(t, e.target.value)}>
                    <option value="">{q.include_default ? "Use the default" : "Choose"}</option>{opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </Select>
                ) : item === "person" ? (
                  <PersonPicker id={`${id}-${t}`} label={lab} value={v as string} onChange={(x) => setTrack(t, x)} ctx={ctx} />
                ) : item === "number" ? (
                  <Input aria-label={lab} type="number" min={0} disabled={ctx.disabled} value={(v as number | undefined) ?? ""} onChange={(e) => setTrack(t, e.target.value === "" ? undefined : Number(e.target.value))} />
                ) : item === "list" ? (
                  <Input aria-label={lab} disabled={ctx.disabled} placeholder="Curriculum name" value={((v as { curriculum?: string }[] | undefined)?.[0]?.curriculum) ?? ""} onChange={(e) => setTrack(t, [{ curriculum: e.target.value, status: "keep" }])} />
                ) : (
                  <Input aria-label={lab} disabled={ctx.disabled} value={(v as string) ?? ""} onChange={(e) => setTrack(t, e.target.value)} />
                )}
              </div>
            );
          })}
        </div>
      );
    }
  }
}
