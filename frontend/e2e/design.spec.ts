import { test, expect } from "@playwright/test";

test("tema claro, logo local, navegación superior y teclado en escritorio y móvil", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "SportBot · Inicio", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".brand .prisma-mark")).toBeVisible();
  await expect(page.locator(".brand .prisma-ray")).toHaveCount(5);
  const favicon = await page.request.get("/brand-symbol.svg");
  expect(favicon.ok()).toBe(true);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(7, 6, 15)",
  );
  await expect(
    page.getByRole("navigation", { name: "Navegación principal" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Dashboard", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Saltar al contenido" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".hero-geometry .geometry-orbit")).toHaveCSS(
    "animation-name",
    "none",
  );
  await expect(page.locator(".brand .prisma-ray").first()).toHaveCSS(
    "animation-name",
    "none",
  );
  await expect(page.locator(".lattice")).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "../docs/light-dashboard-desktop.png",
    fullPage: true,
    animations: "disabled",
  });
  for (const path of [
    "/enfrentamientos",
    "/competiciones",
    "/analisis",
    "/combinadas",
    "/asistente",
    "/historial",
    "/configuracion",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.goto("/");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("navigation", { name: "Navegación principal" }),
  ).not.toBeVisible();
  const menu = page.getByRole("button", { name: "Abrir menú", exact: true });
  await menu.click();
  await expect(
    page.getByRole("button", { name: "Cerrar menú", exact: true }),
  ).toHaveAttribute("aria-expanded", "true");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "../docs/light-navigation-mobile.png",
    animations: "disabled",
  });
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await expect(
    page.getByRole("navigation", { name: "Navegación principal" }),
  ).not.toBeVisible();
  await menu.click();
  await page
    .getByRole("link", { name: "Analizar equipos", exact: true })
    .click();
  await expect(page).toHaveURL(/\/enfrentamientos$/);
  await expect(
    page.getByRole("button", { name: "Abrir menú", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByLabel("Equipo local", { exact: true })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "../docs/light-matchup-form-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  expect(errors).toEqual([]);
});
