import {
  test,
  expect,
  type Page,
  type APIRequestContext,
} from "@playwright/test";
import { readFile } from "node:fs/promises";

async function teams(request: APIRequestContext) {
  const catalog = await (
    await request.get("http://127.0.0.1:8000/api/v1/matchups/teams")
  ).json();
  return {
    home: catalog.items.find((t: { name: string }) => t.name === "Liverpool FC")
      .id as string,
    away: catalog.items.find((t: { name: string }) => t.name === "Arsenal FC")
      .id as string,
    other: catalog.items.find((t: { name: string }) => t.name === "Chelsea FC")
      .id as string,
  };
}
async function choose(page: Page, home: string, away: string) {
  await page.getByLabel("Equipo local", { exact: true }).selectOption(home);
  await page.getByLabel("Equipo visitante", { exact: true }).selectOption(away);
}

test("equipos primero: botón explícito, últimos cinco y dos duelos reales, escritorio y móvil", async ({
  page,
  request,
}) => {
  const s = await teams(request),
    posts: string[] = [],
    outside: string[] = [],
    errors: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/matchups/analyze")) posts.push(r.method());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (
      ["http:", "https:"].includes(url.protocol) &&
      !["localhost", "127.0.0.1"].includes(url.hostname)
    ) {
      outside.push(url.hostname);
      return route.abort();
    }
    return route.continue();
  });
  await page.goto("/");
  await page
    .getByRole("link", { name: "Seleccionar equipos", exact: true })
    .click();
  await expect(page).toHaveURL(/\/enfrentamientos$/);
  await expect(
    page.getByRole("button", { name: "Analizar enfrentamiento", exact: true }),
  ).toBeDisabled();
  await choose(page, s.home, s.away);
  expect(posts).toEqual([]);
  const received = page.waitForResponse(
    (r) =>
      r.url().endsWith("/matchups/analyze") && r.request().method() === "POST",
  );
  await page
    .getByRole("button", { name: "Analizar enfrentamiento", exact: true })
    .click();
  const response = await received,
    body = await response.json();
  expect(response.status()).toBe(200);
  expect(response.request().postDataJSON()).toEqual({
    home_team: s.home,
    away_team: s.away,
  });
  expect(body.demo).toBe(false);
  expect(body.home.overall.played).toBe(38);
  expect(body.head_to_head.selected_games).toBe(2);
  expect(body.head_to_head.performance.draws).toBe(2);
  const report = page.getByTestId("matchup-report");
  const hero = page.getByTestId("matchup-hero");
  await expect(hero).toBeVisible();
  await expect(hero.locator(".form-aura")).toHaveCount(2);
  await expect(hero.getByText(/DUELOS DIRECTOS/)).toBeVisible();
  await expect(report).toBeVisible();
  await expect(
    page.getByTestId("matchup-home").getByText("5 de 5", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByTestId("matchup-away").getByText("5 de 5", { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("matchup-home").getByRole("link")).toHaveCount(
    5,
  );
  await expect(
    page.getByTestId("matchup-head-to-head").getByRole("link"),
  ).toHaveCount(2);
  await expect(
    report.getByText(/No se han actualizado proveedores externos/),
  ).toContainText("2025");
  await expect(
    report.getByText(/No hay un próximo encuentro entre estos equipos/),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "../docs/matchup-desktop.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByTestId("matchup-home")
    .screenshot({ path: "../docs/matchup-mobile.png", animations: "disabled" });
  const first = page
    .getByTestId("matchup-head-to-head")
    .getByRole("link")
    .first();
  const href = await first.getAttribute("href");
  await first.click();
  await expect(page).toHaveURL(new RegExp(href!));
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
});

test("cambiar o intercambiar equipos requiere otro clic y recargar conserva selección sin ejecutar", async ({
  page,
  request,
}) => {
  const s = await teams(request);
  await page.goto(`/enfrentamientos?home=${s.home}&away=${s.away}`);
  await expect(page.getByLabel("Equipo local", { exact: true })).toHaveValue(
    s.home,
  );
  await expect(page.getByTestId("matchup-report")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Analizar enfrentamiento", exact: true })
    .click();
  await expect(page.getByTestId("matchup-report")).toBeVisible();
  await page
    .getByLabel("Equipo visitante", { exact: true })
    .selectOption(s.other);
  await expect(page.getByTestId("matchup-report")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Intercambiar equipos", exact: true })
    .click();
  await expect(page.getByLabel("Equipo local", { exact: true })).toHaveValue(
    s.other,
  );
  await expect(
    page.getByLabel("Equipo visitante", { exact: true }),
  ).toHaveValue(s.home);
  await page
    .getByRole("button", { name: "Analizar enfrentamiento", exact: true })
    .click();
  await expect(
    page.getByTestId("matchup-report").getByRole("heading", {
      name: "Chelsea FC vs Liverpool FC",
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Equipo local", { exact: true })).toHaveValue(
    s.other,
  );
  await expect(page.getByTestId("matchup-report")).toHaveCount(0);
});

test("análisis recupera error sin perder los dos equipos", async ({
  page,
  request,
}) => {
  const s = await teams(request);
  await page.route("**/matchups/analyze", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: { message: "Lectura temporalmente no disponible" },
      }),
    }),
  );
  await page.goto("/enfrentamientos");
  await choose(page, s.home, s.away);
  await page
    .getByRole("button", { name: "Analizar enfrentamiento", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Lectura temporalmente" }),
  ).toBeVisible();
  await expect(page.getByLabel("Equipo local", { exact: true })).toHaveValue(
    s.home,
  );
  await expect(
    page.getByLabel("Equipo visitante", { exact: true }),
  ).toHaveValue(s.away);
  await page.unroute("**/matchups/analyze");
  await page.getByRole("button", { name: "Reintentar", exact: true }).click();
  await expect(page.getByTestId("matchup-report")).toBeVisible();
});

test("lectura explicable, comparación, evidencia, favoritos y exportación completa sin red externa", async ({
  page,
  request,
}) => {
  const s = await teams(request);
  const outside: string[] = [],
    errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (
      ["http:", "https:"].includes(url.protocol) &&
      !["localhost", "127.0.0.1"].includes(url.hostname)
    ) {
      outside.push(url.hostname);
      return route.abort();
    }
    return route.continue();
  });
  let analyses = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/matchups/analyze")) analyses++;
  });
  await page.goto("/enfrentamientos");
  await choose(page, s.home, s.away);
  await page
    .getByRole("button", { name: "Guardar pareja", exact: true })
    .click();
  const saved = page.getByRole("button", {
    name: "Preparar Liverpool FC vs Arsenal FC",
    exact: true,
  });
  await expect(saved).toBeVisible();
  const received = page.waitForResponse(
    (r) =>
      r.url().endsWith("/matchups/analyze") && r.request().method() === "POST",
  );
  await page
    .getByRole("button", { name: "Analizar enfrentamiento", exact: true })
    .click();
  const body = await (await received).json();
  expect(body.version).toBe("1.1.0");
  await expect(
    page
      .getByTestId("matchup-summary")
      .getByText(body.summary[0].text, { exact: true }),
  ).toBeVisible();
  const comparison = page.getByTestId("matchup-comparison");
  await comparison
    .getByRole("button", { name: "Local / visitante", exact: true })
    .click();
  await expect(
    comparison.getByText("19 resultados válidos", { exact: true }),
  ).toHaveCount(2);
  const trends = page.getByTestId("matchup-trends");
  await expect(trends.getByRole("heading", { level: 3 })).toHaveCount(4);
  await trends.locator("summary").first().click();
  const evidence = trends.getByRole("link").first();
  await expect(evidence).toBeVisible();
  expect(await evidence.getAttribute("href")).toMatch(
    /^\/partidos\/[0-9a-f-]+$/,
  );
  const jsonDownload = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exportar JSON", exact: true })
    .click();
  const jsonPath = await (await jsonDownload).path();
  expect(JSON.parse(await readFile(jsonPath!, "utf-8"))).toEqual(body);
  const mdDownload = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exportar informe", exact: true })
    .click();
  const mdPath = await (await mdDownload).path();
  const markdown = await readFile(mdPath!, "utf-8");
  expect(markdown).toContain(body.as_of);
  expect(markdown).toContain(body.home.recent.games[0].id);
  expect(markdown).toContain("OpenFootball");
  await page.getByTestId("matchup-summary").screenshot({
    path: "../docs/reference-summary-desktop.png",
    animations: "disabled",
    style: ".site-header { visibility: hidden; }",
  });
  await comparison.screenshot({
    path: "../docs/reference-comparison-desktop.png",
    animations: "disabled",
    style: ".site-header { visibility: hidden; }",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await trends.screenshot({
    path: "../docs/reference-trends-mobile.png",
    animations: "disabled",
    style: ".site-header { visibility: hidden; }",
  });
  await page
    .getByLabel("Equipo visitante", { exact: true })
    .selectOption(s.other);
  await expect(page.getByTestId("matchup-report")).toHaveCount(0);
  await saved.click();
  await expect(
    page.getByLabel("Equipo visitante", { exact: true }),
  ).toHaveValue(s.away);
  expect(analyses).toBe(1);
  await page.reload();
  await expect(
    page.getByRole("button", {
      name: "Preparar Liverpool FC vs Arsenal FC",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByTestId("matchup-report")).toHaveCount(0);
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
});
