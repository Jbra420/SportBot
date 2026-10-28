import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Chat } from "@/features/chat/chat";
import { game } from "./fixtures";

vi.mock("next/navigation", () => ({
  useSearchParams: () =>
    new URLSearchParams({
      competition: game.competition.id,
      team: game.home.id,
      season: "2026",
      sample: "last5",
      metric: "goals_for",
      venue: "home",
      threshold: "2.5",
    }),
}));
afterEach(() => vi.unstubAllGlobals());

it("habilita el informe local sin claves y transmite los filtros al backend local", async () => {
  const mock = vi.fn(async (...args: [url: string, options?: RequestInit]) => ({
    ok: true,
    json: async () =>
      args[0].endsWith("/health")
        ? {
            status: "ok",
            demo: true,
            timezone: "America/Guayaquil",
            server_time: game.source.updated_at,
            storage: "sqlite-local",
            data: { mode: "demo", league: 39, season: 2026, message: "Demo" },
            providers: {
              football: "demo",
              openai: "not_configured",
              nba: "coming_soon",
            },
            assistant: { mode: "local", available: true },
            external_services_enabled: false,
          }
        : {
            thread_id: "00000000-0000-4000-8000-000000000020",
            message: "Informe local de muestra: 3 resultados válidos.",
            sources: [game.source],
            tool_calls: 1,
            updated_at: game.source.updated_at,
            mode: "local",
          },
  }));
  vi.stubGlobal("fetch", mock);
  render(<Chat />);
  expect(
    await screen.findByText("Asistente local · sin APIs externas"),
  ).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Generar informe de esta muestra" }),
  );
  expect(
    await screen.findByText("Informe local de muestra: 3 resultados válidos."),
  ).toBeVisible();
  await waitFor(() =>
    expect(mock.mock.calls.some(([url]) => url.endsWith("/chat"))).toBe(true),
  );
  const request = mock.mock.calls.find(([url]) => url.endsWith("/chat"))!;
  const payload = JSON.parse(String(request[1]?.body));
  expect(payload.local_query.filters).toMatchObject({
    team: game.home.id,
    sample: "last5",
    metric: "goals_for",
    venue: "home",
    threshold: 2.5,
  });
  expect(payload.local_query.competition_id).toBe(game.competition.id);
  expect(
    mock.mock.calls.every(([url]) => url.startsWith("http://localhost:8000/")),
  ).toBe(true);
});
