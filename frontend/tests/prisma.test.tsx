import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { TeamCrest } from "@/components/prisma/team-crest";
import { FormAura } from "@/components/prisma/form-aura";
import { Meridians } from "@/components/prisma/meridians";
import { PrismaMark } from "@/components/prisma/prisma-mark";
import { game } from "./fixtures";

const crest = "https://crests.football-data.org/64.png";
const form = (["win", "draw", "loss", "win", "win"] as const).map(
  (result, i) => ({
    game_id: `00000000-0000-4000-8000-00000000000${i}`,
    starts_at: `2026-11-2${i}T15:00:00Z`,
    time_precision: "exact" as const,
    opponent: `Rival ${i}`,
    venue: "home" as const,
    result,
    goals_for: 1,
    goals_against: 0,
  }),
);

it("muestra el escudo del proveedor y vuelve al monograma si falla", () => {
  const { container } = render(
    <TeamCrest team={{ ...game.home, crest }} size="lg" />,
  );
  const img = container.querySelector("img")!;
  expect(img).toHaveAttribute("src", crest);
  expect(img).toHaveAttribute("loading", "lazy");
  expect(img).toHaveAttribute("referrerpolicy", "no-referrer");
  fireEvent.error(img);
  expect(container.querySelector("img")).toBeNull();
  expect(container).toHaveTextContent(game.home.short_name);
});

it("el aura describe la racha en texto, del partido más reciente al más antiguo", () => {
  const { container } = render(<FormAura team={game.home} form={form} />);
  const aura = screen.getByRole("img");
  expect(aura.getAttribute("aria-label")).toBe(
    `${game.home.name}: victoria, victoria, derrota, empate, victoria (del más reciente al más antiguo)`,
  );
  const arcs = [...container.querySelectorAll(".aura-ring circle")];
  expect(arcs.map((a) => a.getAttribute("stroke"))).toEqual([
    "var(--win)",
    "var(--win)",
    "var(--loss)",
    "var(--draw)",
    "var(--win)",
  ]);
});

it("los meridianos trazan una línea por duelo con el color del ganador", () => {
  const draw = { ...game, regulation_home: 1, regulation_away: 1 };
  const homeWin = {
    ...game,
    id: "00000000-0000-4000-8000-0000000000a1",
    regulation_home: 2,
    regulation_away: 0,
  };
  const pending = {
    ...game,
    id: "00000000-0000-4000-8000-0000000000a2",
    regulation_home: null,
    regulation_away: null,
  };
  const { container } = render(
    <Meridians games={[draw, homeWin, pending]} homeId={game.home.id} />,
  );
  const pulses = [...container.querySelectorAll(".meridian-pulse")];
  expect(pulses.map((p) => p.getAttribute("stroke"))).toEqual([
    "var(--violet)",
    "var(--gold)",
  ]);
  const { container: empty } = render(
    <Meridians games={[pending]} homeId={game.home.id} />,
  );
  expect(empty).toBeEmptyDOMElement();
});

it("el logo Prisma tiene cinco rayos y es accesible cuando lleva título", () => {
  const { container } = render(<PrismaMark title="SportBot" live />);
  expect(screen.getByRole("img", { name: "SportBot" })).toHaveClass("is-live");
  expect(container.querySelectorAll(".prisma-ray")).toHaveLength(5);
});
