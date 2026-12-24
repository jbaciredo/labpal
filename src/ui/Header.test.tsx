import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { dataStore } from "../data";
import { displayModeStore } from "../stores/display-mode-store";
import { Header } from "./Header";

function glovesSwitch() {
  return screen.getByRole("switch", { name: "Modo guantes" });
}

beforeEach(() => {
  displayModeStore.setState(displayModeStore.getInitialState(), true);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Header", () => {
  test("shows the gloves mode switch with its icon, label and indicator", () => {
    render(<Header title="LabPal" />);

    const toggle = glovesSwitch();
    expect(toggle).toHaveTextContent("Modo guantes");
    expect(toggle.querySelector("svg")).toBeInTheDocument();
    expect(toggle.querySelector('[data-part="track"]')).toBeInTheDocument();
    expect(toggle).not.toBeChecked();
  });

  test("one tap turns gloves mode on and another turns it off", () => {
    render(<Header title="LabPal" />);

    fireEvent.click(glovesSwitch());
    expect(glovesSwitch()).toBeChecked();
    expect(displayModeStore.getState().glovesMode).toBe(true);

    fireEvent.click(glovesSwitch());
    expect(glovesSwitch()).not.toBeChecked();
    expect(displayModeStore.getState().glovesMode).toBe(false);
  });

  test("announces the save error without moving the focus", async () => {
    vi.spyOn(dataStore, "saveGlovesMode").mockRejectedValue(new Error("write failed"));
    render(<Header title="LabPal" />);
    // The live region must exist before the message, or it may not be announced.
    const notice = screen.getByRole("status");
    expect(notice).toBeEmptyDOMElement();

    glovesSwitch().focus();
    fireEvent.click(glovesSwitch());

    await waitFor(() =>
      expect(notice).toHaveTextContent(
        "No se ha podido guardar el modo guantes en este dispositivo. El cambio durará hasta que cierres la app.",
      ),
    );
    expect(glovesSwitch()).toHaveFocus();
  });
});
