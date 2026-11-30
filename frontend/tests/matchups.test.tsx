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
import { matchupMarkdown } from "@/features/matchups/export-matchup";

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
const providerOff = {
  provider: "football-data",
  available: false,
  message: "football-data.org no está activado (FOOTBALL_DATA_ENABLED=false)",
  linked_teams: 0,
  daily_budget: 200,
  used_today: 0,
  cache_hours: 6,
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
      if (url.includes("/providers/")) return response(providerOff);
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

it("muestra lectura y tendencias, distingue cero de ausencia y permite cambiar la comparación", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      response(url.endsWith("/teams") ? catalog : matchupFixture),
    ),
  );
  render(<Matchups />);
  await selectTeams();
  fireEvent.click(
    screen.getByRole("button", { name: "Analizar enfrentamiento" }),
  );
  const summary = await screen.findByTestId("matchup-summary");
  expect(
    within(summary).getByText(matchupFixture.summary[0].text),
  ).toBeVisible();
  const trends = screen.getByTestId("matchup-trends");
  expect(within(trends).getAllByText("0 de 1 partidos")).toHaveLength(3);
  expect(within(trends).getAllByText("Sin muestra")).toHaveLength(4);
  const comparison = screen.getByTestId("matchup-comparison");
  expect(
    within(comparison).getByLabelText(
      `${game.away.name} · Goles a favor por partido`,
    ),
  ).toHaveTextContent("Sin muestra");
  fireEvent.click(
    within(comparison).getByRole("button", { name: "Historial completo" }),
  );
  expect(
    within(comparison).getByLabelText(
      `${game.away.name} · Goles a favor por partido`,
    ),
  ).toHaveTextContent("0.00");
  expect(
    within(comparison).getByRole("button", { name: "Historial completo" }),
  ).toHaveAttribute("aria-pressed", "true");
});

it("conserva favoritos y prepara una pareja sin ejecutar el análisis", async () => {
  const fetchMock = vi.fn(async (url: string) =>
    response(url.endsWith("/teams") ? catalog : matchupFixture),
  );
  vi.stubGlobal("fetch", fetchMock);
  const view = render(<Matchups />);
  await selectTeams();
  fireEvent.click(screen.getByRole("button", { name: "Guardar pareja" }));
  const name = `Preparar ${game.home.name} vs ${game.away.name}`;
  expect(screen.getByRole("button", { name })).toBeVisible();
  view.unmount();
  render(<Matchups />);
  await screen.findByLabelText("Equipo local");
  fireEvent.click(screen.getByRole("button", { name }));
  expect(screen.getByLabelText("Equipo local")).toHaveValue(game.home.id);
  expect(screen.getByLabelText("Equipo visitante")).toHaveValue(game.away.id);
  expect(
    fetchMock.mock.calls.filter(([url]) => url.endsWith("/analyze")),
  ).toHaveLength(0);
  expect(screen.queryByTestId("matchup-report")).toBeNull();
  fireEvent.click(
    screen.getByRole("button", {
      name: `Retirar favorito ${game.home.name} vs ${game.away.name}`,
    }),
  );
  expect(screen.queryByRole("button", { name })).toBeNull();
});

