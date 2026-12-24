import { createStore, type StoreApi } from "zustand/vanilla";
import { dataStore, type DataStore } from "../data";

export interface DisplayModeState {
  glovesMode: boolean; // false until something valid is loaded
  saveFailed: boolean; // true while the notice must be shown
  load(): Promise<void>; // never rejects; resolves in 1 s at most
  toggleGlovesMode(): Promise<void>; // changes the mode at once, then saves; never rejects
  dismissSaveError(): void;
}

export type DisplayModeStore = StoreApi<DisplayModeState>;

export function createDisplayModeStore(
  data: Pick<DataStore, "getPreferences" | "saveGlovesMode">,
  loadTimeoutMs = 1000,
): DisplayModeStore {
  let lastAttempt = 0;

  return createStore<DisplayModeState>()((set, get) => ({
    glovesMode: false,
    saveFailed: false,

    async load() {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), loadTimeoutMs);
      });

      try {
        // The read that loses the race is ignored, so the mode never changes on its own later.
        const preferences = await Promise.race([data.getPreferences(), timeout]);
        if (preferences) set({ glovesMode: preferences.gloves_mode });
      } catch {
        // Unreadable preferences must not stop the app: gloves mode stays off.
      } finally {
        clearTimeout(timer);
      }
    },

    async toggleGlovesMode() {
      const attempt = ++lastAttempt;
      const glovesMode = !get().glovesMode;
      set({ glovesMode });

      // Saves start in tap order, and IndexedDB runs them in that order.
      let saveFailed = false;
      try {
        await data.saveGlovesMode(glovesMode);
      } catch {
        saveFailed = true;
      }
      // Only the latest choice matters: an older result says nothing about it.
      if (attempt === lastAttempt) set({ saveFailed });
    },

    dismissSaveError() {
      set({ saveFailed: false });
    },
  }));
}

// The store used by the app.
export const displayModeStore = createDisplayModeStore(dataStore);
