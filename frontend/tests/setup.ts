import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import { JSDOM } from "jsdom";
// Node 25 exposes an incomplete global WebStorage without a backing file.
// Use jsdom's browser implementation for both globals; Chromium E2E covers real storage.
const browserStorage = new JSDOM("", { url: "http://localhost:3000" }).window
  .localStorage;
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: browserStorage,
});
Object.defineProperty(window, "localStorage", {
  configurable: true,
  value: browserStorage,
});
afterEach(() => {
  cleanup();
  browserStorage.clear();
});
