"use client";
import { useState } from "react";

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
    <main className="mx-auto mt-24 max-w-md rounded-lg border border-slate-300 bg-white p-8">
      <h1 className="text-2xl font-semibold">Teaching Arc</h1>
      <p className="mt-2 text-slate-700">This is a prototype. Enter the site password to continue.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block text-base font-medium" htmlFor="pw">Site password</label>
        <input id="pw" type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} className="w-full rounded border border-slate-500 px-3 py-2 text-base" />
        {err && <p role="alert" className="text-red-700">{err}</p>}
        <button type="submit" className="rounded bg-slate-900 px-4 py-2 text-base font-medium text-white">Continue</button>
      </form>
    </main>
  );
}
