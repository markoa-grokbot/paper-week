import { defineConfig } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 4173);
const baseURL = `http://127.0.0.1:${PORT}`;
const CI = !!process.env.CI;

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  fullyParallel: false,
  retries: CI ? 1 : 0,
  reporter: CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL,
    // Set PW_CHANNEL=chrome to use an installed Google Chrome instead of Playwright's Chromium.
    channel: process.env.PW_CHANNEL || undefined,
    viewport: { width: 1440, height: 1000 },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "e2e", testIgnore: /screenshot\.spec\.ts/ },
    { name: "screenshot", testMatch: /screenshot\.spec\.ts/, use: { deviceScaleFactor: 2 } },
  ],
  // Runs the real production build against a fresh, auto-seeded SQLite database.
  webServer: {
    command: `rm -rf .e2e-data && NODE_ENV=production PORT=${PORT} DATA_DIR=.e2e-data node --disable-warning=ExperimentalWarning dist/server/index.js`,
    url: `${baseURL}/healthz`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
