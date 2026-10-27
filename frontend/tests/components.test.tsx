import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { GameCard } from "@/components/game-card";
import { ErrorState, EmptyState, DemoNotice } from "@/components/states";
import { game } from "./fixtures";
describe("Tarjetas y estados", () => {
  it("enlaza la ficha correcta y muestra estado y equipos", () => {
    render(<GameCard game={game} />);
    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      `/partidos/${game.id}`,
    );
    expect(screen.getByText("Equipo ficticio A")).toBeVisible();
    expect(screen.getByText("Programado")).toBeVisible();
    expect(screen.getByText("18:00")).toBeVisible();
  });
  it("muestra un resultado en vivo", () => {
    render(
      <GameCard
        game={{
          ...game,
          status: "live",
          home_score: 2,
          away_score: 1,
          elapsed: 62,
        }}
      />,
    );
    expect(screen.getByText("En vivo · 62′")).toBeVisible();
    expect(screen.getByRole("link")).toHaveTextContent("2:1");
  });
  it("permite reintentar errores y ofrece un estado vacío claro", () => {
    const retry = vi.fn();
    render(
      <>
        <ErrorState message="API no disponible" retry={retry} />
        <EmptyState />
        <DemoNotice />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(retry).toHaveBeenCalledOnce();
    expect(screen.getByRole("alert")).toHaveTextContent("API no disponible");
    expect(screen.getByText("No hay partidos")).toBeVisible();
    expect(
      screen.getByText(/Equipos, resultados e historial son ficticios/),
    ).toBeVisible();
  });
});
