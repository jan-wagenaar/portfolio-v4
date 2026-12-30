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

test("reduced motion keeps the ride destination when its change event is delayed", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    window.__motionChangeDelivered = false;
    const match = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      const media = match(query);
      if (query === "(prefers-reduced-motion: reduce)") {
        const listen = media.addEventListener.bind(media);
        media.addEventListener = (type, callback, options) => {
          if (type !== "change" || !callback) return listen(type, callback, options);
          return listen(type, (event) => {
            setTimeout(() => {
              if (typeof callback === "function") callback.call(media, event);
              else callback.handleEvent(event);
              window.__motionChangeDelivered = true;
            }, 2000);
          }, options);
        };
      }
      return media;
    };
  });
  await page.goto("./");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 90_000 });
  await page.getByRole("link", { name: "4 Selected work" }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => page.evaluate(() => window.__motionChangeDelivered)).toBe(true);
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

test("the mobile contact link stays visible as the intro moves past it", async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const page = await context.newPage();
  await page.goto("./");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 90_000 });

  await page.evaluate(() => {
    const requestFrame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => requestFrame((time) => {
      if (window.motionFrameCaptured) return;
      callback(time);
      const top = document.querySelector("#desk h1").getBoundingClientRect().top;
      if (top > 0 && top < 45) window.motionFrameCaptured = true;
    });
  });
  await page.getByRole("link", { name: "Take the lift down" }).click();
  await page.waitForFunction(() => window.motionFrameCaptured, null, { polling: 100, timeout: 60_000 });
  const bounds = await page.getByRole("link", { name: "Get in touch" }).boundingBox();
  expect(bounds).not.toBeNull();
  const screenshot = await page.screenshot({ clip: bounds });
  const pixel = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    return [...context.getImageData(image.width - 8, image.height - 8, 1, 1).data];
  }, screenshot.toString("base64"));
  expect(pixel.slice(0, 3)).toEqual([29, 23, 25]);
  await context.close();
});
