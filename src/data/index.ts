// The only public entry to the data layer. The rest of the app imports from here,
// never from the files next to this one, and never from dexie: every save must go
// through the data store, which records its pending change for the server.
import { openDatabase } from "./db";
import { createDataStore } from "./store";

export type { SyncQueueEntry, SyncTable } from "./db";
export { MissingReferenceError, StorageError, ValidationError } from "./errors";
export { createProtocol, type NewProtocolInput } from "./factories";
export { requestPersistentStorage } from "./persistence";
export {
  ExecutionSchema,
  MaterialSchema,
  PpeSchema,
  PreferencesSchema,
  ProtocolContentSchema,
  ProtocolSchema,
  SafetyWarningSchema,
  StepSchema,
  TimerSchema,
  type Execution,
  type Material,
  type Ppe,
  type Preferences,
  type Protocol,
  type ProtocolContent,
  type SafetyWarning,
  type Step,
  type Timer,
} from "./schemas";
export type { DataStore, ExecutionInput, ProtocolInput, ProtocolSummary } from "./store";

// The data store used by the app, on the device database.
export const dataStore = createDataStore(openDatabase());
