import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Chat } from "@/features/chat/chat";
import { game } from "./fixtures";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
afterEach(() => vi.unstubAllGlobals());

const health = {
  status: "ok",
  demo: false,
  timezone: "America/Guayaquil",
  server_time: game.source.updated_at,
  storage: "sqlite-local",
  data: { mode: "live", league: 39, season: 2024, message: "Real" },
  providers: { football: "live", openai: "not_configured", nba: "coming_soon" },
  assistant: { mode: "gemini", available: true },
  external_services_enabled: false,
};
const ai = {
  provider: "gemini",
  available: true,
  message: "Gemini activo",
  model: "gemini-3.5-flash-lite",
  day: "2026-11-30",
  requests_used: 6,
  requests_limit: 15,
  requests_per_minute: 4,
  tokens_used: 9000,
  tokens_limit: 200000,
  remote_exhausted: false,
  resets_at: "2026-12-01T08:00:00Z",
};

it("muestra el modo Gemini, su cupo y etiqueta la respuesta como IA", async () => {
  const sent: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") sent.push(String(init.body));
      return {
        ok: true,
        json: async () =>
          url.endsWith("/health")
            ? health
            : url.endsWith("/ai/status")
              ? ai
              : {
                  thread_id: "00000000-0000-4000-8000-0000000000bb",
                  message: "Liverpool sumó 3 victorias en sus últimos 5.",
                  sources: [game.source],
                  tool_calls: 1,
                  updated_at: game.source.updated_at,
                  mode: "gemini",
                },
      };
    }),
  );
  render(<Chat />);
  expect(
    await screen.findByText(/Asistente con Gemini · gemini-3.5-flash-lite/),
  ).toBeVisible();
  expect(await screen.findByText(/hoy 6\/15/)).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", {
      name: /Compara la forma reciente de Liverpool y Arsenal/,
    }),
  );
  expect(
    await screen.findByText("Liverpool sumó 3 victorias en sus últimos 5."),
  ).toBeVisible();
  expect(screen.getByText(/Respuesta Gemini · generada por IA/)).toBeVisible();
  expect(sent[0]).toContain("Liverpool y Arsenal");
});
