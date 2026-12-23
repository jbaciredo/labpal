import type { LabPalDb, SyncQueueEntry } from "./db";

// Records a pending change. Must run inside the transaction that saves the record.
// A record has at most one pending entry: a new save replaces its content but keeps
// its place, so records still reach the server in the order they were first created.
export async function upsertPendingChange(
  db: LabPalDb,
  change: Omit<SyncQueueEntry, "seq" | "op">,
): Promise<void> {
  const existing = await db.syncQueue
    .where("[table+record_id]")
    .equals([change.table, change.record_id])
    .first();

  if (existing) {
    await db.syncQueue.put({ ...existing, payload: change.payload, updated_at: change.updated_at });
  } else {
    await db.syncQueue.add({ ...change, op: "upsert" });
  }
}

export function countPendingChanges(db: LabPalDb): Promise<number> {
  return db.syncQueue.count();
}

// Pending changes in the order they have to be sent.
export function listPendingChanges(db: LabPalDb): Promise<SyncQueueEntry[]> {
  return db.syncQueue.orderBy("seq").toArray();
}
