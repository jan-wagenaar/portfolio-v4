import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const origin = new URL(process.env.STARTUP_CAPTURE_URL ?? "http://127.0.0.1:4321/");
const response = await fetch(origin);
if (!response.ok) throw new Error(`Preview returned HTTP ${response.status} at ${origin}`);

const directory = path.resolve("src/assets/startup-stills");
const floors = ["desk", "work", "how", "experience", "off", "coffee"];
const viewports = [
  { name: "wide", width: 1365, height: 768 },
  { name: "narrow", width: 390, height: 844 },
];

await mkdir(directory, { recursive: true });
const browser = await chromium.launch({ headless: false });
try {
  for (const viewport of viewports) {
    for (const floor of floors) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
        reducedMotion: "no-preference",
      });
      try {
        await context.route("**/*", (route) =>
          new URL(route.request().url()).origin === origin.origin ? route.continue() : route.abort(),
        );
        const page = await context.newPage();
        const url = new URL(origin);
        url.searchParams.set("freeze", "");
        url.hash = floor;
        await page.goto(url.href, { waitUntil: "domcontentloaded" });
        await page.addStyleTag({ content: ".topbar, .shaft, .floor .copy { opacity: 0 !important }" });
        await page.locator("canvas[data-ready]").waitFor({ state: "visible", timeout: 90_000 });
        await page.waitForTimeout(700);
        if (await page.evaluate(() => document.documentElement.classList.contains("scene-startup-timeout"))) {
          throw new Error(`Scene timed out before capturing ${floor}-${viewport.name}`);
        }
        const width = await page.evaluate(() => document.documentElement.clientWidth);
        const screenshot = await page.screenshot({ clip: { x: 0, y: 0, width, height: viewport.height } });
        const image = await page.evaluate(async (data) => {
          const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
          const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
          const canvas = document.createElement("canvas");
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Unable to encode startup still");
          context.drawImage(bitmap, 0, 0);
          return canvas.toDataURL("image/webp", 0.45).split(",")[1];
        }, screenshot.toString("base64"));
        await writeFile(path.join(directory, `${floor}-${viewport.name}.webp`), Buffer.from(image, "base64"));
        console.log(`Captured ${floor}-${viewport.name}`);
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
