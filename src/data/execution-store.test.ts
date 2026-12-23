import { afterEach, describe, expect, test } from "vitest";
import {
  deleteTestDatabases,
  openTestDatabase,
  referenceProtocolInput,
  tickingClock,
} from "../test/data-helpers";
import type { LabPalDb } from "./db";
import { MissingReferenceError } from "./errors";
import type { Execution, Protocol } from "./schemas";
import { createDataStore, type ExecutionInput } from "./store";

afterEach(deleteTestDatabases);

async function saveReferenceProtocol(db: LabPalDb): Promise<Protocol> {
  return createDataStore(db, tickingClock()).saveProtocol(referenceProtocolInput());
}

// Steps 1 and 2 done, 3 materials prepared, step 3 open and a timer running on step 5.
function executionInProgress(protocol: Protocol): ExecutionInput {
  const { steps, materials } = protocol.content;
  const step = (order: number) => steps.find((s) => s.order === order)!.id;
  return {
    protocol_id: protocol.id,
    prepared_material_ids: materials.slice(0, 3).map((material) => material.id),
    done_step_ids: [step(1), step(2)],
    current_step_id: step(3),
    started_at: "2026-12-22T09:30:00.000Z",
    timers: [
      {
        step_id: step(5),
        total_s: 60,
        ends_at: "2026-12-22T10:01:00.000Z",
        remaining_s: 60,
        status: "running",
        identity: 0,
      },
    ],
  };
}

describe("execution store", () => {
  test("reads back steps, materials, current step and running timer after reopening", async () => {
    const db = openTestDatabase();
    const protocol = await saveReferenceProtocol(db);
    const saved = await createDataStore(db, tickingClock()).saveExecution(
      executionInProgress(protocol),
    );

    db.close();
    const reopened = openTestDatabase(db.name);

    const execution = await createDataStore(reopened).getExecution(protocol.id);
    expect(execution).toEqual(saved);
    expect(execution?.done_step_ids).toHaveLength(2);
    expect(execution?.prepared_material_ids).toHaveLength(3);
    expect(execution?.timers[0].ends_at).toBe("2026-12-22T10:01:00.000Z");
  });

  test("keeps only the last execution of a protocol", async () => {
    const db = openTestDatabase();
    const protocol = await saveReferenceProtocol(db);
    const store = createDataStore(db, tickingClock());
    const first = executionInProgress(protocol);
    await store.saveExecution(first);

    const last = await store.saveExecution({ ...first, done_step_ids: [] });

    expect(await store.getExecution(protocol.id)).toEqual(last);
    expect(await db.executions.count()).toBe(1);
  });

  test("returns null for a protocol never started", async () => {
    const db = openTestDatabase();
    const protocol = await saveReferenceProtocol(db);
    expect(await createDataStore(db).getExecution(protocol.id)).toBeNull();
  });

  test("marking a step done leaves a pending change that includes it", async () => {
    const db = openTestDatabase();
    const protocol = await saveReferenceProtocol(db);
    const store = createDataStore(db, tickingClock());
    const execution = executionInProgress(protocol);
    const stepThree = execution.current_step_id!;

    await store.saveExecution({
      ...execution,
      done_step_ids: [...execution.done_step_ids, stepThree],
    });

    const changes = await store.listPendingChanges();
    const change = changes.find((entry) => entry.table === "executions");
    expect(change?.record_id).toBe(protocol.id);
    expect((change?.payload as Execution).done_step_ids).toContain(stepThree);
  });

  test("rejects an execution for a missing protocol and leaves no pending change", async () => {
    const db = openTestDatabase();
    const protocol = await saveReferenceProtocol(db);
    const store = createDataStore(db, tickingClock());
    const orphan = { ...executionInProgress(protocol), protocol_id: crypto.randomUUID() };

    await expect(store.saveExecution(orphan)).rejects.toBeInstanceOf(MissingReferenceError);

    expect(await store.getExecution(orphan.protocol_id)).toBeNull();
    const changes = await store.listPendingChanges();
    expect(changes.map((change) => change.table)).toEqual(["protocols"]);
  });
});
