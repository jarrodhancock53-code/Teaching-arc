"use client";
import { useEffect, useState } from "react";
import { useApp } from "@/lib/data/provider";
import { Button, Card, Input, Label, Loading, Notice, PageTitle } from "@/components/ui";
import { Guard } from "@/components/guard";
import { MembersEditor } from "@/components/members-editor";
import { can } from "@/lib/auth/can";
import { audit } from "@/lib/notify/notify";

export default function Setup() {
  const { me, church, store } = useApp();
  const [name, setName] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (church && !name) setName(church.name); }, [church, name]);
  if (!me || !church) return <Loading />;
  return (
    <Guard allowed={can.setup(me)} who="the church admin (the first user)">
      <PageTitle sub="Name the church, invite people and give them roles.">Church setup</PageTitle>
      <Card title="Church name" className="mb-5">
        <Label htmlFor="church-name">Name</Label>
        <Input id="church-name" value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} />
        <Button className="mt-3" disabled={!name.trim()} onClick={async () => {
          await store.update("churches", church.id, { name: name.trim(), profile: { ...church.profile, church_name: name.trim() } });
          await audit(store, church.id, me.id, "church.rename", "church", church.id, { name: name.trim() });
          setSaved(true);
        }}>Save name</Button>
        {saved && <div className="mt-3"><Notice tone="green">Saved.</Notice></div>}
      </Card>
      <MembersEditor />
    </Guard>
  );
}
