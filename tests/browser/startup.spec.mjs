import { expect, test } from "@playwright/test";

async function brightness(page, image) {
  return page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    context.drawImage(bitmap, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let total = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      total += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
    }
    return total / (pixels.length / 4);
  }, image.toString("base64"));
}

test("the first rendered scene fades over the visible Desk fallback", async ({ page }) => {
  test.setTimeout(120_000);
  let releaseScene;
  const sceneGate = new Promise((resolve) => {
    releaseScene = resolve;
  });
  await page.route("**/*", async (route) => {
    if (/\/officeScene(?:\.[^/]+)?\.(?:js|ts)$/.test(new URL(route.request().url()).pathname)) {
      await sceneGate;
    }
    await route.continue();
  });
  await page.addInitScript(() => {
    const observeCanvas = () => {
      const canvas = document.querySelector("canvas.scene");
      if (!canvas) return;
      const backdrop = document.querySelector("#desk-scene");
      if (!canvas.__handoffObserved) {
        canvas.__handoffObserved = true;
        canvas.addEventListener("transitionend", (event) => {
          if (event.propertyName === "opacity") {
            window.handoffEndBackdropVisibility = getComputedStyle(backdrop).visibility;
          }
        });
      }
      if (!canvas.dataset.ready || window.startupHandoff) return;
      const style = getComputedStyle(canvas);
      window.startupHandoff = {
        backdropVisibility: getComputedStyle(backdrop).visibility,
        transitionProperty: style.transitionProperty,
        transitionDuration: style.transitionDuration,
        transitionTimingFunction: style.transitionTimingFunction,
        opacity: Number(style.opacity),
        animating: canvas.getAnimations().some((animation) => animation.transitionProperty === "opacity"),
      };
    };
    new MutationObserver(observeCanvas).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-ready"],
    });
    observeCanvas();
  });

  await page.goto("./", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#desk-scene")).toBeVisible();
  await expect(page.locator("canvas[aria-hidden='true']")).toBeHidden();
  releaseScene();

  await expect.poll(() => page.evaluate(() => window.startupHandoff), { timeout: 90_000 }).toBeTruthy();
  expect(await page.evaluate(() => window.startupHandoff)).toMatchObject({
    backdropVisibility: "visible",
    transitionProperty: "opacity",
    transitionDuration: "0.25s",
    transitionTimingFunction: "linear",
    animating: true,
  });
  expect(await page.evaluate(() => window.startupHandoff.opacity)).toBeLessThan(1);
  await expect.poll(() => page.evaluate(() => window.handoffEndBackdropVisibility)).toBe("visible");
  await expect(page.locator("#desk-scene")).toBeHidden();
  await expect(page.locator("canvas[aria-hidden='true']")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Jan Wagenaar" })).toBeVisible();
});

test("the page content fades in when the font deadline expires", async ({ page }) => {
  test.setTimeout(120_000);
  let releaseScene;
  const sceneGate = new Promise((resolve) => {
    releaseScene = resolve;
  });
  await page.route("**/*", async (route) => {
    if (/\/officeScene(?:\.[^/]+)?\.(?:js|ts)$/.test(new URL(route.request().url()).pathname)) {
      await sceneGate;
    }
    await route.continue();
  });
  await page.addInitScript(() => {
    FontFaceSet.prototype.load = () => new Promise(() => {});
    document.addEventListener("DOMContentLoaded", () => {
      window.initialContent = [".topbar", ".shaft", "#desk .copy"].map((selector) => {
        const style = getComputedStyle(document.querySelector(selector));
        return { opacity: style.opacity, duration: style.transitionDuration };
      });
    });
  });

  await page.goto("./", { waitUntil: "domcontentloaded" });
  releaseScene();

  expect(await page.evaluate(() => window.initialContent)).toEqual([
    { opacity: "0", duration: "0.3s" },
    { opacity: "0", duration: "0.3s" },
    { opacity: "0", duration: "0.3s" },
  ]);
  const intro = page.locator("#desk .copy");
  await expect.poll(() => intro.evaluate((element) => getComputedStyle(element).opacity)).toBe("1");
});

test("the floor menu does not flash when the browser styles it during parsing", async ({ page }) => {
  // A browser may style the page between parser chunks. This script waits for the stylesheet, then forces that.
  await page.route((url) => url.pathname.endsWith("/"), async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      "</nav>",
      '</nav><script>window.forcedMenuOpacity = getComputedStyle(document.querySelector(".shaft")).opacity</script>',
    );
    await route.fulfill({ response, body });
  });

  await page.goto("./", { waitUntil: "domcontentloaded" });

  expect(await page.evaluate(() => window.forcedMenuOpacity)).toBe("0");
});

test("a direct floor link shows a dimmed fallback while the scene loads", async ({ page }) => {
  test.setTimeout(120_000);
  let releaseScene;
  const sceneGate = new Promise((resolve) => {
    releaseScene = resolve;
  });
  await page.route("**/*", async (route) => {
    if (/\/officeScene(?:\.[^/]+)?\.(?:js|ts)$/.test(new URL(route.request().url()).pathname)) {
      await sceneGate;
    }
    await route.continue();
  });
  await page.goto("./#work", { waitUntil: "domcontentloaded" });
  const backdrop = page.locator("#work-scene");
  await expect(backdrop).toBeInViewport();
  const filter = await backdrop.locator("img").evaluate((element) => getComputedStyle(element).filter);
  releaseScene();

  expect(filter).not.toBe("none");
  await expect(page.getByRole("heading", { name: "Selected work" })).toBeVisible();
});

