import { defineConfig, devices } from "@playwright/test";

const baseSegments = process.env.ASTRO_BASE?.split("/").filter(Boolean) ?? [];
const siteBase = baseSegments.length ? `/${baseSegments.join("/")}/` : "/";
const port = process.env.E2E_PORT || "4321";
const baseURL = `http://127.0.0.1:${port}${siteBase}`;
const preview = process.env.E2E_PREVIEW === "true";

export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: true,
  workers: process.env.CI ? 1 : 2,
  reporter: process.env.CI
    ? [["list"], ["html", {
      outputFolder: process.env.PLAYWRIGHT_REPORT_DIR || "playwright-report",
      open: "never",
    }]]
    : "list",
  outputDir: process.env.PLAYWRIGHT_OUTPUT_DIR || "test-results",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    env: { ASTRO_DEV_TOOLBAR: "false" },
    command: preview
      ? `pnpm preview --host 127.0.0.1 --port ${port}`
      : `pnpm dev --host 127.0.0.1 --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI && !process.env.ASTRO_BASE,
    timeout: 120_000,
  },
});
