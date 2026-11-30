import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MatchupAnalysisReport } from "@/features/matchups/matchup-report";
import { matchupReportSchema } from "@/types/matchup";
import { matchupFixture } from "./matchup-fixture";

afterEach(() => vi.unstubAllGlobals());
const report = matchupReportSchema.parse({ ...matchupFixture, demo: false });
const cited = report.home.recent.games[0];
const ai = {
  provider: "gemini",
  available: true,
  message: "Gemini activo",
  model: "gemini-3.5-flash-lite",
  day: "2026-11-30",
  requests_used: 3,
  requests_limit: 15,
  requests_per_minute: 4,
  tokens_used: 1000,
  tokens_limit: 200000,
  remote_exhausted: false,
  resets_at: "2026-12-01T08:00:00Z",
};
const reading = {
  id: "00000000-0000-4000-8000-0000000000aa",
  version: "1.0.0",
  prompt_version: "lectura-2",
  created_at: "2026-11-30T16:00:00Z",
  as_of: report.as_of,
  model: "gemini-3.5-flash-lite",
  reused: false,
  ai_generated: true,
  home: report.home.team,
  away: report.away.team,
  fingerprint: "abc",
  headline: "Comparativa de forma reciente",
  keys: [
    {
      title: "Racha goleadora",
      text: "Marcó en sus partidos recientes.",
      kind: "goles",
      refs: ["P1"],
      game_ids: [cited.id],
    },
    {
      title: "Sin derrotas",
      text: "Sumó victorias y empates.",
      kind: "forma",
      refs: ["P2"],
      game_ids: [cited.id],
    },
  ],
  limitation: "Muestra pequeña de partidos almacenados.",
  discarded: 1,
  discarded_reasons: ["«X»: contiene cifras que no están en los datos"],
  tokens: { prompt: 2000, output: 300 },
  sources: report.sources,
  demo: false,
};

it("genera la lectura verificada y resalta los partidos citados", async () => {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method ?? "GET"} ${url.split("/api/v1")[1]}`);
      return {
        ok: true,
        json: async () => (url.endsWith("/ai/status") ? ai : reading),
      };
    }),
  );
  render(<MatchupAnalysisReport report={report} />);
  const card = screen.getByTestId("matchup-reading");
  expect(
    await within(card).findByText(/Usa 1 solicitud de IA \(hoy 3\/15\)/),
  ).toBeVisible();
  expect(calls).not.toContain("POST /matchups/reading");
  fireEvent.click(
    within(card).getByRole("button", { name: /Generar lectura/ }),
  );
  expect(
    await within(card).findByText("Comparativa de forma reciente"),
  ).toBeVisible();
  expect(card).toHaveTextContent("1 elementos descartados por la verificación");
  expect(card).toHaveTextContent("Generado por IA · gemini-3.5-flash-lite");
  const key = within(card).getByRole("button", { name: /Racha goleadora/ });
  const game = document.querySelector(`[data-game-id="${cited.id}"]`)!;
  expect(game).not.toHaveAttribute("data-cited");
  fireEvent.click(key);
  expect(key).toHaveAttribute("aria-pressed", "true");
  expect(game).toHaveAttribute("data-cited", "true");
  fireEvent.click(key);
  expect(game).not.toHaveAttribute("data-cited");
});

it("no ofrece la lectura con IA en modo demo", () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ai })),
  );
  render(
    <MatchupAnalysisReport
      report={matchupReportSchema.parse({ ...matchupFixture, demo: true })}
    />,
  );
  expect(screen.queryByTestId("matchup-reading")).toBeNull();
});
