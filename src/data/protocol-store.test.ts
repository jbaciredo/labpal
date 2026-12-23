import { afterEach, describe, expect, test } from "vitest";
import {
  deleteTestDatabases,
  openTestDatabase,
  referenceProtocolInput as referenceInput,
  tickingClock,
} from "../test/data-helpers";
import { StorageError, ValidationError } from "./errors";
import { createDataStore, type ProtocolInput } from "./store";

afterEach(deleteTestDatabases);

function otherProtocolInput(): ProtocolInput {
  return referenceInput({
    id: crypto.randomUUID(),
    title: "Plasmid DNA purification",
    area: "Microbiology",
    status: "pending_review",
  });
}

describe("protocol store", () => {
  test("reads back the same protocol after reopening the database", async () => {
    const db = openTestDatabase();
    const saved = await createDataStore(db, tickingClock()).saveProtocol(referenceInput());

    db.close();
    const reopened = openTestDatabase(db.name);

    expect(await createDataStore(reopened).getProtocol(saved.id)).toEqual(saved);
  });

  test("lists saved protocols with title, status and area", async () => {
    const store = createDataStore(openTestDatabase(), tickingClock());
    const first = await store.saveProtocol(referenceInput());
    const second = await store.saveProtocol(otherProtocolInput());

    const summaries = await store.listProtocols();

    expect(summaries).toHaveLength(2);
    expect(summaries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: first.id,
          title: first.title,
          status: "ready",
          area: "Biología molecular",
        }),
        expect.objectContaining({
          id: second.id,
          title: "Plasmid DNA purification",
          status: "pending_review",
          area: "Microbiology",
        }),
      ]),
    );
  });

  test("lists nothing when empty", async () => {
    expect(await createDataStore(openTestDatabase()).listProtocols()).toEqual([]);
  });

  test("returns the reference protocol with all its parts in order", async () => {
    const store = createDataStore(openTestDatabase(), tickingClock());
    const saved = await store.saveProtocol(referenceInput());

    const protocol = await store.getProtocol(saved.id);

    expect(protocol?.content.steps.map((step) => step.order)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
    expect(protocol?.content.materials).toHaveLength(14);
    expect(protocol?.content.ppe).toHaveLength(3);
    expect(protocol?.content.safety_warnings).toHaveLength(2);
  });

  test("returns null for an unknown id", async () => {
    const store = createDataStore(openTestDatabase());
    expect(await store.getProtocol(crypto.randomUUID())).toBeNull();
  });

  test("saving a new protocol leaves one pending change with table, id, operation, content and time", async () => {
    const db = openTestDatabase();
    const store = createDataStore(db, tickingClock());
    expect(await store.countPendingChanges()).toBe(0);

    const saved = await store.saveProtocol(referenceInput());

    expect(await store.countPendingChanges()).toBe(1);
    const [change] = await db.syncQueue.toArray();
    expect(change).toMatchObject({
      table: "protocols",
      record_id: saved.id,
      op: "upsert",
      payload: saved,
      updated_at: saved.updated_at,
    });
  });

  test("a later save has a later update time", async () => {
    const store = createDataStore(openTestDatabase(), tickingClock());
    const first = await store.saveProtocol(referenceInput());

    const second = await store.saveProtocol({ ...first, title: "Changed title" });

    expect(second.updated_at > first.updated_at).toBe(true);
    expect((await store.getProtocol(first.id))?.updated_at).toBe(second.updated_at);
  });

  test("record and pending change share the same update time", async () => {
    const db = openTestDatabase();
    const saved = await createDataStore(db, tickingClock()).saveProtocol(referenceInput());

    const [change] = await db.syncQueue.toArray();

    expect(change.updated_at).toBe(saved.updated_at);
    expect(change.payload.updated_at).toBe(saved.updated_at);
  });

  test("keeps protocol and step ids when saved again", async () => {
    const store = createDataStore(openTestDatabase(), tickingClock());
    const first = await store.saveProtocol(referenceInput());
    const stepIds = first.content.steps.map((step) => step.id);

    const changed = structuredClone(first);
    changed.content.steps[0].reviewed = false;
    await store.saveProtocol(changed);

    const reread = await store.getProtocol(first.id);
    expect(reread?.id).toBe(first.id);
    expect(reread?.content.steps.map((step) => step.id)).toEqual(stepIds);
  });

  test("keeps nothing when writing the pending change fails", async () => {
    const db = openTestDatabase();
    const store = createDataStore(db, tickingClock());
    db.syncQueue.hook("creating", () => {
      throw new Error("Simulated storage failure");
    });
    const input = referenceInput();

    const attempt = store.saveProtocol(input);

    await expect(attempt).rejects.toBeInstanceOf(StorageError);
    expect(await store.getProtocol(input.id)).toBeNull();
    expect(await store.countPendingChanges()).toBe(0);
  });

  test("rejects an invalid protocol, keeps nothing and explains why", async () => {
    const store = createDataStore(openTestDatabase(), tickingClock());
    const input = { ...referenceInput(), status: "archived" } as unknown as ProtocolInput;

    const error = await store.saveProtocol(input).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).issues.map((issue) => issue.path)).toEqual(["status"]);
    expect(await store.getProtocol(input.id)).toBeNull();
    expect(await store.countPendingChanges()).toBe(0);
  });
});
