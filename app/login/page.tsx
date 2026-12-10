"use client";
import { useState } from "react";
import { Button, Input, Label, Notice } from "@/components/ui";

export default function LoginPage() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (res.ok) window.location.href = "/";
    else setErr((await res.json().catch(() => ({}))).error ?? "Could not sign in.");
  }
  return (
    <main className="mx-auto mt-8 max-w-md px-4 md:mt-24 md:px-0">
     <div className="rounded-lg border border-slate-300 bg-white p-5 md:p-8">
      <h1 className="text-xl font-semibold md:text-2xl">Teaching Arc</h1>
      <p className="mt-2 text-slate-700">This is a prototype. Enter the site password to continue.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div>
          <Label htmlFor="pw">Site password</Label>
          <Input id="pw" type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} />
        </div>
        {err && <Notice tone="red">{err}</Notice>}
        <Button type="submit" className="w-full md:w-auto">Continue</Button>
      </form>
     </div>
    </main>
  );
}
