"use client";
import { useState } from "react";
import { useApp, useQuery } from "@/lib/data/provider";
import { Badge, Button, Card, Disclosure, Input, Label, Notice } from "@/components/ui";
import { audit } from "@/lib/notify/notify";
import type { Member, Role } from "@/lib/data/types";

const ROLES: Role[] = ["admin", "planner", "track_owner", "viewer"];

function Wrap({ fold, count, children }: { fold?: boolean; count: number; children: React.ReactNode }) {
  return fold ? <Disclosure title="Members and roles" defaultOpen summary={`${count} ${count === 1 ? "person" : "people"}`}>{children}</Disclosure> : <Card title="Members and roles">{children}</Card>;
}

export function MembersEditor({ fold }: { fold?: boolean } = {}) {
  const { me, store, church } = useApp();
  const { data: members } = useQuery((s) => s.list("members"));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [roles, setRoles] = useState<Role[]>(["viewer"]);
  const [err, setErr] = useState("");
  if (!members || !me || !church) return null;

  const toggle = async (m: Member, role: Role) => {
    const next = m.roles.includes(role) ? m.roles.filter((r) => r !== role) : [...m.roles, role];
    // The church always keeps at least one admin.
    if (role === "admin" && !next.includes("admin") && members.filter((x) => x.roles.includes("admin")).length <= 1) {
      setErr("The church needs at least one admin.");
      return;
    }
    setErr("");
    await store.update("members", m.id, { roles: next });
    await audit(store, church.id, me.id, "member.roles", "member", m.id, { from: m.roles, to: next });
  };
  const setLock = async (m: Member, v: boolean) => {
    await store.update("members", m.id, { lock_authority: v });
    await audit(store, church.id, me.id, "member.lock_authority", "member", m.id, { to: v });
  };
  const invite = async () => {
    if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email)) return setErr("Enter a name and a valid email.");
    if (members.some((m) => m.email.toLowerCase() === email.toLowerCase())) return setErr("That email is already a member.");
    setErr("");
    const m = await store.insert("members", { church_id: church.id, clerk_user_id: null, email: email.trim(), name: name.trim(), roles, lock_authority: false, invited_at: new Date().toISOString(), joined_at: null });
    await audit(store, church.id, me.id, "member.invite", "member", m.id, { email: m.email, roles });
    setName("");
    setEmail("");
    setRoles(["viewer"]);
  };

  return (
    <Wrap fold={fold} count={members.length}>
      <p className="mb-3 text-slate-700">In this prototype an invite adds the person to the member switcher; no email is sent. Members are never deleted here.</p>
      {err && <div className="mb-3"><Notice tone="red">{err}</Notice></div>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left">
          <thead><tr className="border-b border-slate-300"><th className="py-2 pr-3">Name</th><th className="pr-3">Email</th><th className="pr-3">Roles</th><th>Lock authority</th></tr></thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id} className="border-b border-slate-200 align-top">
                <td className="py-2 pr-3">{m.name} {!m.joined_at && <Badge tone="amber">invited</Badge>}</td>
                <td className="pr-3">{m.email}</td>
                <td className="min-w-[19rem] pr-3">
                  <div className="flex flex-wrap gap-x-4">
                    {ROLES.map((r) => (
                      <label key={r} className="flex min-h-11 items-center gap-1"><input type="checkbox" className="h-5 w-5" aria-label={`${m.name} ${r.replace("_", " ")}`} checked={m.roles.includes(r)} onChange={() => toggle(m, r)} />{r.replace("_", " ")}</label>
                    ))}
                  </div>
                </td>
                <td><label className="flex min-h-11 min-w-11 items-center"><input type="checkbox" className="h-5 w-5" aria-label={`${m.name} lock authority`} checked={m.lock_authority} onChange={(e) => setLock(m, e.target.checked)} /></label></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-5 rounded-md border border-slate-300 p-3">
        <h3 className="mb-2 font-semibold">Invite someone</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <div><Label htmlFor="inv-name">Name</Label><Input id="inv-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><Label htmlFor="inv-email">Email</Label><Input id="inv-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        </div>
        <div className="mt-3 flex flex-wrap gap-4">
          {ROLES.map((r) => (
            <label key={r} className="flex min-h-11 items-center gap-2"><input type="checkbox" className="h-5 w-5" aria-label={`Invite as ${r.replace("_", " ")}`} checked={roles.includes(r)} onChange={() => setRoles((cur) => (cur.includes(r) ? cur.filter((x) => x !== r) : [...cur, r]))} />{r.replace("_", " ")}</label>
          ))}
        </div>
        <Button className="mt-3" onClick={invite}>Send invite</Button>
      </div>
    </Wrap>
  );
}
