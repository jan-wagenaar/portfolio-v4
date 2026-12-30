import { expect, test } from "@playwright/test";

test("Desk stays readable and useful without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();

  await page.goto("./", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "Jan Wagenaar" })).toBeVisible();
  await expect(page.getByText("(Frontend) developer")).toBeVisible();
  await expect(page.getByRole("link", { name: "Take the lift down" })).toHaveAttribute("href", "#work");
  await expect(page.locator("#desk-scene")).toBeVisible();
  await expect(page.locator("#desk-scene img")).toHaveAttribute("alt", "");
  await expect
    .poll(() => page.locator("#desk-scene img").evaluate((image) => image.naturalWidth))
    .toBeGreaterThan(0);
  await expect(page.locator("canvas")).toBeHidden();

  await context.close();
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`fallback text and link stay usable over the backdrop at ${viewport.width}px`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport, javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("./");

    const scene = await page.locator("#desk-scene").boundingBox();
    const contentWidth = await page.evaluate(() => document.documentElement.clientWidth);
    expect(scene.x).toBe(0);
    expect(scene.x + scene.width).toBe(contentWidth);
    expect(scene.y + scene.height).toBeGreaterThan(viewport.height - 6);

    await expect(page.getByText("I build web applications.", { exact: false })).toBeInViewport();
    const link = page.getByRole("link", { name: "Take the lift down" });
    await expect(link).toBeInViewport();
    await expect(link).toHaveAttribute("href", "#work");

    await context.close();
  });
}

test("Desk stays visible when WebGL is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (typeof type === "string" && type.includes("webgl")) return null;
      return getContext.call(this, type, ...args);
    };
  });

  await page.goto("./", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "Jan Wagenaar" })).toBeVisible();
  await expect(page.locator("#desk-scene")).toBeVisible();
  await expect(page.locator("canvas")).toBeHidden();
});

test("Desk presents its office scene when WebGL is available", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("./", { waitUntil: "domcontentloaded" });

  await expect(page.locator("canvas[aria-hidden='true']")).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole("heading", { name: "Jan Wagenaar", level: 1 })).toBeVisible();
});

test("Desk falls back to the still if the graphics context is lost", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./", { waitUntil: "domcontentloaded" });
  const scene = page.locator("canvas[aria-hidden='true']");
  await expect(scene).toBeVisible({ timeout: 90_000 });

  await scene.dispatchEvent("webglcontextlost");

  await expect(scene).toBeHidden();
  await expect(page.locator("#desk-scene")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Jan Wagenaar" })).toBeVisible();
});

test("The fallback remains still for reduced-motion visitors", async ({
  browser,
}) => {
  const normalContext = await browser.newContext({ javaScriptEnabled: false });
  const normalPage = await normalContext.newPage();
  await normalPage.goto("./", { waitUntil: "domcontentloaded" });
  // Only the generic illustration drifts; a rendered still stays still.
  const backdrop = await normalPage.locator("#desk-scene").getAttribute("data-backdrop");
  await expect
    .poll(() =>
      normalPage.locator("#desk-scene").evaluate((scene) => getComputedStyle(scene).animationName)
    )
    .toBe(backdrop === "still" ? "none" : "desk-drift");

  const reducedContext = await browser.newContext({
    javaScriptEnabled: false,
    reducedMotion: "reduce",
  });
  const reducedPage = await reducedContext.newPage();
  await reducedPage.goto("./", { waitUntil: "domcontentloaded" });
  const reducedMotion = await reducedPage.locator("#desk-scene").evaluate((scene) => {
    const style = getComputedStyle(scene);
    return { animationName: style.animationName, transitionDuration: style.transitionDuration };
  });

  expect(reducedMotion).toEqual({ animationName: "none", transitionDuration: "0s" });
  await normalContext.close();
  await reducedContext.close();
});

test("Desk fits a narrow mobile viewport without horizontal scrolling", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    javaScriptEnabled: false,
  });
  const page = await context.newPage();

  await page.goto("./", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "Jan Wagenaar" })).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);

  await context.close();
});

test("Desk exposes social preview metadata without asserting an unknown domain", async ({
  page,
}) => {
  await page.goto("./", { waitUntil: "domcontentloaded" });

  await expect(page).toHaveTitle("Jan Wagenaar, (frontend) developer");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "Jan Wagenaar builds web applications. Take the lift down through his office."
  );
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    "Jan Wagenaar, (frontend) developer"
  );
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    "content",
    "summary"
  );
  await expect(page.locator('link[rel="canonical"], meta[property="og:url"]')).toHaveCount(0);
});
