import { expect, test } from "@playwright/test";

test("Get in touch reaches Coffee and focuses its heading", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");

  await page.getByRole("link", { name: "Get in touch" }).click();

  await expect(page).toHaveURL(/#coffee$/);
  await expect(page.getByRole("heading", { name: "Coffee?" })).toBeFocused();
  await expect(page.getByRole("link", { name: "0 Coffee" })).toHaveAttribute("aria-current", "location");
});

test("the Coffee fragment and contact destinations work without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("./#coffee");

  await expect(page.getByRole("heading", { name: "Coffee?" })).toBeInViewport();
  await expect(page.getByText("Have a project in mind", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "Send me a message" })).toHaveAttribute(
    "href", "https://www.janwagenaar.nl/contact/",
  );
  await expect(page.getByRole("link", { name: "LinkedIn" })).toHaveAttribute(
    "href", "https://www.linkedin.com/in/jan-wagenaar/",
  );
  await expect.poll(() => page.locator("#coffee-scene img").evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole("link", { name: "5 Desk" }).click();
  await page.getByRole("link", { name: "0 Coffee" }).click();
  await expect(page).toHaveURL(/#coffee$/);
  await context.close();
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`Coffee remains usable with the live scene at ${viewport.width}px`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("./#coffee");

    await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 90_000 });
    await expect(page.getByRole("heading", { name: "Coffee?" })).toBeInViewport();
    await expect(page.getByRole("link", { name: "0 Coffee" })).toHaveAttribute("aria-current", "location");
    const contact = page.getByRole("link", { name: "Send me a message" });
    await contact.focus();
    await expect(contact).toBeFocused();
    await expect(contact).toBeInViewport();
    await expect(page.getByRole("link", { name: "LinkedIn" })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    expect(errors).toEqual([]);
  });
}

test("Coffee stays usable after WebGL context loss", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./#coffee");
  const canvas = page.locator("canvas[data-ready]");
  await expect(canvas).toBeVisible({ timeout: 90_000 });
  await canvas.dispatchEvent("webglcontextlost");
  await expect(page.getByRole("heading", { name: "Coffee?" })).toBeInViewport();
  await expect(page.locator("#coffee-scene")).toBeVisible();
  await expect(page.getByRole("link", { name: "Send me a message" })).toBeVisible();
  await expect(page.getByRole("link", { name: "LinkedIn" })).toBeVisible();
});

test("Coffee stays usable when WebGL is unavailable", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") return null;
      return getContext.call(this, type, ...args);
    };
  });
  const initializationFailure = page.waitForEvent("console", {
    predicate: (message) => message.type() === "error" && message.text().includes("Could not initialize the office scene"),
    timeout: 90_000,
  });
  await page.goto("./#coffee");
  await initializationFailure;
  await expect(page.getByRole("heading", { name: "Coffee?" })).toBeInViewport();
  await expect(page.locator("#coffee-scene")).toBeVisible();
  await expect(page.locator("canvas")).toBeHidden();
  await expect(page.getByRole("link", { name: "Send me a message" })).toBeVisible();
  await expect(page.getByRole("link", { name: "LinkedIn" })).toBeVisible();
});

test("both Coffee links can be activated by touch", async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    javaScriptEnabled: false,
  });
  const page = await context.newPage();
  await page.route("https://www.janwagenaar.nl/contact/", (route) => route.fulfill({ body: "Contact" }));
  await page.route("https://www.linkedin.com/in/jan-wagenaar/", (route) => route.fulfill({ body: "LinkedIn" }));
  await page.goto("./#coffee");
  await page.getByRole("link", { name: "Send me a message" }).tap();
  await expect(page).toHaveURL("https://www.janwagenaar.nl/contact/");
  await page.goto("./#coffee");
  await page.getByRole("link", { name: "LinkedIn" }).tap();
  await expect(page).toHaveURL("https://www.linkedin.com/in/jan-wagenaar/");
  await context.close();
});

test("the live Get in touch link and keyboard navigation reach Coffee", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 90_000 });

  await page.getByRole("link", { name: "Get in touch" }).click();
  await expect(page.getByRole("heading", { name: "Coffee?" })).toBeFocused();
  await expect(page.getByRole("link", { name: "0 Coffee" })).toHaveAttribute("aria-current", "location");
  await page.getByRole("link", { name: "5 Desk" }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("link", { name: "0 Coffee" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Coffee?" })).toBeFocused();
});
