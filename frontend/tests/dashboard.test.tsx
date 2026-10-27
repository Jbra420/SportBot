import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Dashboard } from "@/features/dashboard/dashboard";
import { game } from "./fixtures";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: vi.fn() }),
}));
afterEach(() => vi.unstubAllGlobals());
it("carga partidos y envía filtros al backend", async () => {
  const fetchMock = vi.fn(async (url: string) => ({
    ok: true,
    json: async () =>
      url.includes("competitions")
        ? { items: [game.competition], total: 1, demo: true }
        : url.includes("predictions")
          ? {
              id: "demo",
              game_id: game.id,
              model: "football-poisson",
              version: "1",
              created_at: game.starts_at,
              available: false,
              reason: "Sin historial",
              markets: [],
              expected_goals: {},
              scores: [],
              warnings: [],
              sources: [game.source],
              demo: true,
            }
          : {
              items: url.includes("search=SinEquipo") ? [] : [game],
              total: url.includes("search=SinEquipo") ? 0 : 1,
              page: 1,
              page_size: 100,
              updated_at: game.source.updated_at,
              demo: true,
            },
  }));
  vi.stubGlobal("fetch", fetchMock);
  render(<Dashboard />);
  expect(
    await screen.findByRole("link", { name: /Analizar Equipo ficticio A/ }),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("Buscar equipo"), {
    target: { value: "SinEquipo" },
  });
  expect(await screen.findByText("No hay partidos")).toBeVisible();
  await waitFor(() =>
    expect(
      fetchMock.mock.calls.some(([url]) => url.includes("search=SinEquipo")),
    ).toBe(true),
  );
  expect(screen.getByLabelText("Filtrar país")).toBeVisible();
  expect(screen.getByLabelText("Filtrar liga")).toBeVisible();
});
