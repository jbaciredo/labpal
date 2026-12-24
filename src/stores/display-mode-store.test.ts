import { afterEach, describe, expect, test, vi } from "vitest";
import type { Preferences } from "../data";
import { createDataStore } from "../data/store";
import { deleteTestDatabases, openTestDatabase, tickingClock } from "../test/data-helpers";
import { createDisplayModeStore } from "./display-mode-store";

function preferences(glovesMode: boolean): Preferences {
  return { key: "global", gloves_mode: glovesMode, updated_at: "2026-12-23T10:00:00.000Z" };
}

// A data layer that can be told to fail or to take its time.
function fakeData() {
  return {
    getPreferences: vi.fn(async () => preferences(false)),
    saveGlovesMode: vi.fn(async (enabled: boolean) => preferences(enabled)),
  };
}

// A promise the test settles by hand.
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

afterEach(async () => {
  vi.useRealTimers();
  await deleteTestDatabases();
});

describe("display mode store", () => {
  test("is off when nothing was saved", async () => {
    const store = createDisplayModeStore(createDataStore(openTestDatabase()));

    await store.getState().load();

    expect(store.getState().glovesMode).toBe(false);
  });

  test("loads the saved mode", async () => {
    const data = createDataStore(openTestDatabase(), tickingClock());
    await data.saveGlovesMode(true);
    const store = createDisplayModeStore(data);

    await store.getState().load();

    expect(store.getState().glovesMode).toBe(true);
  });

  test("stays off when loading fails", async () => {
    const data = fakeData();
    data.getPreferences.mockRejectedValue(new Error("read failed"));
    const store = createDisplayModeStore(data);

    await store.getState().load();

    expect(store.getState()).toMatchObject({ glovesMode: false, saveFailed: false });
  });

  test("gives up loading after one second and ignores a late result", async () => {
    vi.useFakeTimers();
    const data = fakeData();
    const read = deferred<Preferences>();
    data.getPreferences.mockReturnValue(read.promise);
    const store = createDisplayModeStore(data);
    const loaded = vi.fn();

    void store.getState().load().then(loaded);
    await vi.advanceTimersByTimeAsync(999);
    expect(loaded).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(loaded).toHaveBeenCalled();

    read.resolve(preferences(true));
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getState().glovesMode).toBe(false);
  });

  test("changes the mode and reports the failure when saving fails", async () => {
    const data = fakeData();
    data.saveGlovesMode.mockRejectedValue(new Error("write failed"));
    const store = createDisplayModeStore(data);

    const saving = store.getState().toggleGlovesMode();
    expect(store.getState().glovesMode).toBe(true);
    await saving;

    expect(store.getState()).toMatchObject({ glovesMode: true, saveFailed: true });
  });

  test("clears the failure when dismissed or after a successful save", async () => {
    const data = fakeData();
    data.saveGlovesMode.mockRejectedValueOnce(new Error("write failed"));
    const store = createDisplayModeStore(data);

    await store.getState().toggleGlovesMode();
    store.getState().dismissSaveError();
    expect(store.getState()).toMatchObject({ glovesMode: true, saveFailed: false });

    data.saveGlovesMode.mockRejectedValueOnce(new Error("write failed"));
    await store.getState().toggleGlovesMode();
    expect(store.getState().saveFailed).toBe(true);
    await store.getState().toggleGlovesMode();
    expect(store.getState().saveFailed).toBe(false);
  });

  test("only the last attempt decides whether saving failed", async () => {
    const data = fakeData();
    const first = deferred<Preferences>();
    data.saveGlovesMode.mockReturnValueOnce(first.promise);
    const store = createDisplayModeStore(data);

    const firstSave = store.getState().toggleGlovesMode();
    await store.getState().toggleGlovesMode();
    first.reject(new Error("write failed"));
    await firstSave;

    expect(store.getState().saveFailed).toBe(false);
  });

  test("quick toggles keep the last choice stored", async () => {
    const data = createDataStore(openTestDatabase(), tickingClock());
    const store = createDisplayModeStore(data);

    await Promise.all([1, 2, 3].map(() => store.getState().toggleGlovesMode()));

    expect(store.getState().glovesMode).toBe(true);
    expect((await data.getPreferences()).gloves_mode).toBe(true);
  });
});
