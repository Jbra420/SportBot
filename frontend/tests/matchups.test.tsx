import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Matchups } from "@/features/matchups/matchups";
import { matchupFixture } from "./matchup-fixture";
import { game } from "./fixtures";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: vi.fn() }),
}));
afterEach(() => vi.unstubAllGlobals());
const third = {
  ...game.home,
  id: "00000000-0000-4000-8000-000000000099",
  name: "Fixture C",
};
const response = (body: unknown, ok = true) => ({ ok, json: async () => body });
const catalog = {
  items: [game.home, game.away, third],
  updated_at: game.source.updated_at,
  demo: true,
};
async function selectTeams() {
  fireEvent.change(await screen.findByLabelText("Equipo local"), {
    target: { value: game.home.id },
  });
  fireEvent.change(screen.getByLabelText("Equipo visitante"), {
    target: { value: game.away.id },
  });
}

it("espera el botón para analizar dos equipos, sin elegir competición, y retira informes al cambiar", async () => {
  const fetchMock = vi.fn(async (...[url]: [string, RequestInit?]) =>
    response(url.endsWith("/teams") ? catalog : matchupFixture),
  );
  vi.stubGlobal("fetch", fetchMock);
  render(<Matchups />);
  await selectTeams();
  const analyze = screen.getByRole("button", {
    name: "Analizar enfrentamiento",
  });
  expect(fetchMock.mock.calls.some(([url]) => url.endsWith("/analyze"))).toBe(
    false,
  );
  expect(screen.queryByRole("combobox", { name: /competición/i })).toBeNull();
  fireEvent.click(analyze);
  const report = await screen.findByTestId("matchup-report");
  const call = fetchMock.mock.calls.find(([url]) => url.endsWith("/analyze"))!;
  expect(JSON.parse(String(call[1]?.body))).toEqual({
    home_team: game.home.id,
    away_team: game.away.id,
  });
  expect(
    within(report).getByText(/No se han actualizado proveedores externos/),
  ).toBeVisible();
  expect(
    within(report).getByText(/No hay enfrentamientos directos finalizados/),
  ).toBeVisible();
  expect(within(report).getByText("0 : 0")).toBeVisible();
  expect(within(report).getByText(/Solo hay 1 encuentros/)).toBeVisible();
  expect(
    within(report).getByText(/Sin resultados anteriores disponibles/),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("Equipo visitante"), {
    target: { value: third.id },
  });
  expect(screen.queryByTestId("matchup-report")).toBeNull();
  expect(
    fetchMock.mock.calls.filter(([url]) => url.endsWith("/analyze")),
  ).toHaveLength(1);
});

it("no muestra una respuesta tardía para equipos que ya cambiaron", async () => {
  let resolveReport!: (value: ReturnType<typeof response>) => void;
  const fetchMock = vi.fn((url: string) =>
    url.endsWith("/teams")
      ? Promise.resolve(response(catalog))
      : new Promise<ReturnType<typeof response>>((resolve) => {
          resolveReport = resolve;
        }),
  );
  vi.stubGlobal("fetch", fetchMock);
  render(<Matchups />);
  await selectTeams();
  fireEvent.click(
    screen.getByRole("button", { name: "Analizar enfrentamiento" }),
  );
  await waitFor(() => expect(resolveReport).toBeDefined());
  fireEvent.change(screen.getByLabelText("Equipo visitante"), {
    target: { value: third.id },
  });
  await act(async () => {
    resolveReport(response(matchupFixture));
  });
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Analizar enfrentamiento" }),
    ).toBeEnabled(),
  );
  expect(screen.queryByTestId("matchup-report")).toBeNull();
});

it("conserva la selección y permite reintentar tras un error", async () => {
  let first = true;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("/teams")) return response(catalog);
      if (first) {
        first = false;
        return response(
          { error: { message: "Error de lectura temporal" } },
          false,
        );
      }
      return response(matchupFixture);
    }),
  );
  render(<Matchups />);
  await selectTeams();
  fireEvent.click(
    screen.getByRole("button", { name: "Analizar enfrentamiento" }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Error de lectura temporal",
  );
  expect(screen.getByLabelText("Equipo local")).toHaveValue(game.home.id);
  fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByTestId("matchup-report")).toBeVisible();
});

it("muestra base vacía sin inventar equipos y exige dos selecciones distintas", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => response({ ...catalog, items: [], demo: false })),
  );
  const view = render(<Matchups />);
  expect(
    await screen.findByText("Faltan equipos con datos disponibles"),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Analizar enfrentamiento" }),
  ).toBeNull();
  view.unmount();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => response(catalog)),
  );
  render(<Matchups />);
  const local = await screen.findByLabelText("Equipo local");
  expect(
    screen.getByRole("button", { name: "Analizar enfrentamiento" }),
  ).toBeDisabled();
  fireEvent.change(local, { target: { value: game.home.id } });
  expect(
    within(screen.getByLabelText("Equipo visitante")).queryByRole("option", {
      name: game.home.name,
    }),
  ).toBeNull();
  expect(
    screen.getByRole("button", { name: "Analizar enfrentamiento" }),
  ).toBeDisabled();
});
