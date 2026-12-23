import { describe, expect, test, vi } from "vitest";
import { requestPersistentStorage } from "./persistence";

function fakeStorage(persisted: boolean, granted: boolean): StorageManager {
  return {
    persisted: vi.fn().mockResolvedValue(persisted),
    persist: vi.fn().mockResolvedValue(granted),
  } as unknown as StorageManager;
}

describe("requestPersistentStorage", () => {
  test("asks the browser for persistent storage", async () => {
    const storage = fakeStorage(false, true);

    expect(await requestPersistentStorage(storage)).toBe(true);
    expect(storage.persist).toHaveBeenCalledOnce();
  });

  test("does not ask again when storage is already persistent", async () => {
    const storage = fakeStorage(true, true);

    expect(await requestPersistentStorage(storage)).toBe(true);
    expect(storage.persist).not.toHaveBeenCalled();
  });

  test("reports when the browser refuses", async () => {
    expect(await requestPersistentStorage(fakeStorage(false, false))).toBe(false);
  });

  test("does nothing when the API is missing", async () => {
    expect(await requestPersistentStorage(undefined)).toBe(false);
    expect(await requestPersistentStorage({} as StorageManager)).toBe(false);
  });

  test("does not fail when the browser throws", async () => {
    const storage = {
      persisted: vi.fn().mockRejectedValue(new Error("Not allowed")),
      persist: vi.fn(),
    } as unknown as StorageManager;

    expect(await requestPersistentStorage(storage)).toBe(false);
  });
});
