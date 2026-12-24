import type { DisplayModeState, DisplayModeStore } from "../stores/display-mode-store";

// Applies the current mode and every later change. Returns a function that stops it.
export function syncDisplayMode(
  store: DisplayModeStore,
  root: HTMLElement = document.documentElement,
): () => void {
  const apply = ({ glovesMode }: DisplayModeState) => {
    if (glovesMode) root.dataset.mode = "gloves";
    else delete root.dataset.mode;
  };

  apply(store.getState());
  return store.subscribe(apply);
}
