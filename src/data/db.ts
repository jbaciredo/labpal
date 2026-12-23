import { Dexie, type EntityTable } from "dexie";
import type { Execution, Preferences, Protocol } from "./schemas";

export type SyncTable = "protocols" | "executions" | "preferences";

// A change saved on the device that still has to reach the server.
export interface SyncQueueEntry {
  seq: number; // order of the change, given by the database
  table: SyncTable;
  record_id: string;
  op: "upsert";
  payload: Protocol | Execution | Preferences; // the whole record as last saved
  updated_at: string; // same value as payload.updated_at
}

export type LabPalDb = Dexie & {
  protocols: EntityTable<Protocol, "id">;
  executions: EntityTable<Execution, "protocol_id">;
  preferences: EntityTable<Preferences, "key">;
  syncQueue: EntityTable<SyncQueueEntry, "seq">;
};

// Each change to the stored shape adds a new version below; existing versions never change.
export function openDatabase(name = "labpal"): LabPalDb {
  const db = new Dexie(name) as LabPalDb;
  db.version(1).stores({
    protocols: "id",
    executions: "protocol_id",
    preferences: "key",
    syncQueue: "++seq, &[table+record_id]",
  });
  return db;
}
