"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BrowserStore, type StoreDoc } from "./browser-store";
import { buildSeed } from "./seed";
import { loadSeedContent } from "./content";
import type { DataStore } from "./store";
import type { Church, Member, Track } from "./types";
import { createAiClient, type AiClient } from "@/lib/ai/client";
import type { PipelineEnv } from "@/lib/pipeline/pipeline";

interface Ctx {
  store: DataStore;
  ai: AiClient;
  env: PipelineEnv;
  ready: boolean;
  me: Member | null;
  members: Member[];
  tracks: Track[];
  church: Church | null;
  status: { mock: boolean; gate: boolean; hourlyLimit: number } | null;
  setActing: (id: string) => Promise<void>;
  tick: number;
}

const StoreCtx = createContext<Ctx | null>(null);

let singleton: BrowserStore | null = null;
function getStore(): BrowserStore {
  if (!singleton) {
    singleton = new BrowserStore(window.localStorage, async (): Promise<StoreDoc> => buildSeed(await loadSeedContent()), true);
  }
  return singleton;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<BrowserStore | null>(null);
  const [tick, setTick] = useState(0);
  const [base, setBase] = useState<{ me: Member | null; members: Member[]; tracks: Track[]; church: Church | null }>({ me: null, members: [], tracks: [], church: null });
  const [status, setStatus] = useState<Ctx["status"]>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setStore(getStore());
    fetch("/api/status").then((r) => r.json()).then(setStatus).catch(() => undefined);
  }, []);

  const load = useCallback(async (s: BrowserStore) => {
    const [members, tracks, [church], actingId] = await Promise.all([s.list("members"), s.list("tracks"), s.list("churches"), s.getActingMemberId()]);
    const me = members.find((m) => m.id === actingId) ?? members[0] ?? null;
    setBase({ me, members, tracks, church: church ?? null });
    setReady(true);
    setTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!store) return;
    let alive = true;
    load(store).catch((e) => alive && setError((e as Error).message));
    const off = store.subscribe(() => void load(store));
    return () => {
      alive = false;
      off();
    };
  }, [store, load]);

  const ai = useMemo(() => (store ? createAiClient(store) : null), [store]);
  const env = useMemo(() => (store && ai ? { store, ai } : null), [store, ai]);

  if (error) return <p className="p-8 text-red-700">Could not start the prototype: {error}</p>;
  if (!store || !ai || !env) return <p className="p-8 text-lg">Loading…</p>;
  const value: Ctx = {
    store, ai, env, ready, ...base, status,
    setActing: (id) => store.setActingMemberId(id),
    tick,
  };
  return <StoreCtx.Provider value={value}>{ready ? children : <p className="p-8 text-lg">Loading…</p>}</StoreCtx.Provider>;
}

export function useApp(): Ctx {
  const c = useContext(StoreCtx);
  if (!c) throw new Error("useApp outside StoreProvider");
  return c;
}

/** Re-runs an async query whenever the store changes. */
export function useQuery<T>(fn: (store: DataStore) => Promise<T>, deps: unknown[] = []): { data: T | undefined; loading: boolean } {
  const { store, tick } = useApp();
  const [data, setData] = useState<T | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    let alive = true;
    fnRef.current(store).then((d) => {
      if (alive) {
        setData(d);
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, tick, ...deps]);
  return { data, loading };
}
