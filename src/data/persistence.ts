// Asks the browser to keep the app data even when the device runs low on space.
// Without it, the browser may delete the stored protocols and progress on its own.
// Returns whether the data is protected. Never throws: the app works either way.
export async function requestPersistentStorage(
  storage: StorageManager | undefined = globalThis.navigator?.storage,
): Promise<boolean> {
  if (typeof storage?.persist !== "function") {
    return false;
  }
  try {
    if (await storage.persisted()) {
      return true;
    }
    return await storage.persist();
  } catch {
    return false;
  }
}
