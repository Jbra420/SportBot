import { test, expect, type APIRequestContext } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function scope(request: APIRequestContext) {
  const catalogue = await (
    await request.get("http://127.0.0.1:8000/api/v1/competitions")
  ).json();
  const competition = catalogue.items[0].id;
  const analysis = await (
    await request.get(
      `http://127.0.0.1:8000/api/v1/competitions/${competition}/analysis`,
    )
  ).json();
  const team = analysis.teams.find(
    (t: { team: { name: string } }) => t.team.name === "Liverpool FC",
  ).team.id;
  const compare = analysis.teams.find(
    (t: { team: { name: string } }) => t.team.name === "Arsenal FC",
  ).team.id;
  const query = new URLSearchParams({
    team,
    season: "2024",
    sample: "last5",
    metric: "goals_for",
    venue: "home",
    threshold: "1.5",
    compare_team: compare,
    compare_venue: "away",
  });
  return {
    competition,
    team,
    compare,
    query,
    path: `/competiciones/${competition}?${query}`,
  };
}

test("explorador calcula muestras, conserva filtros y enlaza cada barra", async ({
  page,
  request,
}) => {
  const s = await scope(request);
  await page.goto(s.path);
  const explorer = page.getByTestId("performance-explorer");
  const primary = explorer.getByTestId("explorer-sample-0");
  await expect(primary.getByText("5 / 5", { exact: true })).toBeVisible();
  const backend = await (
    await request.get(
      `http://127.0.0.1:8000/api/v1/competitions/${s.competition}/explorer?${s.query}`,
    )
  ).json();
  await expect(
    primary.getByText("Media", { exact: true }).locator(".."),
  ).toContainText(backend.primary.mean.toFixed(2));
  await expect(primary.getByRole("img")).toHaveAccessibleName(
    new RegExp(`${backend.primary.above_count} de 5`),
  );
  await expect(primary.locator("svg a")).toHaveCount(5);
  await page.getByLabel("Muestra del explorador").selectOption("last10");
  await expect(primary.getByText("10 / 10", { exact: true })).toBeVisible();
  await page.getByLabel("Equipo a comparar 1").selectOption(s.team);
  await page.getByLabel("Localía del equipo 1").selectOption("home");
  await page.getByLabel("Ventana de forma reciente").selectOption("20");
  await expect(page.getByLabel("Equipo del explorador")).toHaveValue(s.team);
  await expect(page.getByLabel("Muestra del explorador")).toHaveValue("last10");
  await expect(page.getByLabel("Equipo a comparar 1")).toHaveValue(s.team);
  await expect(page.getByLabel("Localía del equipo 1")).toHaveValue("home");
  await page.reload();
  await expect(page.getByLabel("Comparar con otro equipo")).toHaveValue(
    s.compare,
  );
  await expect(primary.getByText("10 / 10", { exact: true })).toBeVisible();
  await explorer.screenshot({
    style: ".site-header { visibility: hidden; }",
    path: "../docs/local-explorer-desktop.png",
    animations: "disabled",
  });
  await page.getByLabel("Muestra del explorador").selectOption("last20");
  await expect(primary.getByText("19 / 19", { exact: true })).toBeVisible();
  await expect(primary.getByText(/solo hay 19 finalizados/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await primary.screenshot({
    style: ".site-header { visibility: hidden; }",
    path: "../docs/local-explorer-mobile.png",
    animations: "disabled",
  });
  const first = primary.locator("svg a").first();
  const href = await first.getAttribute("href");
  await first.click();
  await expect(page).toHaveURL(new RegExp(href!));
  await expect(page.getByText("Hora sin verificar · solo fecha")).toBeVisible();
});

test("capturas locales se conservan y las exportaciones incluyen trazabilidad", async ({
  page,
  request,
}) => {
  const s = await scope(request);
  await page.goto(s.path);
  const explorer = page.getByTestId("performance-explorer");
  await expect(
    explorer
      .getByTestId("explorer-sample-0")
      .getByText("5 / 5", { exact: true }),
  ).toBeVisible();
  await explorer
    .getByRole("button", { name: "Guardar análisis", exact: true })
    .click();
  await expect(
    explorer.getByText("Captura guardada en este navegador."),
  ).toBeVisible();
  const downloading = page.waitForEvent("download");
  await explorer
    .getByRole("button", { name: "Exportar JSON", exact: true })
    .click();
  const download = await downloading;
  const json = JSON.parse(await readFile((await download.path())!, "utf8"));
  expect(json.filters.team).toBe(s.team);
  expect(json.primary.n).toBe(5);
  expect(json.kind).toBe("observed_performance");
  expect(json.sources[0].url).toContain(
    "6a225eabc8be1f7e354faa55befe790fea93332d",
  );
  expect(json.demo).toBe(false);
  const mdDownload = page.waitForEvent("download");
  await explorer
    .getByRole("button", { name: "Exportar informe", exact: true })
    .click();
  const md = await readFile((await (await mdDownload).path())!, "utf8");
  expect(md).toContain(json.as_of);
  expect(md).toContain("Resultados válidos: 5 de 5");
  expect(md).toContain("no es una probabilidad futura");
  await page.getByLabel("Muestra del explorador").selectOption("last20");
  await expect(
    explorer
      .getByTestId("explorer-sample-0")
      .getByText("19 / 19", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await explorer
    .getByRole("button", { name: "Guardados (1)", exact: true })
    .click();
  await explorer
    .getByRole("button", { name: "Ver captura", exact: true })
    .click();
  const saved = explorer.getByTestId("saved-explorer-report");
  await expect(
    saved.getByTestId("explorer-sample-0").getByText("5 / 5", { exact: true }),
  ).toBeVisible();
  await expect(
    saved.getByText("Captura guardada · no recalculada"),
  ).toBeVisible();
  await explorer
    .getByRole("link", { name: "Consultar de nuevo", exact: true })
    .click();
  await expect(page.getByLabel("Muestra del explorador")).toHaveValue("last5");
  await expect(
    explorer
      .getByTestId("explorer-sample-0")
      .getByText("5 / 5", { exact: true }),
  ).toBeVisible();
  await expect(explorer.getByTestId("explorer-report")).toBeVisible();
});

test("asistente explica la muestra y funciona sin solicitudes externas", async ({
  page,
  request,
}) => {
  const s = await scope(request);
  const outside: string[] = [];
  const errors: string[] = [];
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
  await page.goto(s.path);
  await page
    .getByRole("link", { name: "Explicar esta muestra", exact: true })
    .click();
  await expect(
    page.getByText("Asistente local · sin APIs externas"),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Generar informe de esta muestra",
      exact: true,
    })
    .click();
  await expect(page.getByText(/Muestra válida: 5 de 5/)).toBeVisible();
  await expect(
    page.getByText(/Es frecuencia histórica, no probabilidad futura/),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "../docs/local-assistant-desktop.png",
    fullPage: true,
    animations: "disabled",
  });
  const health = await (
    await request.get("http://127.0.0.1:8000/api/v1/health")
  ).json();
  expect(health.external_services_enabled).toBe(false);
  expect(health.assistant).toEqual({ mode: "local", available: true });
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
});

test("explorador recupera errores sin perder filtros", async ({
  page,
  request,
}) => {
  const s = await scope(request);
  await page.route("**/api/v1/competitions/*/explorer?**", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: { message: "Explorador temporalmente no disponible" },
      }),
    }),
  );
  await page.goto(s.path);
  const explorer = page.getByTestId("performance-explorer");
  await expect(explorer.getByRole("alert")).toContainText(
    "Explorador temporalmente no disponible",
  );
  await expect(page.getByLabel("Equipo del explorador")).toHaveValue(s.team);
  await page.unroute("**/api/v1/competitions/*/explorer?**");
  await explorer
    .getByRole("button", { name: "Reintentar", exact: true })
    .click();
  await expect(
    explorer
      .getByTestId("explorer-sample-0")
      .getByText("5 / 5", { exact: true }),
  ).toBeVisible();
});
