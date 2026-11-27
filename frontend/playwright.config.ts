import { defineConfig, devices } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const database = join(mkdtempSync(join(tmpdir(), "sportbot-e2e-")), "test.db");
const live = process.env.SPORTBOT_E2E_LIVE === "1";
const historical = process.env.SPORTBOT_E2E_HISTORICAL === "1";
const webPort = Number(process.env.SPORTBOT_E2E_WEB_PORT ?? 3000);
if (!Number.isInteger(webPort) || webPort < 1 || webPort > 65535)
  throw new Error("SPORTBOT_E2E_WEB_PORT debe ser un puerto válido");
const webURL = `http://localhost:${webPort}`;
export default defineConfig({
  testDir: "./e2e",
  testMatch: historical
    ? [
        "historical.spec.ts",
        "explorer.spec.ts",
        "matchups.spec.ts",
        "design.spec.ts",
      ]
    : live
      ? "live.spec.ts"
      : "sportbot.spec.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  use: { baseURL: webURL, trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: "chromium" },
    },
  ],
  webServer: [
    {
      command: historical
        ? "PYTHONPATH=../backend ../backend/.venv/bin/python -m app.jobs.import_openfootball && ../backend/.venv/bin/python -m uvicorn app.main:app --app-dir ../backend --host 127.0.0.1 --port 8000"
        : "../backend/.venv/bin/python -m uvicorn app.main:app --app-dir ../backend --host 127.0.0.1 --port 8000",
      url: "http://127.0.0.1:8000/api/v1/health",
      reuseExistingServer: false,
      timeout: 60000,
      env: {
        DATABASE_URL: `sqlite:///${database}`,
        DATA_PROVIDER_MODE: live || historical ? "live" : "demo",
        API_FOOTBALL_KEY: "",
        APP_ENV: "test",
        OPENAI_API_KEY: "",
        OPENAI_MODEL: "",
        EXTERNAL_SERVICES_ENABLED: "false",
        ASSISTANT_MODE: "local",
        FRONTEND_ORIGIN: webURL,
      },
    },
    {
      command: `npm run start -- --port ${webPort}`,
      url: webURL,
      reuseExistingServer: false,
      timeout: 60000,
    },
  ],
});
