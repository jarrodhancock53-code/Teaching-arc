"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useApp, useQuery } from "@/lib/data/provider";
import { can, isAdmin, ownsAnyTrack } from "@/lib/auth/can";
import { Badge, Button, cx } from "@/components/ui";

export function Shell({ children }: { children: React.ReactNode }) {
  const { me, members, setActing, status, tracks, store } = useApp();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const { data: notes } = useQuery(async (s) => (me ? (await s.list("notifications", { member_id: me.id })).sort((a, b) => b.created_at.localeCompare(a.created_at)) : []), [me?.id]);
  const unread = (notes ?? []).filter((n) => !n.read_at).length;

  const links: { href: string; label: string; show: boolean }[] = [
    { href: "/", label: "Home", show: true },
    { href: "/arc", label: "Arc", show: true },
    { href: "/modules/responsible_ai", label: "Modules", show: can.runModules(me) },
    { href: "/settings", label: "Settings", show: can.editSettings(me) },
    { href: "/setup", label: "Setup", show: can.setup(me) },
  ];
  void ownsAnyTrack;
  void isAdmin;

  async function markRead() {
    for (const n of notes ?? []) if (!n.read_at) await store.update("notifications", n.id, { read_at: new Date().toISOString() });
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-300 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
          <Link href="/" className="text-xl font-semibold no-underline">Teaching Arc</Link>
          <nav aria-label="Main" className="flex flex-wrap gap-1">
            {links.filter((l) => l.show).map((l) => (
              <Link key={l.href} href={l.href} className={cx("rounded px-3 py-1 no-underline hover:bg-slate-200", (l.href === "/" ? path === "/" : path.startsWith(l.href.split("/").slice(0, 2).join("/"))) && "bg-slate-200 font-semibold")}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <div className="relative">
              <Button variant="secondary" small aria-label="Notifications" onClick={() => setOpen((o) => !o)}>
                Notifications{unread > 0 && <span className="ml-2 rounded-full bg-red-800 px-2 text-sm text-white">{unread}</span>}
              </Button>
              {open && (
                <div className="absolute right-0 z-20 mt-2 w-96 max-w-[90vw] rounded-lg border border-slate-400 bg-white p-3 shadow-lg">
                  <div className="mb-2 flex justify-between">
                    <strong>Notifications</strong>
                    <button className="underline" onClick={markRead}>Mark all read</button>
                  </div>
                  {(notes ?? []).length === 0 && <p className="text-slate-700">Nothing yet.</p>}
                  <ul className="max-h-80 space-y-2 overflow-auto">
                    {(notes ?? []).slice(0, 20).map((n) => (
                      <li key={n.id} className={cx("rounded p-2", !n.read_at && "bg-blue-50")}>{n.message ?? n.kind}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <label className="flex items-center gap-2">
              <span className="text-slate-700">Acting as</span>
              <select aria-label="Acting as" value={me?.id ?? ""} onChange={(e) => setActing(e.target.value)} className="rounded-md border border-slate-500 bg-white px-2 py-1">
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        {me && (
          <div className="border-t border-slate-200 bg-stone-100">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-1 text-[0.95rem]">
              <span>Roles:</span>
              {me.roles.map((r) => <Badge key={r}>{r.replace("_", " ")}</Badge>)}
              {me.lock_authority && <Badge tone="blue">lock authority</Badge>}
              {tracks.filter((t) => t.owner_member_id === me.id).map((t) => <Badge key={t.id} tone="green">owns {t.name}</Badge>)}
              {status?.mock && <span className="ml-auto"><Badge tone="amber">Mock mode: drafts are fixtures, not model output</Badge></span>}
            </div>
          </div>
        )}
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
