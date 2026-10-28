import { test, expect } from "@playwright/test";

test("historial real: competición, muestras, filtros, paginación y contexto temporal", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByText("No hay partidos", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: /Explorar historial y competiciones/ })
    .click();
  await page.getByLabel("Buscar competición").fill("Premier");
  await page.getByRole("link", { name: "Analizar competición" }).click();
  await expect(
    page.getByRole("heading", { name: "Premier League", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .locator("nav")
      .getByRole("link", { name: "Competiciones", exact: true }),
  ).toHaveClass(/active/);
  await expect(
    page.getByText("Historial real · OpenFootball CC0", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("380", { exact: true })).toBeVisible();
  const compare = page.getByTestId("team-comparison");
  await page
    .getByLabel("Equipo a comparar 1")
    .selectOption({ label: "Liverpool FC" });
  await page
    .getByLabel("Equipo a comparar 2")
    .selectOption({ label: "Arsenal FC" });
  await page.getByLabel("Localía del equipo 1").selectOption("home");
  await page.getByLabel("Localía del equipo 2").selectOption("away");
  await expect(compare.getByText("19", { exact: true })).toHaveCount(2);
  await page.getByLabel("Localía de la tabla").selectOption("home");
  await expect(page.getByRole("rowheader")).toHaveCount(20);
  await compare.screenshot({
    path: "../docs/competition-comparison-desktop.png",
    animations: "disabled",
  });
  const calendar = page.getByTestId("competition-calendar");
  await expect(calendar.getByRole("link", { name: /Analizar/ })).toHaveCount(
    20,
  );
  await expect(calendar.getByText(/Hora sin verificar/)).toHaveCount(20);
  await calendar.getByRole("button", { name: "Siguiente" }).click();
  await expect(calendar.getByText(/Página 2/)).toBeVisible();
  await page
    .getByLabel("Equipo del calendario")
    .selectOption({ label: "Liverpool FC" });
  await expect(calendar.getByText(/Página 1 · 38 registros/)).toBeVisible();
  await page.getByLabel("Periodo del calendario").selectOption("upcoming");
  await expect(
    calendar.getByText("Sin encuentros para este filtro"),
  ).toBeVisible();
  await page.getByLabel("Periodo del calendario").selectOption("finished");
  await expect(calendar.getByRole("link", { name: /Analizar/ })).toHaveCount(
    20,
  );
  await calendar
    .getByRole("link", { name: /Analizar/ })
    .first()
    .click();
  await expect(page.getByText("Hora sin verificar · solo fecha")).toBeVisible();
  await expect(
    page.getByText(/El historial importado hoy no permite reconstruir/),
  ).toBeVisible();
  await expect(page.getByText("No evaluable.", { exact: true })).toBeVisible();
  await expect(
    page.getByTestId("team-comparison").getByText("Sin muestra"),
  ).toHaveCount(4);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByTestId("team-comparison").screenshot({
    style: ".site-header { visibility: hidden; }",
    path: "../docs/historical-context-mobile.png",
    animations: "disabled",
  });
  await page.getByRole("link", { name: /Ver análisis completo/ }).click();
  await expect(
    page.getByRole("heading", { name: "Premier League", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByTestId("team-comparison").screenshot({
    style: ".site-header { visibility: hidden; }",
    path: "../docs/competition-comparison-mobile.png",
    animations: "disabled",
  });
  expect(errors).toEqual([]);
});

test("análisis de competición recupera un error de API", async ({
  page,
  request,
}) => {
  const catalogue = await (
    await request.get("http://127.0.0.1:8000/api/v1/competitions")
  ).json();
  const id = catalogue.items[0].id;
  await page.route("**/api/v1/competitions/*/analysis?**", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: { message: "Análisis temporalmente no disponible" },
      }),
    }),
  );
  await page.goto(`/competiciones/${id}`);
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Análisis temporalmente no disponible" }),
  ).toBeVisible();
  await page.unroute("**/api/v1/competitions/*/analysis?**");
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(
    page.getByRole("heading", { name: "Premier League", exact: true }),
  ).toBeVisible();
});
