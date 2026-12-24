import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { requestPersistentStorage } from "./data";
import { displayModeStore } from "./stores/display-mode-store.ts";
import { syncDisplayMode } from "./ui/display-mode.ts";
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/space-grotesk/wght.css";
import "./styles/index.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element #root not found in index.html");
}

// Keep the stored protocols and progress safe from browser cleanup. The app does not wait for it.
void requestPersistentStorage();

syncDisplayMode(displayModeStore);

// Paint only once the saved mode is known, so the app never shows the other one first.
void displayModeStore
  .getState()
  .load()
  .then(() => {
    createRoot(rootElement).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
