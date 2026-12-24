import { describe, expect, test } from "vitest";
import { createDisplayModeStore } from "../stores/display-mode-store";
import { syncDisplayMode } from "./display-mode";

describe("display mode on the page", () => {
  test("mirrors the mode on the root element until stopped", () => {
    const store = createDisplayModeStore({
      getPreferences: () => new Promise(() => {}),
      saveGlovesMode: () => new Promise(() => {}),
    });
    const root = document.createElement("html");

    const stop = syncDisplayMode(store, root);
    expect(root).not.toHaveAttribute("data-mode");

    void store.getState().toggleGlovesMode();
    expect(root).toHaveAttribute("data-mode", "gloves");
    void store.getState().toggleGlovesMode();
    expect(root).not.toHaveAttribute("data-mode");

    stop();
    void store.getState().toggleGlovesMode();
    expect(root).not.toHaveAttribute("data-mode");
  });
});
