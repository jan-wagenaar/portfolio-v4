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

async function blockExternalRequests(context) {
  const allowedOrigin = new URL(origin).origin;
  await context.route("**/*", (route) =>
    new URL(route.request().url()).origin === allowedOrigin
      ? route.continue()
      : route.abort()
  );
}

for (const viewport of viewports) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1,
    reducedMotion: "no-preference",
  });
  await blockExternalRequests(context);
  const page = await context.newPage();
  await page.goto(origin, { waitUntil: "domcontentloaded" });
  await page.locator("canvas[data-ready]").waitFor({ timeout: 120_000 });
  const sceneReadyMs = await page.evaluate(() => performance.now());
  await page.waitForTimeout(8000);

  const metrics = await page.evaluate(async () => {
    const navigation = performance.getEntriesByType("navigation")[0];
    const resources = performance.getEntriesByType("resource");
    const frameRate = await new Promise((resolve) => {
      let firstFrame;
      const intervals = [];
      let previous;
      const sample = (timestamp) => {
        firstFrame ??= timestamp;
        if (previous !== undefined) intervals.push(timestamp - previous);
        previous = timestamp;
        if (timestamp - firstFrame >= 2000) {
          intervals.sort((a, b) => a - b);
          resolve({
            fps: intervals.length * 1000 / (timestamp - firstFrame),
            frameIntervalP95Ms: intervals[Math.floor((intervals.length - 1) * 0.95)],
          });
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
      imageReady: document.querySelector("#desk-scene img")?.naturalWidth > 0,
      animationFramesPerSecond: frameRate.fps,
      frameIntervalP95Ms: frameRate.frameIntervalP95Ms,
    };
  });

  await page.screenshot({
    path: path.join(captureDirectory, `desk-${viewport.name}.png`),
    fullPage: true,
    timeout: 120_000,
  });
  await context.close();
  measurements.push({
    viewport: `${viewport.width}x${viewport.height}`,
    deviceScaleFactor: 1,
    reducedMotion: "no-preference",
    sceneReadyMs,
    ...metrics,
  });
}

const motionContext = await browser.newContext({
  viewport: { width: 1365, height: 768 },
  deviceScaleFactor: 1,
  reducedMotion: "no-preference",
  recordVideo: { dir: captureDirectory, size: { width: 800, height: 450 } },
});
await blockExternalRequests(motionContext);
const motionPage = await motionContext.newPage();
await motionPage.goto(origin, { waitUntil: "domcontentloaded" });
const motionVideo = motionPage.video();
const temporaryVideoPath = await motionVideo.path();
await motionPage.locator("canvas[data-ready]").waitFor({ timeout: 120_000 });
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
      conditions: "Windows, localhost, unthrottled, desktop and mobile CSS viewports, DPR 1, normal motion, external requests blocked, headless software WebGL. FPS sampled for two seconds after scene readiness.",
      measurements,
    },
    null,
    2
  )}\n`,
  "utf8"
);
