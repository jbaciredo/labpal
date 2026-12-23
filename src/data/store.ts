import type { z } from "zod";
import type { LabPalDb, SyncQueueEntry, SyncTable } from "./db";
import { MissingReferenceError, StorageError, ValidationError } from "./errors";
import {
  ExecutionSchema,
  PreferencesSchema,
  ProtocolSchema,
  type Execution,
  type Preferences,
  type Protocol,
} from "./schemas";
import { countPendingChanges, listPendingChanges, upsertPendingChange } from "./sync-queue";

export type ProtocolInput = Omit<Protocol, "updated_at">;
export type ExecutionInput = Omit<Execution, "updated_at">;

export interface ProtocolSummary {
  id: string;
  title: string;
  area: string;
  status: Protocol["status"];
  updated_at: string;
}

export interface DataStore {
  listProtocols(): Promise<ProtocolSummary[]>;
  getProtocol(id: string): Promise<Protocol | null>;
  saveProtocol(input: ProtocolInput): Promise<Protocol>;
  getExecution(protocolId: string): Promise<Execution | null>;
  saveExecution(input: ExecutionInput): Promise<Execution>;
  getPreferences(): Promise<Preferences>;
  saveGlovesMode(enabled: boolean): Promise<Preferences>;
  countPendingChanges(): Promise<number>;
  listPendingChanges(): Promise<SyncQueueEntry[]>;
}

// Used when nothing valid is stored. The oldest possible time, so any real save is newer.
const DEFAULT_PREFERENCES: Preferences = {
  key: "global",
  gloves_mode: false,
  updated_at: "1970-01-01T00:00:00.000Z",
};

// The only way to save data: every save also records its pending change.
export function createDataStore(db: LabPalDb, now: () => Date = () => new Date()): DataStore {
  // Checks the record, then saves it and its pending change in one transaction:
  // both are kept, or neither. Returns the record exactly as it was stored.
  // `requiredProtocolId` makes the save fail if that protocol is not stored.
  // `enqueue: false` is reserved for data that comes from the server, which must not be sent back.
  async function writeRecord<T extends SyncQueueEntry["payload"]>(
    table: SyncTable,
    recordId: string,
    record: T,
    schema: z.ZodType<T>,
    { enqueue = true, requiredProtocolId }: { enqueue?: boolean; requiredProtocolId?: string } = {},
  ): Promise<T> {
    const result = schema.safeParse(record);
    if (!result.success) {
      throw new ValidationError(
        result.error.issues.map((issue) => ({
          path: issue.path.map(String).join("."),
          message: issue.message,
        })),
      );
    }
    const valid = result.data;

    try {
      await db.transaction("rw", [db.table(table), db.syncQueue, db.protocols], async () => {
        // Checked inside the transaction, so the protocol cannot vanish before the write.
        if (requiredProtocolId !== undefined && !(await db.protocols.get(requiredProtocolId))) {
          throw new MissingReferenceError(`Protocol ${requiredProtocolId} does not exist`);
        }
        await db.table(table).put(valid);
        if (enqueue) {
          await upsertPendingChange(db, {
            table,
            record_id: recordId,
            payload: valid,
            updated_at: valid.updated_at,
          });
        }
      });
    } catch (error) {
      if (error instanceof MissingReferenceError) {
        throw error;
      }
      throw new StorageError("The data could not be saved on this device", { cause: error });
    }
    return valid;
  }

  return {
    async listProtocols() {
      const protocols = await db.protocols.toArray();
      return protocols.map(({ id, title, area, status, updated_at }) => ({
        id,
        title,
        area,
        status,
        updated_at,
      }));
    },

    async getProtocol(id) {
      return (await db.protocols.get(id)) ?? null;
    },

    async saveProtocol(input) {
      const protocol: Protocol = { ...input, updated_at: now().toISOString() };
      return writeRecord("protocols", protocol.id, protocol, ProtocolSchema);
    },

    async getExecution(protocolId) {
      return (await db.executions.get(protocolId)) ?? null;
    },

    // A protocol has at most one execution: saving replaces the previous one.
    async saveExecution(input) {
      const execution: Execution = { ...input, updated_at: now().toISOString() };
      return writeRecord("executions", execution.protocol_id, execution, ExecutionSchema, {
        requiredProtocolId: execution.protocol_id,
      });
    },

    // Missing or damaged preferences must never stop the app: gloves mode is then off.
    async getPreferences() {
      const result = PreferencesSchema.safeParse(await db.preferences.get("global"));
      return result.success ? result.data : { ...DEFAULT_PREFERENCES };
    },

    async saveGlovesMode(enabled) {
      const preferences: Preferences = {
        key: "global",
        gloves_mode: enabled,
        updated_at: now().toISOString(),
      };
      return writeRecord("preferences", preferences.key, preferences, PreferencesSchema);
    },

    countPendingChanges() {
      return countPendingChanges(db);
    },

    listPendingChanges() {
      return listPendingChanges(db);
    },
  };
}
