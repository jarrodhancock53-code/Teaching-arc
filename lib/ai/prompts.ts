import fs from "node:fs";
import path from "node:path";
import { PROMPT_FILES, TRACK_KINDS, type AiKind } from "@/lib/schemas/ai";

const root = () => process.cwd();

export function readContentFile(...parts: string[]): string {
  return fs.readFileSync(path.join(/*turbopackIgnore: true*/ root(), ...parts), "utf8");
}

export function loadPrompt(kind: AiKind): string {
  return readContentFile("prompts", PROMPT_FILES[kind]);
}

export function loadSharedSystem(): string {
  return readContentFile("prompts", "shared_system.txt");
}

export const isTrackKind = (k: string): boolean => (TRACK_KINDS as readonly string[]).includes(k);

/** Simple dotted lookup. Missing values render empty and are reported. */
export function fillPlaceholders(template: string, input: unknown, onMissing?: (key: string) => void): string {
  return template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, key: string) => {
    let cur: unknown = input;
    for (const part of key.split(".")) {
      if (cur && typeof cur === "object" && part in (cur as Record<string, unknown>)) cur = (cur as Record<string, unknown>)[part];
      else {
        cur = undefined;
        break;
      }
    }
    if (cur === undefined || cur === null || cur === "") {
      onMissing?.(key);
      return "";
    }
    return typeof cur === "string" ? cur : JSON.stringify(cur);
  });
}
