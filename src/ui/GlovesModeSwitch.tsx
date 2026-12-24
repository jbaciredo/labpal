import { useStore } from "zustand";
import { displayModeStore } from "../stores/display-mode-store.ts";

// Sizes come from the display mode; colors come from the state of the switch itself.
export function GlovesModeSwitch() {
  const glovesMode = useStore(displayModeStore, (state) => state.glovesMode);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={glovesMode}
      onClick={() => void displayModeStore.getState().toggleGlovesMode()}
      className="group flex h-(--header-button-size) min-w-(--touch-target-min) shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-border-control bg-surface pr-3 pl-3.5 text-(length:--switch-text-size) font-semibold whitespace-nowrap text-text focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent aria-checked:border-0 aria-checked:bg-accent aria-checked:text-surface motion-safe:transition-transform motion-safe:duration-[90ms] motion-safe:active:scale-[0.97]"
    >
      <svg
        className="size-(--switch-icon-size) shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M8 21v-6.5L5.3 11a1.5 1.5 0 0 1 2.3-1.9L9 10.6V5.5a1.5 1.5 0 0 1 3 0V10V4.5a1.5 1.5 0 0 1 3 0V10V6a1.5 1.5 0 0 1 3 0v8.5A6.5 6.5 0 0 1 12 21z" />
      </svg>
      Modo guantes
      {/* The knob changes side, so the state can be told apart without color. */}
      <span
        data-part="track"
        aria-hidden="true"
        className="flex h-(--switch-track-height) w-(--switch-track-width) shrink-0 items-center justify-start rounded-full bg-switch-track-off p-[3px] group-aria-checked:justify-end group-aria-checked:bg-surface"
      >
        <span
          data-part="knob"
          className="size-(--switch-knob-size) rounded-full bg-surface group-aria-checked:bg-accent"
        />
      </span>
    </button>
  );
}
