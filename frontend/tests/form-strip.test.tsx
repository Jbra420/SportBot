import React from "react";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { FormStrip } from "@/components/form-strip";

const entry = (
  day: string,
  result: "win" | "draw" | "loss",
  goals: [number, number],
) => ({
  game_id: `00000000-0000-4000-8000-0000000000${day}`,
  starts_at: `2025-05-${day}T15:00:00Z`,
  time_precision: "date" as const,
  opponent: `Rival ${day}`,
  venue: "home" as const,
  result,
  goals_for: goals[0],
  goals_against: goals[1],
});

it("ordena la racha del más reciente al más antiguo con texto accesible", () => {
  render(
    <FormStrip
      form={[
        entry("04", "loss", [1, 3]),
        entry("25", "draw", [1, 1]),
        entry("11", "win", [2, 0]),
      ]}
    />,
  );
  const items = screen.getAllByRole("listitem");
  expect(items.map((i) => i.firstChild?.textContent)).toEqual(["E", "G", "P"]);
  expect(items[0]).toHaveTextContent("Empate 1-1 en casa ante Rival 25");
});

it("no muestra nada sin resultados", () => {
  const { container } = render(<FormStrip form={[]} />);
  expect(container).toBeEmptyDOMElement();
});
