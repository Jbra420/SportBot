import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AIQuotaBadge } from "@/components/ai-quota";

afterEach(() => vi.unstubAllGlobals());
const status = {
  provider: "gemini",
  available: true,
  message: "Gemini activo",
  model: "gemini-3.5-flash-lite",
  day: "2026-11-30",
  requests_used: 11,
  requests_limit: 15,
  requests_per_minute: 4,
  tokens_used: 5000,
  tokens_limit: 200000,
  remote_exhausted: false,
  resets_at: "2026-12-01T08:00:00Z",
};
const stub = (body: unknown) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => body })),
  );

it("muestra el cupo diario y avisa cuando queda poco", async () => {
  stub(status);
  render(<AIQuotaBadge />);
  const badge = await screen.findByRole("link", { name: /IA 11\/15/ });
  expect(badge).toHaveClass("low");
  expect(badge).toHaveAttribute("href", "/configuracion");
});

it("no aparece mientras Gemini está desactivado", async () => {
  stub({
    ...status,
    available: false,
    message: "Gemini no está activado (GEMINI_ENABLED=false)",
    requests_used: 0,
  });
  const { container } = render(<AIQuotaBadge />);
  await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalled());
  expect(container).toBeEmptyDOMElement();
});
