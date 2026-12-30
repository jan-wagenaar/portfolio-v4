import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const origin = process.env.BASELINE_URL ?? "http://127.0.0.1:4321/";
const captureDirectory = path.resolve("docs/baseline/captures");

const response = await fetch(origin);
if (!response.ok) {
  throw new Error(`Desk preview returned HTTP ${response.status} at ${origin}`);
}

await mkdir(captureDirectory, { recursive: true });

const browser = await chromium.launch();
const browserVersion = browser.version();
const viewports = [
  { name: "desktop", width: 1365, height: 768 },
  { name: "mobile", width: 390, height: 844 },
];
const measurements = [];

for (const viewport of viewports) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1,
    reducedMotion: "no-preference",
  });
  const page = await context.newPage();
  await page.goto(origin, { waitUntil: "domcontentloaded" });
  await page.locator("#desk-scene img").evaluate((image) =>
    image.decode().catch(() => undefined)
  );
  await page.screenshot({
    path: path.join(captureDirectory, `desk-${viewport.name}.png`),
    fullPage: true,
  });

  const metrics = await page.evaluate(async () => {
    const navigation = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");
    const frameRate = await new Promise((resolve) => {
      let firstFrame;
      let frames = 0;
      const sample = (timestamp) => {
        firstFrame ??= timestamp;
        frames += 1;
        if (timestamp - firstFrame >= 1000) {
          resolve(Math.round((frames * 1000) / (timestamp - firstFrame)));
          return;
        }
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });

    return {
      responseStartMs: Math.round(navigation.responseStart),
      domContentLoadedMs: Math.round(navigation.domContentLoadedEventEnd),
      loadEventMs: Math.round(navigation.loadEventEnd),
      measurableTransferBytes: resources.reduce((bytes, resource) => bytes + resource.transferSize, 0),
      resourceCount: resources.length,
      imageReady: document.querySelector("#desk-scene img")?.naturalWidth === 720,
      animationFramesPerSecond: frameRate,
    };
  });

  await context.close();
  measurements.push({
    viewport: `${viewport.width}x${viewport.height}`,
    deviceScaleFactor: 1,
    reducedMotion: "no-preference",
    ...metrics,
  });
}

const motionContext = await browser.newContext({
  viewport: { width: 1365, height: 768 },
  deviceScaleFactor: 1,
  reducedMotion: "no-preference",
  recordVideo: { dir: captureDirectory, size: { width: 800, height: 450 } },
});
const motionPage = await motionContext.newPage();
await motionPage.goto(origin, { waitUntil: "domcontentloaded" });
const motionVideo = motionPage.video();
const temporaryVideoPath = await motionVideo.path();
await motionPage.waitForTimeout(3000);
await motionContext.close();
await rename(temporaryVideoPath, path.join(captureDirectory, "desk-motion.webm"));

await browser.close();

await writeFile(
  path.join(captureDirectory, "measurements.json"),
  `${JSON.stringify(
    {
      capturedAt: new Date().toISOString(),
      page: new URL(origin).origin,
      reference: "Local Desk rebuild; not a capture of the private prototype.",
      browser: `Chromium ${browserVersion}`,
      conditions: "Windows, localhost, unthrottled, desktop and mobile CSS viewports, DPR 1.",
      measurements,
    },
    null,
    2
  )}\n`,
  "utf8"
);
