import { test, expect } from "@playwright/test";
const tomorrow = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guayaquil",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(Date.now() + 86400000));

test("dashboard conectado, filtros, ficha, navegación y vista móvil", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Panorama deportivo." }),
  ).toBeVisible();
  await expect(page.getByText("Modo demo.")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /^Analizar .+ contra / }).first(),
  ).toBeVisible();
  await page.getByLabel("Filtrar país").selectOption("Ecuador");
  await expect(
    page.getByRole("link", { name: /^Analizar .+ contra / }),
  ).toHaveCount(4);
  await page.getByLabel("Filtrar país").selectOption("");
  await expect(
    page.getByRole("link", { name: /^Analizar .+ contra / }),
  ).toHaveCount(8);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "../docs/dashboard-desktop.png",
    fullPage: true,
  });
  await page.getByLabel("Buscar equipo").fill("NoExisteEquipo");
  await expect(page.getByText("No hay partidos")).toBeVisible();
  await page.getByLabel("Buscar equipo").fill("");
  await page.getByRole("button", { name: "Próximos", exact: true }).click();
  await page
    .getByRole("link", { name: /^Analizar .+ contra / })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Probabilidades del encuentro" }),
  ).toBeVisible();
  await expect(page.getByText("Cobertura y fuentes")).toBeVisible();
  await expect(
    page.locator(".market-row").filter({ hasText: "Ambos marcan · Sí" }),
  ).toBeVisible();
  await page.getByLabel("Número de partidos históricos").selectOption("10");
  await page.getByRole("link", { name: "Asistente", exact: true }).click();
  await expect(
    page.getByText("Asistente local · sin APIs externas"),
  ).toBeVisible();
  await expect(page.getByLabel("Tu mensaje")).toBeEnabled();
  await page.getByRole("link", { name: "Historial", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Historial de pronósticos" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: /^Analizar .+ contra / }).first(),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "../docs/dashboard-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Abrir menú" }).click();
  await expect(
    page.getByRole("link", { name: "Competiciones", exact: true }),
  ).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("preferencias persistentes y módulo NBA reservado", async ({ page }) => {
  await page.goto("/configuracion");
  const compact = page.getByRole("checkbox", {
    name: "Tarjetas de partidos compactas",
  });
  await compact.check();
  await page.getByRole("button", { name: "Guardar preferencia" }).click();
  await page.reload();
  await expect(compact).toBeChecked();
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-compact", "true");
  await page.getByRole("link", { name: "NBA Pronto" }).click();
  await expect(
    page.getByRole("heading", { name: "NBA · Próximamente" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "⚽ Fútbol" }).click();
  await expect(
    page.getByRole("link", { name: /^Analizar .+ contra / }).first(),
  ).toBeVisible();
});

test("simulador con validación y cálculo real en FastAPI", async ({ page }) => {
  await page.goto("/combinadas");
  await page.getByLabel("Fecha de selecciones").fill(tomorrow());
  await page.getByRole("button", { name: "Analizar combinada" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: /cuotas|Selecciona/ }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Partido selección 1").locator("option"),
  ).not.toHaveCount(1);
  await page.getByLabel("Partido selección 1").selectOption({ index: 1 });
  await expect(
    page.getByLabel("Mercado selección 1").locator("option"),
  ).not.toHaveCount(1);
  await page.getByLabel("Mercado selección 1").selectOption("home");
  await page.getByLabel("Cuota selección 1").fill("2");
  await page.getByRole("button", { name: "Añadir selección" }).click();
  await page.getByLabel("Partido selección 2").selectOption({ index: 1 });
  await expect(
    page.getByLabel("Mercado selección 2").locator("option"),
  ).not.toHaveCount(1);
  await page.getByLabel("Mercado selección 2").selectOption("over25");
  await page.getByLabel("Cuota selección 2").fill("1.5");
  await page.getByRole("button", { name: "Analizar combinada" }).click();
  await expect(page.getByText("30.00 u.")).toBeVisible();
  await expect(page.getByText("+20.00 u.")).toBeVisible();
  await expect(
    page.getByText(/Selecciones del mismo partido están correlacionadas/),
  ).toBeVisible();
});

test("error de API y reintento", async ({ page }) => {
  await page.route("**/api/v1/games?**", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: { message: "Proveedor temporalmente no disponible" },
      }),
    }),
  );
  await page.goto("/");
  await expect(
    page.getByRole("alert").filter({ hasText: "Proveedor" }),
  ).toContainText("Proveedor temporalmente no disponible");
  await page.unroute("**/api/v1/games?**");
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(
    page.getByRole("link", { name: /^Analizar .+ contra / }).first(),
  ).toBeVisible();
});

