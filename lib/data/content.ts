"use client";
import type { ModuleDef } from "@/lib/modules/engine";
import type { SeedContent } from "./seed";

const cache = new Map<string, Promise<unknown>>();
function once<T>(key: string, f: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) cache.set(key, f());
  return cache.get(key) as Promise<T>;
}
const json = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Could not load ${url} (${r.status})`);
  return r.json();
};
const text = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Could not load ${url} (${r.status})`);
  return r.text();
};

export const loadModule = (name: string): Promise<ModuleDef> => once(`m:${name}`, () => json(`/api/content/module/${name}`));
export const loadTemplate = (name: string): Promise<string> => once(`t:${name}`, () => text(`/api/content/template/${name}`));
export const loadEvalInput = (): Promise<SeedContent["evalInput"]> => once("eval", () => json(`/api/content/eval_input/acts-1-1-11`));

export async function loadSeedContent(): Promise<SeedContent> {
  const [evalInput, planning, responsible_ai, policy, staff_guidance, leadership_summary] = await Promise.all([
    loadEvalInput(), loadModule("planning"), loadModule("responsible_ai"), loadTemplate("policy"), loadTemplate("staff_guidance"), loadTemplate("leadership_summary"),
  ]);
  return { evalInput, modules: { planning, responsible_ai }, templates: { policy, staff_guidance, leadership_summary } };
}
