"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { useApp, useQuery } from "@/lib/data/provider";
import { can } from "@/lib/auth/can";
import { Badge, cx } from "@/components/ui";

/**
 * One DOM, two layouts. On a phone the bar holds the brand, the acting member's name, the bell and a Menu
 * button; the nav, the member switcher and the roles open under it. From `md` up it is the single-row header
 * it always was. The switcher and the nav exist once in the DOM, so labels and tests find one of each.
 */
export function Shell({ children }: { children: React.ReactNode }) {
  const { me, members, setActing, status, tracks, store, church } = useApp();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [bell, setBell] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const bellBtn = useRef<HTMLButtonElement>(null);
  const { data: notes } = useQuery(async (s) => (me ? (await s.list("notifications", { member_id: me.id })).sort((a, b) => b.created_at.localeCompare(a.created_at)) : []), [me?.id]);
  const unread = (notes ?? []).filter((n) => !n.read_at).length;

  const links: { href: string; label: string; show: boolean }[] = [
    { href: "/", label: "Home", show: true },
    { href: "/arc", label: "Arc", show: true },
    { href: "/modules/responsible_ai", label: "Modules", show: can.runModules(me) },
    { href: "/settings", label: "Settings", show: can.editSettings(me) },
    { href: "/setup", label: "Setup", show: can.setup(me) },
  ];

  async function markRead() {
    for (const n of notes ?? []) if (!n.read_at) await store.update("notifications", n.id, { read_at: new Date().toISOString() });
  }

  return (
    <div className="min-h-screen">
      <header
        className="border-b border-slate-300"
        onKeyDown={(e) => {
          // Escape closes whichever panel is open and hands focus back to the button that opened it.
          if (e.key !== "Escape") return;
          if (open) { setOpen(false); menuBtn.current?.focus(); }
          else if (bell) { setBell(false); bellBtn.current?.focus(); }
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 gap-y-1 px-4 py-1 md:gap-x-4 md:px-6 md:py-3">
          <Link href="/" className="order-1 inline-flex min-h-11 max-w-[11rem] items-center truncate font-serif text-xl font-semibold tracking-tight text-slate-900 no-underline sm:max-w-none md:text-2xl">{church?.name ?? "Teaching Arc"}</Link>

          <div className="relative order-3 ml-auto">
            <button
              ref={bellBtn}
              type="button"
              aria-label="Notifications"
              aria-expanded={bell}
              onClick={() => setBell((o) => !o)}
              className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 text-slate-900 hover:bg-slate-100 md:border md:border-slate-500 md:px-3 md:font-medium"
            >
              <svg className="h-6 w-6 md:hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6" /><path d="M10 19a2 2 0 0 0 4 0" /></svg>
              <span className="hidden md:inline">Notifications</span>
              {unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-red-800 px-1.5 text-center text-sm leading-5 text-white md:static md:ml-2 md:px-2">{unread}</span>}
            </button>
            {bell && (
              <div className="fixed inset-x-3 top-16 z-30 rounded-lg border border-slate-500 bg-leaf p-3 shadow-lg md:absolute md:inset-x-auto md:right-0 md:top-auto md:mt-2 md:w-96">
                <div className="mb-2 flex items-center justify-between">
                  <strong>Notifications</strong>
                  <button className="inline-flex min-h-11 items-center px-2 text-brand-700 underline" onClick={markRead}>Mark all read</button>
                </div>
                {(notes ?? []).length === 0 && <p className="text-slate-700">Nothing yet.</p>}
                <ul className="max-h-80 space-y-2 overflow-auto">
                  {(notes ?? []).slice(0, 20).map((n) => (
                    <li key={n.id} className={cx("rounded p-2", !n.read_at && "bg-brand-50")}>{n.message ?? n.kind}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <button
            ref={menuBtn}
            type="button"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((o) => !o)}
            className="order-4 inline-flex min-h-11 items-center gap-2 rounded-md border border-slate-500 px-3 font-medium hover:bg-slate-100 md:hidden"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">{open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
            Menu
          </button>

          {/* Phone: a panel under the bar. Desktop: `contents`, so the nav and switcher join the header row. */}
          <div id="site-menu" className={cx("order-5 basis-full pb-2 md:contents", !open && "hidden")}>
            <nav aria-label="Main" className="flex flex-col md:order-2 md:flex-row md:flex-wrap md:gap-1">
              {links.filter((l) => l.show).map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className={cx("inline-flex min-h-11 items-center rounded-md px-3 text-slate-900 no-underline hover:bg-slate-100 md:rounded-none md:border-b-2", (l.href === "/" ? path === "/" : path.startsWith(l.href.split("/").slice(0, 2).join("/"))) ? "bg-brand-50 font-semibold text-brand-900 md:border-brand-700 md:bg-transparent" : "md:border-transparent")}
                >
                  {l.label}
                </Link>
              ))}
            </nav>
            <label className="mt-2 flex flex-col gap-1 md:order-4 md:mt-0 md:flex-row md:items-center md:gap-2">
              <span className="text-slate-700">Acting as</span>
              <select aria-label="Acting as" value={me?.id ?? ""} onChange={(e) => setActing(e.target.value)} className="min-h-11 w-full rounded-md border border-slate-500 bg-leaf px-2 py-1 md:w-auto">
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Phone: one slim line that is always shown. Who is acting stays in view; the switcher is in the menu.
            Mock output must never pass for the real thing, so the mock flag stays here too. */}
        {me && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 border-t border-slate-300 px-4 py-1 text-meta md:hidden">
            <span>Acting as <strong>{me.name}</strong></span>
            {status?.mock && <span className="font-medium text-amber-900">Mock mode</span>}
          </div>
        )}

        {me && (
          <div className={cx("border-t border-slate-300", !open && "hidden md:block")}>
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2 text-meta md:px-6 md:py-1">
              <span>Roles:</span>
              {me.roles.map((r) => <Badge key={r}>{r.replace("_", " ")}</Badge>)}
              {me.lock_authority && <Badge tone="info">lock authority</Badge>}
              {tracks.filter((t) => t.owner_member_id === me.id).map((t) => <Badge key={t.id} tone="green">owns {t.name}</Badge>)}
              {status?.mock && <span className="md:ml-auto"><Badge tone="amber">Mock mode: drafts are fixtures, not model output</Badge></span>}
            </div>
          </div>
        )}
      </header>
      <p className="hidden font-serif text-lg font-semibold print:block">{church?.name ?? "Teaching Arc"}</p>
      <main className="mx-auto max-w-6xl px-4 py-6 md:px-6">{children}</main>
    </div>
  );
}
