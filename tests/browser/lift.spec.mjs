import { expect, test } from "@playwright/test";

test("floor links navigate to Selected work and focus its heading", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");

  await page.getByRole("link", { name: "Take the lift down" }).click();

  await expect(page).toHaveURL(/#work$/);
  await expect(page.getByRole("heading", { name: "Selected work" })).toBeFocused();
  await expect(page.getByRole("link", { name: "4 Selected work" })).toHaveAttribute(
    "aria-current",
    "location",
  );
  await page.getByRole("link", { name: "5 Desk" }).click();
  await expect(page.getByRole("heading", { name: "Jan Wagenaar" })).toBeFocused();
  await expect(page).toHaveURL(/#desk$/);
});

test("direct fragments and browser history reach the intended floor", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./#work");
  await expect(page.getByRole("heading", { name: "Selected work" })).toBeInViewport();
  await expect(page.getByRole("link", { name: "4 Selected work" })).toHaveAttribute("aria-current", "location");

  await page.getByRole("link", { name: "5 Desk" }).click();
  await page.goBack();
  await expect(page).toHaveURL(/#work$/);
  await expect(page.getByRole("heading", { name: "Selected work" })).toBeInViewport();
});

test("floor links and stills remain usable without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("./");

  await page.getByRole("link", { name: "Take the lift down" }).click();
  await expect(page).toHaveURL(/#work$/);
  await expect(page.getByRole("heading", { name: "Selected work" })).toBeInViewport();
  await expect.poll(() => page.locator("#work-scene img").evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole("link", { name: "5 Desk" }).click();
  await expect(page.getByRole("heading", { name: "Jan Wagenaar" })).toBeInViewport();
  await context.close();
});

test("the live office remains visible when arriving at Selected work", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("./");
  const scene = page.locator("canvas[aria-hidden='true']");
  await expect(scene).toBeVisible({ timeout: 90_000 });
  await page.getByRole("link", { name: "4 Selected work" }).click();
  const heading = page.getByRole("heading", { name: "Selected work" });
  await expect(heading).toBeVisible();
  await expect(heading).toBeInViewport();
  await expect(heading).toBeFocused();
  await expect(page.getByRole("link", { name: "4 Selected work" })).toHaveAttribute("aria-current", "location");
  await expect(scene).toBeInViewport();
  await page.getByRole("link", { name: "5 Desk" }).click();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Selected work" })).toBeVisible();
  await expect(page.getByRole("link", { name: "4 Selected work" })).toHaveAttribute("aria-current", "location");
  expect(errors).toEqual([]);
});

test("normal-motion floor navigation travels before settling at the destination", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("./");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 90_000 });

  await page.getByRole("link", { name: "4 Selected work" }).click();
  await expect(page.getByRole("heading", { name: "Selected work" })).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY), { timeout: 60_000 }).toBeGreaterThan(0);
  await expect(page.getByRole("heading", { name: "Selected work" })).toBeInViewport({ timeout: 60_000 });
  await expect(page.getByRole("link", { name: "4 Selected work" })).toHaveAttribute("aria-current", "location");
});

test("enabling reduced motion during a ride immediately reaches its destination", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("./");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 90_000 });
  await page.getByRole("link", { name: "4 Selected work" }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.getByRole("heading", { name: "Selected work" })).toBeInViewport({ timeout: 30_000 });
  await expect(page.getByRole("link", { name: "4 Selected work" })).toHaveAttribute("aria-current", "location");
});

test("the Selected work still replaces a lost live scene", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./#work");
  const scene = page.locator("canvas[data-ready]");
  await expect(scene).toBeVisible({ timeout: 90_000 });
  await scene.dispatchEvent("webglcontextlost");
  await expect(scene).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Selected work" })).toBeInViewport();
  await expect(page.locator("#work-scene")).toBeVisible();
  await page.getByRole("link", { name: "5 Desk" }).click();
  await expect(page.getByRole("heading", { name: "Jan Wagenaar" })).toBeInViewport();
});

test("floor navigation survives an office-scene loading failure", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const failedScene = page.waitForEvent("requestfailed", {
    predicate: (request) => /\/officeScene(?:\.[^/]+)?\.js$/.test(new URL(request.url()).pathname),
  });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (/\/officeScene(?:\.[^/]+)?\.js$/.test(url.pathname)) return route.abort();
    return route.continue();
  });
  await page.goto("./");
  await failedScene;
  await page.getByRole("link", { name: "Take the lift down" }).click();
  await expect(page.getByRole("heading", { name: "Selected work" })).toBeInViewport();
  await expect(page.locator("#work-scene")).toBeVisible();
  await expect(page.locator("canvas")).toBeHidden();
});

test("wheel, scrollbar and keyboard navigation reach both live floors", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 90_000 });

  await page.mouse.wheel(0, 1800);
  await expect(page.getByRole("link", { name: "4 Selected work" })).toHaveAttribute("aria-current", "location", { timeout: 30_000 });
  await page.evaluate(() => scrollTo(0, 0));
  await expect(page.getByRole("link", { name: "5 Desk" })).toHaveAttribute("aria-current", "location", { timeout: 30_000 });
  await page.getByRole("link", { name: "4 Selected work" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Selected work" })).toBeFocused();
});

test("mobile touch swipes move to Selected work", async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto("./");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 90_000 });
  const client = await context.newCDPSession(page);
  for (let swipe = 0; swipe < 2; swipe++) {
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 200, y: 700 }] });
    for (let y = 680; y >= 120; y -= 40) {
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 200, y }] });
      await page.waitForTimeout(20);
    }
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  await expect(page.getByRole("link", { name: "4 Selected work" })).toHaveAttribute("aria-current", "location", { timeout: 30_000 });
  await context.close();
});