for (const { name, viewport, clip } of [
  { name: "desktop", viewport: { width: 1280, height: 720 }, clip: { x: 700, y: 100, width: 500, height: 500 } },
  { name: "mobile", viewport: { width: 390, height: 844 }, clip: { x: 20, y: 350, width: 330, height: 350 } },
]) {
  test(`the ${name} loading image aligns with the first rendered Desk frame`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(viewport);
    let releaseScene;
    const sceneGate = new Promise((resolve) => {
      releaseScene = resolve;
    });
    await page.route("**/*", async (route) => {
      if (/\/officeScene(?:\.[^/]+)?\.(?:js|ts)$/.test(new URL(route.request().url()).pathname)) {
        await sceneGate;
      }
      await route.continue();
    });
    await page.goto("./?freeze", { waitUntil: "domcontentloaded" });
    await page.addStyleTag({ content: ".topbar, .shaft, .floor .copy { opacity: 0 !important }" });
    await page.locator("#desk-scene").evaluate(async (element) => {
      const url = getComputedStyle(element, "::before").backgroundImage.match(/^url\("(.*)"\)$/)?.[1];
      if (!url) throw new Error("Missing startup image");
      const image = new Image();
      image.src = url;
      await image.decode();
    });
    const before = await page.screenshot({ clip });
    releaseScene();
    const scene = page.locator("canvas[data-ready]");
    await expect(scene).toBeVisible({ timeout: 90_000 });
    await expect(scene).toHaveCSS("opacity", "1");
    const after = await page.screenshot({ clip });

    const difference = await page.evaluate(async ([first, second]) => {
      async function pixels(data) {
        const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const context = canvas.getContext("2d");
        context.drawImage(bitmap, 0, 0);
        return context.getImageData(0, 0, canvas.width, canvas.height).data;
      }
      const [a, b] = await Promise.all([pixels(first), pixels(second)]);
      let total = 0;
      for (let i = 0; i < a.length; i += 4) {
        total += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      }
      return total / (a.length / 4 * 3);
    }, [before.toString("base64"), after.toString("base64")]);
    expect(difference).toBeLessThan(10);
  });
}

test("a scene arriving after the fallback deadline does not restart in darkness", async ({ page }) => {
  test.setTimeout(120_000);
  let releaseScene;
  const sceneGate = new Promise((resolve) => {
    releaseScene = resolve;
  });
  await page.route("**/*", async (route) => {
    if (/\/officeScene(?:\.[^/]+)?\.(?:js|ts)$/.test(new URL(route.request().url()).pathname)) {
      await sceneGate;
    }
    await route.continue();
  });
  await page.goto("./", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => document.documentElement.classList.contains("scene-startup-timeout"),
    null,
    { timeout: 30_000 },
  );
  const backdrop = page.locator("#desk-scene");
  await expect(backdrop).toBeVisible();
  await expect(backdrop.locator("img")).toHaveCSS("filter", "none");

  releaseScene();

  const scene = page.locator("canvas[data-ready]");
  await expect(scene).toBeVisible({ timeout: 90_000 });
  await expect(scene).toHaveCSS("opacity", "1");
  const firstFrame = await page.screenshot({ clip: { x: 700, y: 160, width: 380, height: 400 } });
  await page.waitForTimeout(3000);
  const settledFrame = await page.screenshot({ clip: { x: 700, y: 160, width: 380, height: 400 } });

  expect((await brightness(page, firstFrame)) / (await brightness(page, settledFrame))).toBeGreaterThan(0.7);
});

test("the mobile text panel follows the dim startup scene", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  let releaseScene;
  const sceneGate = new Promise((resolve) => {
    releaseScene = resolve;
  });
  await page.route("**/*", async (route) => {
    if (/\/officeScene(?:\.[^/]+)?\.(?:js|ts)$/.test(new URL(route.request().url()).pathname)) {
      await sceneGate;
    }
    await route.continue();
  });
  await page.goto("./?freeze", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#desk .copy")).toHaveCSS("opacity", "1");
  const clip = { x: 2, y: 80, width: 10, height: 10 };
  const fallbackPanel = await page.screenshot({ clip });
  releaseScene();

  expect(await brightness(page, fallbackPanel)).toBeLessThan(35);
  const scene = page.locator("canvas[data-ready]");
  await expect(scene).toBeVisible({ timeout: 90_000 });
  await expect(scene).toHaveCSS("opacity", "1");
  expect(await brightness(page, await page.screenshot({ clip }))).toBeLessThan(35);
});

test("a mobile direct floor retains its fallback during the handoff", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (!document.querySelector("canvas[data-ready]") || window.mobileHandoff) return;
      window.mobileHandoff = {
        backdropVisibility: getComputedStyle(document.querySelector("#work-scene")).visibility,
        hash: location.hash,
      };
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-ready"] });
  });
  await page.goto("./#work", { waitUntil: "domcontentloaded" });

  await expect.poll(() => page.evaluate(() => window.mobileHandoff), { timeout: 90_000 }).toEqual({
    backdropVisibility: "visible",
    hash: "#work",
  });
  await expect(page.getByRole("heading", { name: "Selected work" })).toBeVisible();
  await expect(page.getByRole("link", { name: "4 Selected work" })).toHaveAttribute("aria-current", "location");
});

test("reduced motion presents content and the live scene without startup fades", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Jan Wagenaar" })).toHaveCSS("opacity", "1");
  await expect(page.locator("#desk-scene")).toHaveCSS("filter", "none");

  const scene = page.locator("canvas[data-ready]");
  await expect(scene).toBeVisible({ timeout: 90_000 });
  await expect(scene).toHaveCSS("transition-duration", "0s");
  await expect(scene).toHaveCSS("opacity", "1");
});
