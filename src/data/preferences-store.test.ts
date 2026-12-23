import { afterEach, describe, expect, test } from "vitest";
import { deleteTestDatabases, openTestDatabase, tickingClock } from "../test/data-helpers";
import type { Preferences } from "./schemas";
import { createDataStore } from "./store";

afterEach(deleteTestDatabases);

describe("preferences store", () => {
  test("keeps gloves mode enabled after reopening", async () => {
    const db = openTestDatabase();
    await createDataStore(db, tickingClock()).saveGlovesMode(true);

    db.close();
    const reopened = openTestDatabase(db.name);

    expect((await createDataStore(reopened).getPreferences()).gloves_mode).toBe(true);
  });

  test("saving gloves mode leaves a pending change", async () => {
    const store = createDataStore(openTestDatabase(), tickingClock());
    expect(await store.countPendingChanges()).toBe(0);

    const saved = await store.saveGlovesMode(true);

    const changes = await store.listPendingChanges();
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({
      table: "preferences",
      record_id: "global",
      op: "upsert",
      payload: saved,
    });
  });

  test("gloves mode is off on a fresh install", async () => {
    const preferences = await createDataStore(openTestDatabase()).getPreferences();
    expect(preferences.gloves_mode).toBe(false);
  });

  test("gloves mode is off when stored preferences are damaged", async () => {
    const db = openTestDatabase();
    const damaged = { key: "global", gloves_mode: "yes" } as unknown as Preferences;
    await db.preferences.put(damaged);

    const preferences = await createDataStore(db).getPreferences();

    expect(preferences.gloves_mode).toBe(false);
  });
});
