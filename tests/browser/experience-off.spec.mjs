import { expect, test } from "@playwright/test";

test("a direct Experience link presents the career history", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./#experience");

  await expect(
    page.getByRole("heading", { name: "Experience" }),
  ).toBeInViewport();
  await expect(
    page.getByRole("heading", { name: "Ahold Delhaize" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "2 Experience" }),
  ).toHaveAttribute("aria-current", "location");
});

test("the floor navigation reaches Off the clock and focuses its heading", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./#experience");
  await page.getByRole("link", { name: "1 Off the clock" }).click();

  await expect(page).toHaveURL(/#off$/);
  await expect(
    page.getByRole("heading", { name: "Off the clock" }),
  ).toBeFocused();
  await expect(
    page.getByText("There’s a half triathlon on the calendar.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "1 Off the clock" }),
  ).toHaveAttribute("aria-current", "location");
});

test("the live scene supports direct links to both floors", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./#off");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({
    timeout: 120_000,
  });
  await expect(
    page.getByRole("heading", { name: "Off the clock" }),
  ).toBeInViewport();
  await page.getByRole("link", { name: "2 Experience" }).click();
  await expect(page.getByRole("heading", { name: "Experience" })).toBeFocused();
  await expect(
    page.getByRole("link", { name: "2 Experience" }),
  ).toHaveAttribute("aria-current", "location");
  expect(errors).toEqual([]);
});

test("both floors remain readable and linked without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto("./#experience");
  await expect(
    page.getByRole("heading", { name: "Experience" }),
  ).toBeInViewport();
  await expect(
    page.getByText("Service desk, Office 365 for 1,500 people"),
  ).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator("#experience-scene img")
        .evaluate((image) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.getByRole("link", { name: "1 Off the clock" }).click();
  await expect(page).toHaveURL(/#off$/);
  await expect(
    page.getByRole("heading", { name: "Off the clock" }),
  ).toBeInViewport();
  await expect(
    page.getByText("There’s a half triathlon on the calendar.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.locator("#off-scene img").evaluate((image) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await context.close();
});

test("both floors remain navigable when scene loading fails", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (/\/officeScene(?:\.[^/]+)?\.(?:js|ts)$/.test(url.pathname))
      return route.abort();
    return route.continue();
  });
  await page.goto("./#off");
  await expect(
    page.getByRole("heading", { name: "Off the clock" }),
  ).toBeInViewport();
  await expect(page.locator("#off-scene")).toBeVisible();
  await page.getByRole("link", { name: "2 Experience" }).click();
  await expect(page.getByRole("heading", { name: "Experience" })).toBeFocused();
  await expect(page.locator("#experience-scene")).toBeVisible();
});

test("the mobile floor content stays above the navigation", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto("./#experience");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({
    timeout: 120_000,
  });
  const lastJob = page.getByText("BA Product Design");
  const jobBounds = await lastJob.boundingBox();
  const navigationBounds = await page
    .getByRole("navigation", { name: "Floors" })
    .boundingBox();
  expect(jobBounds).not.toBeNull();
  expect(navigationBounds).not.toBeNull();
  expect(jobBounds.y + jobBounds.height).toBeLessThan(navigationBounds.y);
  await page.getByRole("link", { name: "1 Off the clock" }).click();
  await expect(
    page.getByRole("heading", { name: "Off the clock" }),
  ).toBeFocused();
  await expect(
    page.getByText("There’s a half triathlon on the calendar.", {
      exact: false,
    }),
  ).toBeInViewport();
  await context.close();
});

test("the current floor stays visible after the graphics context is lost", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./#off");
  const scene = page.locator("canvas[data-ready]");
  await expect(scene).toBeVisible({ timeout: 120_000 });
  await expect(
    page.getByRole("link", { name: "1 Off the clock" }),
  ).toHaveAttribute("aria-current", "location");
  await scene.dispatchEvent("webglcontextlost");
  await expect(scene).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Off the clock" }),
  ).toBeInViewport();
  await page.getByRole("link", { name: "2 Experience" }).click();
  await expect(page.getByRole("heading", { name: "Experience" })).toBeFocused();
});
