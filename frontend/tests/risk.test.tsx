import React from "react";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { RiskCard } from "@/features/risk/risk-card";
import { riskSchema, type Risk } from "@/types/risk";
import { game } from "./fixtures";

const report: Risk = {
  id: game.id,
  risk_version: "1.0.0",
  game_id: game.id,
  event: "Equipos ficticios A — B",
  market: "home",
  label: "Victoria local",
  rules: "90 minutos; sin prórroga ni anulaciones modeladas.",
  assessed_at: game.starts_at,
  prediction_id: game.id,
  model: "football-poisson",
  model_version: "1.1.0",
  prediction_created_at: game.starts_at,
  available: true,
  reason: null,
  probability: 0.8,
  failure_probability: 0.2,
  fair_odds: 1.25,
  odds_basis: "Cuota teórica individual, margen cero. No es comercial.",
  uncertainty: "Sin cuantificar · experimental / validación insuficiente",
  evidence: {
    league_games: 40,
    home_at_home: 8,
    away_at_away: 8,
    first_event_at: null,
    last_event_at: null,
    latest_observed_at: null,
    age_days: null,
    coverage: {},
    scope: "Fixture explícito de pruebas",
  },
  validation: {
    status: "experimental",
    message: "No hay calibración real validada.",
    observations: 0,
    brier_score: null,
    log_loss: null,
    demo: true,
  },
  observed_for: ["Se cumplió en 4 partidos de prueba."],
  observed_against: ["Falló en otros 4 partidos de prueba."],
  limitations: ["No implica seguridad."],
  sources: [game.source],
  demo: true,
};

it("muestra cuota backend, riesgo e incertidumbre como dimensiones distintas", () => {
  render(<RiskCard report={report} />);
  expect(screen.getByText("80.0%")).toBeVisible();
  expect(screen.getByText("20.0%")).toBeVisible();
  expect(screen.getByText("1.25")).toBeVisible();
  expect(screen.getByText(/Sin cuantificar · experimental/)).toBeVisible();
  expect(screen.getByText("DEMOSTRACIÓN FICTICIA")).toBeVisible();
  expect(
    screen.queryByText(/alta confianza|apuesta segura/i),
  ).not.toBeInTheDocument();
});

it("abstención presenta el motivo y omite porcentajes y cuotas inexistentes", () => {
  render(
    <RiskCard
      report={{
        ...report,
        available: false,
        reason: "Historial insuficiente",
        probability: null,
        failure_probability: null,
        fair_odds: null,
      }}
    />,
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "No evaluable. Historial insuficiente",
  );
  expect(screen.queryByText("80.0%")).not.toBeInTheDocument();
  expect(screen.queryByText("1.25")).not.toBeInTheDocument();
});

it("rechaza respuestas con números infinitos o probabilidades fuera del dominio", () => {
  expect(riskSchema.safeParse({ ...report, fair_odds: Infinity }).success).toBe(
    false,
  );
  expect(
    riskSchema.safeParse({ ...report, failure_probability: -0.1 }).success,
  ).toBe(false);
  expect(
    riskSchema.safeParse({
      ...report,
      validation: { ...report.validation, status: "validated" },
    }).success,
  ).toBe(false);
});
