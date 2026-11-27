import { test, expect } from "@playwright/test";

test("perfil local sin credenciales muestra historial pendiente y catálogo vacío", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByText(
      /Perfil local sin servicios externos\. Importa el historial gratuito/,
    ),
  ).toBeVisible();
  await expect(
    page.getByText("No hay partidos", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Modo demo.")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: /^Analizar .+ contra / }),
  ).toHaveCount(0);
  const health = await page.request.get("http://127.0.0.1:8000/api/v1/health");
  expect((await health.json()).demo).toBe(false);
  await page.getByText("Experimental", { exact: true }).click();
  await page
    .getByRole("link", { name: "Análisis de riesgo", exact: true })
    .click();
  await expect(page.getByText("Sin encuentros para analizar")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: "../docs/live-pending.png", fullPage: true });
  await page
    .getByRole("link", { name: "Analizar equipos", exact: true })
    .click();
  await expect(
    page.getByText("Faltan equipos con datos disponibles"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Analizar enfrentamiento", exact: true }),
  ).toHaveCount(0);
});
