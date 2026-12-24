import { useStore } from "zustand";
import { displayModeStore } from "../stores/display-mode-store.ts";

export function SaveErrorNotice() {
  const saveFailed = useStore(displayModeStore, (state) => state.saveFailed);

  return (
    <div
      className={
        saveFailed
          ? "flex items-center justify-between gap-4 bg-warning-bg px-6 py-2 text-warning-text"
          : undefined
      }
    >
      {/* Always on the page: screen readers announce changes to a region they already know. */}
      <p role="status">
        {saveFailed &&
          "No se ha podido guardar el modo guantes en este dispositivo. El cambio durará hasta que cierres la app."}
      </p>
      {saveFailed && (
        <button
          type="button"
          onClick={() => displayModeStore.getState().dismissSaveError()}
          className="min-h-(--touch-target-min) min-w-(--touch-target-min) shrink-0 cursor-pointer rounded-xl border border-warning-text px-4 font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Cerrar aviso
        </button>
      )}
    </div>
  );
}