it("conserva almacenamiento incompatible y separa favoritos demo de reales", async () => {
  const key = "sportbot.saved-matchups.v1";
  localStorage.setItem(key, "contenido incompatible");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => response(catalog)),
  );
  const view = render(<Matchups />);
  await selectTeams();
  fireEvent.click(screen.getByRole("button", { name: "Guardar pareja" }));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "se conserva su contenido original",
  );
  expect(localStorage.getItem(key)).toBe("contenido incompatible");
  view.unmount();
  localStorage.setItem(
    key,
    JSON.stringify([
      {
        demo: false,
        selection: { home_team: game.home.id, away_team: game.away.id },
      },
    ]),
  );
  render(<Matchups />);
  await selectTeams();
  expect(screen.queryByRole("button", { name: /^Preparar/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Guardar pareja" }));
  expect(JSON.parse(localStorage.getItem(key)!)).toHaveLength(2);
});

it("exporta el contexto original con fuentes, evidencias, ceros y ausencia de muestra", () => {
  const text = matchupMarkdown(matchupFixture);
  expect(text).toContain(matchupFixture.as_of);
  expect(text).toContain("Método: 1.1.0");
  expect(text).toContain(game.id);
  expect(text).toContain(game.source.name);
  expect(text).toContain("0 : 0");
  expect(text).toContain("Sin muestra");
  expect(text).toContain(matchupFixture.summary[0].text);
  expect(text).not.toMatch(/NaN|undefined|Infinity/);
});

it("respeta el límite de 20 parejas sin eliminar favoritos anteriores", async () => {
  const key = "sportbot.saved-matchups.v1";
  const original = JSON.stringify(
    Array.from({ length: 20 }, (_, i) => ({
      demo: true,
      selection: {
        home_team: game.home.id,
        away_team: `00000000-0000-4000-8000-${String(1000 + i).padStart(12, "0")}`,
      },
    })),
  );
  localStorage.setItem(key, original);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => response(catalog)),
  );
  render(<Matchups />);
  await selectTeams();
  fireEvent.click(screen.getByRole("button", { name: "Guardar pareja" }));
  expect(screen.getByRole("alert")).toHaveTextContent("hasta 20 parejas");
  expect(localStorage.getItem(key)).toBe(original);
});

it("actualiza la forma bajo demanda, resume la fuente y vuelve a analizar", async () => {
  const realCatalog = { ...catalog, demo: false };
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method ?? "GET"} ${url.split("/api/v1")[1]}`);
      if (url.endsWith("/teams")) return response(realCatalog);
      if (url.includes("/providers/"))
        return response({ ...providerOff, available: true, message: "activo" });
      if (url.endsWith("/matchups/refresh"))
        return response({
          provider: "football-data",
          teams: [
            {
              team_id: game.home.id,
              name: game.home.name,
              status: "updated",
              message: "Partidos recientes y próximos actualizados",
              observed_at: game.source.updated_at,
              games_saved: 4,
              already_stored: 1,
              skipped: ["Rival X: existe en tu catálogo sin correspondencia"],
            },
            {
              team_id: game.away.id,
              name: game.away.name,
              status: "unlinked",
              message: "Sin correspondencia verificada con football-data.org",
              observed_at: null,
              games_saved: 0,
              already_stored: 0,
              skipped: [],
            },
          ],
          head_to_head: {
            status: "skipped",
            message: "Los duelos directos requieren ambos equipos vinculados",
            observed_at: null,
            games_saved: 0,
            already_stored: 0,
          },
          requests_used: 1,
          daily_budget: 200,
          cache_hours: 6,
          finished_at: game.source.updated_at,
        });
      return response({ ...matchupFixture, demo: false });
    }),
  );
  render(<Matchups />);
  await selectTeams();
  fireEvent.click(
    await screen.findByRole("button", { name: "Actualizar forma" }),
  );
  const summary = await screen.findByTestId("refresh-summary");
  expect(summary).toHaveTextContent("4 encuentros guardados o actualizados");
  expect(summary).toHaveTextContent("Sin correspondencia verificada");
  expect(summary).toHaveTextContent("1 avisos de correspondencia o datos");
  expect(await screen.findByTestId("matchup-report")).toBeVisible();
  expect(calls).toContain("POST /matchups/refresh");
  expect(calls.indexOf("POST /matchups/refresh")).toBeLessThan(
    calls.indexOf("POST /matchups/analyze"),
  );
});

it("explica cuando la actualización en línea está desactivada", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      response(
        url.endsWith("/teams")
          ? { ...catalog, demo: false }
          : url.includes("/providers/")
            ? providerOff
            : matchupFixture,
      ),
    ),
  );
  render(<Matchups />);
  expect(
    await screen.findByText(/Actualización en línea desactivada/),
  ).toBeVisible();
  expect(screen.queryByRole("button", { name: "Actualizar forma" })).toBeNull();
});
