import { afterEach, describe, expect, test } from "vitest";
import {
  deleteTestDatabases,
  openTestDatabase,
  referenceProtocolInput,
  tickingClock,
} from "../test/data-helpers";
import type { Protocol } from "./schemas";
import { createDataStore, type ExecutionInput, type ProtocolInput } from "./store";

afterEach(deleteTestDatabases);

function newExecution(protocol: Protocol): ExecutionInput {
  return {
    protocol_id: protocol.id,
    prepared_material_ids: [],
    done_step_ids: [],
    current_step_id: null,
    started_at: "2026-12-22T09:30:00.000Z",
    timers: [],
  };
}

function protocolInput(title: string): ProtocolInput {
  return referenceProtocolInput({ id: crypto.randomUUID(), title });
}

describe("sync queue", () => {
  test("lists pending changes of different protocols in the order they happened", async () => {
    const store = createDataStore(openTestDatabase(), tickingClock());
    const first = await store.saveProtocol(protocolInput("First"));
    const second = await store.saveProtocol(protocolInput("Second"));

    const changes = await store.listPendingChanges();

    expect(changes.map((change) => change.record_id)).toEqual([first.id, second.id]);
  });

  test("saving the same record 20 times keeps one entry with the last content and its original position", async () => {
    const store = createDataStore(openTestDatabase(), tickingClock());
    const first = await store.saveProtocol(protocolInput("First"));
    const second = await store.saveProtocol(protocolInput("Second"));

    let latest = first;
    for (let round = 1; round <= 20; round++) {
      const changed = structuredClone(latest);
      changed.content.steps[0].reviewed = round % 2 === 0;
      latest = await store.saveProtocol(changed);
    }

    const changes = await store.listPendingChanges();
    expect(changes.map((change) => change.record_id)).toEqual([first.id, second.id]);
    expect(changes[0].payload).toEqual(latest);
    expect(changes[0].updated_at).toBe(latest.updated_at);
    expect((changes[0].payload as Protocol).content.steps[0].reviewed).toBe(true);
  });

  test("lists pending changes in the order they happened", async () => {
    const store = createDataStore(openTestDatabase(), tickingClock());
    const protocol = await store.saveProtocol(protocolInput("First"));
    await store.saveExecution(newExecution(protocol));
    await store.saveGlovesMode(true);

    const changes = await store.listPendingChanges();

    expect(changes).toHaveLength(3);
    expect(changes.map((change) => change.table)).toEqual([
      "protocols",
      "executions",
      "preferences",
    ]);
  });

  test("keeps pending changes and their order after reopening", async () => {
    const db = openTestDatabase();
    const store = createDataStore(db, tickingClock());
    const protocol = await store.saveProtocol(protocolInput("First"));
    await store.saveExecution(newExecution(protocol));
    await store.saveGlovesMode(true);
    const before = await store.listPendingChanges();

    db.close();
    const reopened = createDataStore(openTestDatabase(db.name));

    expect(await reopened.countPendingChanges()).toBe(3);
    expect(await reopened.listPendingChanges()).toEqual(before);
  });
});
