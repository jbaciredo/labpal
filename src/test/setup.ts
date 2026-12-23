// In-memory IndexedDB for tests: jsdom does not provide one. Must load first.
import "fake-indexeddb/auto";
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Unmount rendered components after each test so tests do not affect each other.
afterEach(() => {
  cleanup();
});
