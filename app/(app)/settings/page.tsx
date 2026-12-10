"use client";
import { useRef, useState } from "react";
import { useApp, useQuery } from "@/lib/data/provider";
import { Badge, Button, Disclosure, Input, Label, Loading, Notice, PageTitle, Select, Textarea } from "@/components/ui";
import { Guard } from "@/components/guard";
import { MembersEditor } from "@/components/members-editor";
import { can } from "@/lib/auth/can";
import { audit } from "@/lib/notify/notify";
import type { Alignment, DraftScope, SermonMode, Track } from "@/lib/data/types";

export default function Settings() {
  const { me, church, store, members } = useApp();
  const { data: tracks } = useQuery((s) => s.list("tracks"));
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  if (!me || !church || !tracks) return <Loading />;
  const set = <K extends keyof typeof church.profile>(k: K, v: string) => store.update("churches", church.id, { profile: { ...church.profile, [k]: v } });
  const setTrack = async (t: Track, patch: Partial<Track>) => {
    await store.update("tracks", t.id, patch);
    await audit(store, church.id, me.id, "track.update", "track", t.id, patch as Record<string, unknown>);
  };
  const opts = (
    <>
      <option value="">Unassigned</option>
      {members.filter((m) => m.roles.includes("track_owner")).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
    </>
  );

  async function doExport() {
    const json = await store.exportData();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    a.download = `teaching-arc-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg({ tone: "green", text: "Exported. The file holds the whole store." });
  }
  async function doImport(f: File) {
    try {
      await store.importData(await f.text());
      setMsg({ tone: "green", text: "Imported. The store now matches that file." });
    } catch (e) {
      setMsg({ tone: "red", text: (e as Error).message });
    }
  }

  return (
    <Guard allowed={can.editSettings(me)} who="the church admin">
      <PageTitle sub="Profile, tracks, AI settings, members and store controls.">Settings</PageTitle>
      {msg && <div className="mb-4"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      <div className="space-y-5">
        <Disclosure title="Church profile" summary={[church.profile.tradition, church.profile.translation].filter(Boolean).join(" \u00b7 ") || "Not set"}>
          <div className="grid gap-3 md:grid-cols-2">
            <div><Label htmlFor="p-tr">Tradition</Label><Input id="p-tr" value={church.profile.tradition} onChange={(e) => set("tradition", e.target.value)} /></div>
            <div><Label htmlFor="p-tl">Translation</Label><Input id="p-tl" value={church.profile.translation} onChange={(e) => set("translation", e.target.value)} /></div>
            <div className="md:col-span-2"><Label htmlFor="p-v">Voice</Label><Textarea id="p-v" value={church.profile.voice} onChange={(e) => set("voice", e.target.value)} /></div>
            <div className="md:col-span-2"><Label htmlFor="p-s" hint="Where the profile is silent, drafts flag the topic instead of picking a side.">Sensitive topics</Label><Textarea id="p-s" value={church.profile.sensitive_topics} onChange={(e) => set("sensitive_topics", e.target.value)} /></div>
            <div className="md:col-span-2"><Label htmlFor="p-g">Gospel response</Label><Textarea id="p-g" value={church.profile.gospel_response} onChange={(e) => set("gospel_response", e.target.value)} /></div>
            <div><Label htmlFor="p-c">Small group cadence</Label><Input id="p-c" value={church.groups_cadence} onChange={(e) => store.update("churches", church.id, { groups_cadence: e.target.value })} /></div>
            <div><Label htmlFor="p-l">Weeks before Sunday a brief must lock</Label><Input id="p-l" type="number" min={1} max={12} value={church.rhythm.lock_lead_weeks} onChange={(e) => store.update("churches", church.id, { rhythm: { ...church.rhythm, lock_lead_weeks: Number(e.target.value) } })} /></div>
          </div>
        </Disclosure>

        <Disclosure title="Tracks and owners" defaultOpen summary={`${tracks.filter((t) => t.enabled).length} of ${tracks.length} tracks on`}>
          <div className="space-y-4">
            {tracks.map((t) => (
              <div key={t.id} className="rounded-md border border-slate-300 p-3">
                <div className="mb-2 flex items-center gap-3">
                  <strong>{t.name}</strong>
                  {!t.generates && <Badge>coming soon</Badge>}
                  <label className="ml-auto flex min-h-11 items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={t.enabled} onChange={(e) => setTrack(t, { enabled: e.target.checked })} />Enabled</label>
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                  <div><Label htmlFor={`o-${t.key}`}>Owner</Label><Select id={`o-${t.key}`} value={t.owner_member_id ?? ""} onChange={(e) => setTrack(t, { owner_member_id: e.target.value || null })}>{opts}</Select></div>
                  <div><Label htmlFor={`b-${t.key}`}>Backup</Label><Select id={`b-${t.key}`} value={t.backup_member_id ?? ""} onChange={(e) => setTrack(t, { backup_member_id: e.target.value || null })}>{opts}</Select></div>
                  <div><Label htmlFor={`a-${t.key}`}>Ages</Label><Input id={`a-${t.key}`} value={t.age_range} onChange={(e) => setTrack(t, { age_range: e.target.value })} /></div>
                  <div><Label htmlFor={`al-${t.key}`}>Follows Sunday</Label>
                    <Select id={`al-${t.key}`} value={t.alignment} onChange={(e) => setTrack(t, { alignment: e.target.value as Alignment })}><option value="same_text">Same text</option><option value="same_theme">Same theme</option><option value="same_block">Same block</option></Select></div>
                  <div><Label htmlFor={`tr-${t.key}`}>Translation</Label><Input id={`tr-${t.key}`} value={t.translation} onChange={(e) => setTrack(t, { translation: e.target.value })} /></div>
                  <div><Label htmlFor={`sc-${t.key}`}>AI may draft</Label>
                    <Select id={`sc-${t.key}`} value={t.ai_draft_scope} onChange={(e) => setTrack(t, { ai_draft_scope: e.target.value as DraftScope })}><option value="full">Full</option><option value="outline">Outline</option><option value="prompts_only">Prompts only</option><option value="none">Nothing</option></Select></div>
                  <div><Label htmlFor={`lw-${t.key}`}>Weeks of notice needed</Label><Input id={`lw-${t.key}`} type="number" min={0} value={t.lead_weeks} onChange={(e) => setTrack(t, { lead_weeks: Number(e.target.value) })} /></div>
                </div>
              </div>
            ))}
          </div>
        </Disclosure>

        <Disclosure title="AI settings" summary={{ disabled: "Sermon preparation: not at all", research_only: "Sermon preparation: research only", outline: "Sermon preparation: research and outline" }[church.ai_settings.sermon_mode]}>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <Label htmlFor="ai-sm" hint="Sunday track only">Sermon preparation</Label>
              <Select id="ai-sm" value={church.ai_settings.sermon_mode} onChange={async (e) => {
                const mode = e.target.value as SermonMode;
                await store.update("churches", church.id, { ai_settings: { ...church.ai_settings, sermon_mode: mode } });
                const sunday = tracks.find((t) => t.key === "sunday");
                if (sunday) await store.update("tracks", sunday.id, { sermon_mode: mode === "disabled" ? sunday.sermon_mode : mode, enabled: mode !== "disabled" });
                await audit(store, church.id, me.id, "ai_settings.sermon_mode", "church", church.id, { to: mode });
              }}>
                <option value="disabled">Not at all (Sunday track off)</option>
                <option value="research_only">Research only</option>
                <option value="outline">Research and outline</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="ai-dr">Doctrine reviewer</Label>
              <Select id="ai-dr" value={church.ai_settings.doctrine_reviewer ?? ""} onChange={(e) => store.update("churches", church.id, { ai_settings: { ...church.ai_settings, doctrine_reviewer: e.target.value || null } })}>
                <option value="">Unassigned</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="ai-ds">When the church says AI helped</Label>
              <Select id="ai-ds" value={church.ai_settings.disclosure} onChange={(e) => store.update("churches", church.id, { ai_settings: { ...church.ai_settings, disclosure: e.target.value } })}>
                <option value="never">Never</option><option value="mostly_ai">When content is mostly AI-generated</option><option value="always">Always</option>
              </Select>
            </div>
            <div className="md:col-span-2"><p className="text-slate-700">Always done by people: {church.ai_settings.human_only.join(", ") || "not set"}. These change through the Responsible AI module.</p></div>
          </div>
        </Disclosure>

        <Disclosure title="Google Drive connection" summary="Not available yet">
          <p>Not available in the prototype. In phase 2 an admin connects Google here (drive.file scope). For now, approved drafts export as a rendered preview and a markdown download.</p>
          <Button className="mt-3" variant="secondary" disabled>Connect Google Drive</Button>
        </Disclosure>

        <MembersEditor fold />

        <Disclosure title="Store controls (prototype only)" summary="Export, import and reset. Reset replaces everything in this browser.">
          <p className="mb-3 text-slate-700">All data lives in this browser. Export and import move it between your laptop and the hosted link.</p>
          <div className="flex flex-wrap gap-3">
            <Button variant="danger" onClick={async () => { if (confirm("Reset to the sample church? This replaces everything in this browser.")) { await store.resetToSeed(); setMsg({ tone: "green", text: "Reset to the sample church." }); } }}>Reset sample church</Button>
            <Button variant="secondary" onClick={doExport}>Export data</Button>
            <Button variant="secondary" onClick={() => fileRef.current?.click()}>Import data</Button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="Import file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void doImport(f); e.target.value = ""; }} />
          </div>
        </Disclosure>
      </div>
    </Guard>
  );
}
