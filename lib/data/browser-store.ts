import type { DataStore } from "./store";
import { TABLE_NAMES, type NewRow, type Row, type TableName } from "./types";

export const STORAGE_KEY = "teaching-arc:v1";
export const EXPORT_FORMAT = "teaching-arc-export";

export interface StoreDoc {
  version: 1;
  tables: { [T in TableName]: Row<T>[] };
  meta: { actingMemberId: string | null };
}

export interface KeyValueStorage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export function emptyDoc(): StoreDoc {
  const tables = Object.fromEntries(TABLE_NAMES.map((t) => [t, []])) as unknown as StoreDoc["tables"];
  return { version: 1, tables, meta: { actingMemberId: null } };
}

const uuid = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const nowIso = () => new Date().toISOString();

/** Validates an imported document's shape; throws a readable error. */
export function validateDoc(raw: unknown): StoreDoc {
  const doc = raw as { format?: string; data?: unknown };
  const inner = (doc && doc.format === EXPORT_FORMAT ? doc.data : raw) as Partial<StoreDoc> | null;
  if (!inner || typeof inner !== "object" || inner.version !== 1 || !inner.tables || typeof inner.tables !== "object") {
    throw new Error("This file is not a Teaching Arc export.");
  }
  const out = emptyDoc();
  for (const t of TABLE_NAMES) {
    const rows = (inner.tables as Record<string, unknown>)[t];
    if (rows !== undefined && !Array.isArray(rows)) throw new Error(`Table ${t} is not a list.`);
    (out.tables[t] as unknown[]) = (rows as unknown[]) ?? [];
  }
  if (!out.tables.churches.length) throw new Error("The export has no church.");
  out.meta.actingMemberId = inner.meta?.actingMemberId ?? null;
  return out;
}

/**
 * localStorage implementation of DataStore: one JSON document, re-read on
 * every call so several tabs stay consistent. Each read-modify-write is
 * synchronous inside its async method, so parallel pipeline calls never
 * interleave mid-write.
 */
export class BrowserStore implements DataStore {
  private listeners = new Set<() => void>();
  private seeded: Promise<void> | null = null;

  constructor(
    private storage: KeyValueStorage,
    private seedFactory: () => Promise<StoreDoc>,
    listenToWindow = false,
  ) {
    if (listenToWindow && typeof window !== "undefined") {
      window.addEventListener("storage", (e) => {
        if (e.key === STORAGE_KEY) this.emit();
      });
    }
  }

  private ready(): Promise<void> {
    if (!this.seeded) {
      this.seeded = (async () => {
        if (!this.storage.getItem(STORAGE_KEY)) this.write(await this.seedFactory(), false);
      })();
    }
    return this.seeded;
  }
  private read(): StoreDoc {
    const raw = this.storage.getItem(STORAGE_KEY);
    if (!raw) throw new Error("Store is not initialised");
    return JSON.parse(raw) as StoreDoc;
  }
  private write(doc: StoreDoc, notify = true) {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(doc));
    if (notify) this.emit();
  }
  private emit() {
    for (const l of [...this.listeners]) l();
  }

  async list<T extends TableName>(table: T, where?: Partial<Row<T>>): Promise<Row<T>[]> {
    await this.ready();
    const rows = this.read().tables[table] as Row<T>[];
    if (!where) return rows;
    const entries = Object.entries(where);
    return rows.filter((r) => entries.every(([k, v]) => (r as unknown as Record<string, unknown>)[k] === v));
  }
  async get<T extends TableName>(table: T, id: string): Promise<Row<T> | null> {
    await this.ready();
    return (this.read().tables[table] as Row<T>[]).find((r) => r.id === id) ?? null;
  }
  async insert<T extends TableName>(table: T, data: NewRow<T>): Promise<Row<T>> {
    await this.ready();
    const doc = this.read();
    const ts = nowIso();
    const row = { ...(data as object), id: (data as { id?: string }).id ?? uuid(), created_at: ts, updated_at: ts } as unknown as Row<T>;
    (doc.tables[table] as Row<T>[]).push(row);
    this.write(doc);
    return row;
  }
  async update<T extends TableName>(table: T, id: string, patch: Partial<Row<T>>, opts?: { unless?: Partial<Row<T>> }): Promise<Row<T>> {
    await this.ready();
    const doc = this.read();
    const rows = doc.tables[table] as Row<T>[];
    const i = rows.findIndex((r) => r.id === id);
    if (i < 0) throw new Error(`${table}/${id} not found`);
    if (opts?.unless && Object.entries(opts.unless).some(([k, v]) => (rows[i] as unknown as Record<string, unknown>)[k] === v)) return rows[i];
    rows[i] = { ...rows[i], ...patch, id, updated_at: nowIso() };
    this.write(doc);
    return rows[i];
  }
  async remove<T extends TableName>(table: T, id: string): Promise<void> {
    await this.ready();
    const doc = this.read();
    (doc.tables[table] as Row<T>[]) = (doc.tables[table] as Row<T>[]).filter((r) => r.id !== id);
    this.write(doc);
  }

  async getActingMemberId(): Promise<string | null> {
    await this.ready();
    return this.read().meta.actingMemberId;
  }
  async setActingMemberId(id: string): Promise<void> {
    await this.ready();
    const doc = this.read();
    doc.meta.actingMemberId = id;
    this.write(doc);
  }
  subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  async resetToSeed(): Promise<void> {
    this.write(await this.seedFactory());
  }
  async exportData(): Promise<string> {
    await this.ready();
    return JSON.stringify({ format: EXPORT_FORMAT, version: 1, exported_at: nowIso(), data: this.read() }, null, 2);
  }
  async importData(json: string): Promise<void> {
    await this.ready();
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch {
      throw new Error("That file is not valid JSON.");
    }
    this.write(validateDoc(parsed));
  }
}

export class MemoryStorage implements KeyValueStorage {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}
