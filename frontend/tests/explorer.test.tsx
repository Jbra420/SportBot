import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PerformanceChart } from "@/features/explorer/performance-chart";
import { ReportView } from "@/features/explorer/report-view";
import { reportMarkdown } from "@/features/explorer/export-report";
import { useSavedExplorations } from "@/hooks/use-saved-explorations";
import { explorerFiltersSchema } from "@/types/explorer";
import { explorerReport } from "./explorer-fixture";

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

it("cada barra enlaza a su partido y conserva ceros observados", () => {
  const r = explorerReport();
  render(<PerformanceChart sample={r.primary} threshold={2.5} />);
  expect(
    screen.getByRole("img", { name: /1 de 3 resultados por encima/ }),
  ).toBeVisible();
  expect(screen.getAllByRole("link")).toHaveLength(3);
  expect(screen.getAllByRole("link")[0]).toHaveAttribute(
    "href",
    `/partidos/${r.primary.points[0].game_id}`,
  );
  expect(screen.getAllByRole("link")[0]).toHaveAttribute(
    "aria-label",
    expect.stringContaining(": 0; por debajo"),
  );
  expect(screen.queryByText("07:00")).toBeNull();
});

it("muestra el denominador real y no convierte frecuencia en predicción", () => {
  render(<ReportView report={explorerReport()} />);
  expect(screen.getByText("3 / 3")).toBeVisible();
  expect(screen.getByText(/solo hay 3 finalizados/)).toBeVisible();
  expect(screen.getByText("No es probabilidad futura.")).toBeVisible();
  expect(screen.getByText(/DEMO FICTICIO/)).toBeVisible();
});

it("exporta el corte, filtros, fuentes y valores exactos de la captura", () => {
  const r = explorerReport();
  const md = reportMarkdown(r);
  expect(md).toContain(`Corte de observación: ${r.as_of}`);
  expect(md).toContain("Resultados válidos: 3 de 3");
  expect(md).toContain("Por encima: 1; por debajo: 2.");
  expect(md).toContain("DEMO FICTICIO");
  expect(md).toContain(r.sources[0].name);
  expect(md).toContain("| 0 | 0 | 0 |");
});

it("una captura guardada conserva sus números aunque cambie la consulta actual", () => {
  const r = explorerReport();
  function Saved() {
    const store = useSavedExplorations();
    return (
      <>
        <button onClick={() => store.save(r)}>Guardar prueba</button>
        {store.items.map((item) => (
          <p key={item.id}>Media guardada {item.report.primary.mean}</p>
        ))}
        {store.error && <p role="alert">{store.error}</p>}
      </>
    );
  }
  const view = render(<Saved />);
  fireEvent.click(screen.getByRole("button", { name: "Guardar prueba" }));
  r.primary.mean = 99;
  view.rerender(<Saved />);
  expect(screen.getByText("Media guardada 2")).toBeVisible();
  expect(screen.queryByText("Media guardada 99")).toBeNull();
});

it("no destruye favoritos incompatibles al intentar guardar", () => {
  const raw = '{"unsupported":"original"}';
  localStorage.setItem("sportbot.saved-explorations.v1", raw);
  function Saved() {
    const store = useSavedExplorations();
    return (
      <>
        <button onClick={() => store.save(explorerReport())}>
          Guardar prueba
        </button>
        <p role="alert">{store.error}</p>
      </>
    );
  }
  render(<Saved />);
  fireEvent.click(screen.getByRole("button", { name: "Guardar prueba" }));
  expect(localStorage.getItem("sportbot.saved-explorations.v1")).toBe(raw);
  expect(screen.getByRole("alert")).toHaveTextContent("formato incompatible");
});

it("rechaza umbrales enteros o inválidos antes de consultar", () => {
  const r = explorerReport();
  for (const threshold of [2, NaN, Infinity, -0.5])
    expect(
      explorerFiltersSchema.safeParse({ ...r.filters, threshold }).success,
    ).toBe(false);
});
