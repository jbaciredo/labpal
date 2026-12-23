// Shared helpers for tests that use the device database.
import { openDatabase, type LabPalDb } from "../data/db";
import type { Protocol } from "../data/schemas";
import type { ProtocolInput } from "../data/store";
import { loadReferenceProtocol } from "../fixtures/reference-protocol";

const openedDatabases: LabPalDb[] = [];

// Opens a database for one test. Pass the name of an earlier one to "reopen the app".
export function openTestDatabase(name = `test-${crypto.randomUUID()}`): LabPalDb {
  const db = openDatabase(name);
  openedDatabases.push(db);
  return db;
}

// Deletes every database opened by the test. Use it with afterEach.
export async function deleteTestDatabases(): Promise<void> {
  for (const db of openedDatabases.splice(0)) {
    await db.delete();
  }
}

// A clock that moves one second forward each time it is read.
export function tickingClock(start = "2026-12-22T10:00:00.000Z"): () => Date {
  let time = new Date(start).getTime();
  return () => {
    const current = new Date(time);
    time += 1000;
    return current;
  };
}

// The reference protocol, ready to save. Pass changes to get a different protocol.
export function referenceProtocolInput(changes: Partial<ProtocolInput> = {}): ProtocolInput {
  const input: Partial<Protocol> = loadReferenceProtocol();
  delete input.updated_at;
  return { ...(input as ProtocolInput), ...changes };
}