test("riesgo y cuotas teóricas: comparación explicada, histórico y móvil", async ({
  page,
}) => {
  await page.goto("/pronosticos");
  await expect(page).toHaveURL(/\/analisis$/);
  await expect(
    page.getByRole("heading", { name: "Análisis de riesgo" }),
  ).toBeVisible();
  await page.getByLabel("Partido análisis 1").selectOption({ index: 1 });
  await expect(
    page.getByLabel("Mercado análisis 1").locator("option"),
  ).not.toHaveCount(1);
  await page.getByLabel("Mercado análisis 1").selectOption("home");
  // First fixture is already in play: explicit abstention is the expected result.
  await page
    .getByRole("button", { name: "Analizar riesgo", exact: true })
    .click();
  await expect(page.getByTestId("risk-card")).toHaveCount(1);
  await expect(
    page.getByText("No evaluable.", { exact: true }).first(),
  ).toBeVisible();
  await page.goto("/");
  await page.getByLabel("Fecha de partidos").fill(tomorrow());
  await page.getByRole("button", { name: "Próximos", exact: true }).click();
  await page
    .getByRole("link", { name: /^Analizar .+ contra / })
    .first()
    .click();
  const card = page.getByTestId("risk-card");
  await expect(
    card.getByText("Cuota justa teórica", { exact: true }),
  ).toBeVisible();
  await expect(
    card.getByText("Incertidumbre de la estimación", { exact: true }),
  ).toBeVisible();
  await expect(card.getByText(/Sin cuantificar · experimental/)).toBeVisible();
  await page
    .getByLabel("Selección para análisis de riesgo")
    .selectOption("under25");
  await expect(
    card.getByRole("heading", { name: /Menos de 2.5 goles/ }),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "../docs/risk-desktop.png",
    fullPage: true,
    animations: "disabled",
  });
  await card.screenshot({
    style: ".site-header { visibility: hidden; }",
    path: "../docs/risk-card-desktop.png",
    animations: "disabled",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    card.getByText("Cuota justa teórica", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "../docs/risk-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  await card.screenshot({
    style: ".site-header { visibility: hidden; }",
    path: "../docs/risk-card-mobile.png",
    animations: "disabled",
  });
});

test("comparador usa probabilidades y cuotas del backend, sin modelo conjunto", async ({
  page,
}) => {
  await page.goto("/analisis");
  await page.getByLabel("Fecha de análisis").fill(tomorrow());
  await page.getByLabel("Partido análisis 1").selectOption({ index: 1 });
  await expect(
    page.getByLabel("Mercado análisis 1").locator("option"),
  ).not.toHaveCount(1);
  await page.getByLabel("Mercado análisis 1").selectOption("over25");
  await page.getByRole("button", { name: "Añadir escenario" }).click();
  await page.getByLabel("Partido análisis 2").selectOption({ index: 1 });
  await expect(
    page.getByLabel("Mercado análisis 2").locator("option"),
  ).not.toHaveCount(1);
  await page.getByLabel("Mercado análisis 2").selectOption("under25");
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/risk/analyze") && r.request().method() === "POST",
  );
  await page
    .getByRole("button", { name: "Analizar riesgo", exact: true })
    .click();
  const body = await (await response).json();
  expect(body.joint_probability).toBeNull();
  expect(body.joint_fair_odds).toBeNull();
  expect(body.items.every((r: { available: boolean }) => r.available)).toBe(
    true,
  );
  await expect(page.getByTestId("risk-card")).toHaveCount(2);
  await expect(page.getByText(/Incompatibles en 90 minutos/)).toBeVisible();
  const first = page.getByTestId("risk-card").first();
  await expect(
    first.getByText(body.items[0].fair_odds.toFixed(2), { exact: true }),
  ).toBeVisible();
  expect(body.items[0].fair_odds * body.items[0].probability).toBeCloseTo(
    1,
    12,
  );
  const saved = await page.request.get(
    `http://127.0.0.1:8000/api/v1/risk/${body.items[0].id}`,
  );
  expect((await saved.json()).prediction_id).toBe(body.items[0].prediction_id);
});
