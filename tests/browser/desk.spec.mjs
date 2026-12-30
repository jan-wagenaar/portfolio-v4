import { expect, test } from "@playwright/test";

test("Desk stays readable and useful without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();

  await page.goto("./", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "Desk" })).toBeVisible();
  await expect(page.locator("#desk-scene")).toBeVisible();
  await expect(page.locator("#desk-scene img")).toHaveAttribute("alt", "");
  await expect
    .poll(() => page.locator("#desk-scene img").evaluate((image) => image.naturalWidth))
    .toBeGreaterThan(0);
  await expect(page.locator("canvas")).toHaveCount(0);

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
    expect(scene.x + scene.width).toBe(viewport.width);
    expect(scene.y + scene.height).toBeGreaterThan(viewport.height - 6);

    await expect(page.getByText("A quiet desk to begin")).toBeInViewport();
    const link = page.getByRole("navigation", { name: "Floors" }).getByRole("link", { name: "Desk" });
    await expect(link).toBeInViewport();
    await link.click();
    await expect(page).toHaveURL(/#desk$/);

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

  await expect(page.getByRole("heading", { name: "Desk" })).toBeVisible();
  await expect(page.locator("#desk-scene")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("Desk motion remains subtle by default and stops for reduced-motion visitors", async ({
  browser,
}) => {
  const normalContext = await browser.newContext();
  const normalPage = await normalContext.newPage();
  await normalPage.goto("./", { waitUntil: "domcontentloaded" });
  // Only the generic illustration drifts; a rendered still stays still.
  const backdrop = await normalPage.locator("#desk-scene").getAttribute("data-backdrop");
  await expect
    .poll(() =>
      normalPage.locator("#desk-scene").evaluate((scene) => getComputedStyle(scene).animationName)
    )
    .toBe(backdrop === "still" ? "none" : "desk-drift");

  const reducedContext = await browser.newContext({ reducedMotion: "reduce" });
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
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  await page.goto("./", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "Desk" })).toBeVisible();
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

  await expect(page).toHaveTitle("Desk | Portfolio");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "A quiet desk to begin exploring the portfolio."
  );
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    "Desk | Portfolio"
  );
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    "content",
    "summary"
  );
  await expect(page.locator('link[rel="canonical"], meta[property="og:url"]')).toHaveCount(0);
});
