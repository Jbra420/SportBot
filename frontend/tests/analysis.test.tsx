import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { TeamComparison } from "@/features/analysis/team-comparison";
import { GameCard } from "@/components/game-card";
import { formatEventDate } from "@/lib/utils";
import { gameSchema } from "@/types/domain";
import type { TeamPerformance } from "@/types/analysis";
import { game } from "./fixtures";

const empty = {
  played: 0,
  wins: 0,
  draws: 0,
  losses: 0,
  goals_for: 0,
  goals_against: 0,
  goals_for_per_game: null,
  goals_against_per_game: null,
  clean_sheets: 0,
  scored_games: 0,
  form: [],
};
const row: TeamPerformance = {
  team: game.home,
  overall: {
    ...empty,
    played: 9,
    wins: 9,
    goals_for: 18,
    goals_for_per_game: 2,
  },
  home: { ...empty, played: 4, wins: 4, goals_for: 12, goals_for_per_game: 3 },
  away: empty,
};

it("compara muestras de localía independientes y distingue ausencia de promedio", () => {
  render(<TeamComparison teams={[row, { ...row, team: game.away }]} />);
  const first = within(screen.getByTestId("team-comparison-0"));
  const second = within(screen.getByTestId("team-comparison-1"));
  expect(first.getByText("2.00")).toBeVisible();
  fireEvent.change(first.getByLabelText("Localía del equipo 1"), {
    target: { value: "home" },
  });
  expect(first.getByText("3.00")).toBeVisible();
  expect(second.getByText("2.00")).toBeVisible();
  fireEvent.change(first.getByLabelText("Localía del equipo 1"), {
    target: { value: "away" },
  });
  expect(first.getAllByText("Sin muestra")).toHaveLength(2);
  expect(first.queryByText("0.00")).toBeNull();
});

it("conserva la fecha sin convertir el ancla técnica en una hora real", () => {
  const historical = {
    ...game,
    starts_at: "2024-08-16T12:00:00Z",
    time_precision: "date" as const,
  };
  render(<GameCard game={historical} />);
  expect(screen.getByRole("link")).toHaveTextContent("2024");
  expect(screen.queryByText("07:00")).toBeNull();
  expect(formatEventDate(historical)).toContain("16");
  expect(
    gameSchema.parse({ ...game, time_precision: undefined }).time_precision,
  ).toBe("exact");
  expect(
    gameSchema.safeParse({ ...historical, time_precision: "approximate" })
      .success,
  ).toBe(false);
});
