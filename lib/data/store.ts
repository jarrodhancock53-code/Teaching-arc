import type { NewRow, Row, TableName } from "./types";

/**
 * Every screen reads and writes only through this interface. Every method is
 * async so a SupabaseStore can replace BrowserStore in phase 2.
 */
export interface DataStore {
  list<T extends TableName>(table: T, where?: Partial<Row<T>>): Promise<Row<T>[]>;
  get<T extends TableName>(table: T, id: string): Promise<Row<T> | null>;
  insert<T extends TableName>(table: T, data: NewRow<T>): Promise<Row<T>>;
  /**
   * `unless` makes the write conditional (one atomic step, so a SupabaseStore can use a WHERE clause):
   * if the row matches any of those field values, nothing is written and the unchanged row is returned.
   */
  update<T extends TableName>(table: T, id: string, patch: Partial<Row<T>>, opts?: { unless?: Partial<Row<T>> }): Promise<Row<T>>;
  remove<T extends TableName>(table: T, id: string): Promise<void>;

  /** The acting user for every permission check (role switcher in phase 1). */
  getActingMemberId(): Promise<string | null>;
  setActingMemberId(id: string): Promise<void>;

  /** Called after any write, including writes from another tab. */
  subscribe(cb: () => void): () => void;

  /** Store controls (Settings, phase 1 only). */
  resetToSeed(): Promise<void>;
  exportData(): Promise<string>;
  importData(json: string): Promise<void>;
}

/** The single church in phase 1. */
export async function getChurch(store: DataStore) {
  const [c] = await store.list("churches");
  if (!c) throw new Error("No church in the store");
  return c;
}
