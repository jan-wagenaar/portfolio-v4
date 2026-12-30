import { defineConfig, devices } from "@playwright/test";

const baseSegments = process.env.ASTRO_BASE?.split("/").filter(Boolean) ?? [];
const siteBase = baseSegments.length ? `/${baseSegments.join("/")}/` : "/";
const baseURL = `http://127.0.0.1:4321${siteBase}`;
const preview = process.env.E2E_PREVIEW === "true";

export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: true,
  workers: 2,
  reporter: "list",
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
    command: preview
      ? "pnpm preview --host 127.0.0.1 --port 4321"
      : "pnpm dev --host 127.0.0.1 --port 4321",
    url: baseURL,
    reuseExistingServer: !process.env.CI && !process.env.ASTRO_BASE,
    timeout: 120_000,
  },
});
