import { expect, test } from "@playwright/test";

test("project details open one at a time and can be collapsed by keyboard", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./#work");
  const first = page.getByRole("heading", { name: "A demand map for Albert Heijn", level: 3 }).locator("..");
  const second = page.getByRole("heading", { name: "A field app for plant breeders", level: 3 }).locator("..");
  const firstDetails = first.locator("..");
  const secondDetails = second.locator("..");
  await expect(firstDetails).not.toHaveAttribute("open");
  await first.focus();
  await page.keyboard.press("Enter");
  await expect(firstDetails).toHaveAttribute("open", "");
  await expect(firstDetails.getByText("Customer demand usually lives in tables.", { exact: false })).toBeVisible();
  await expect(firstDetails.getByText("Every team asked for its own view.", { exact: false })).toBeVisible();
  await second.click();
  await expect(firstDetails).not.toHaveAttribute("open");
  await expect(secondDetails).toHaveAttribute("open", "");
  await page.keyboard.press("Enter");
  await expect(secondDetails).not.toHaveAttribute("open");
});

test("the project disclosure exposes its name and expanded state", async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./#work");
  const cdp = await context.newCDPSession(page);
  const state = async () => {
    const { nodes } = await cdp.send("Accessibility.getFullAXTree");
    const node = nodes.find((item) => item.name?.value === "A field app for plant breeders" &&
      item.properties?.some((property) => property.name === "expanded"));
    return node?.properties.find((property) => property.name === "expanded")?.value.value;
  };
  await expect.poll(state).toBe(false);
  await page.getByText("A field app for plant breeders", { exact: true }).click();
  await expect.poll(state).toBe(true);
});

test("project details and the case link work without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("./#work");
  await page.getByText("Record Delete Guardian", { exact: true }).click();
  const link = page.getByRole("link", { name: "Read the case" });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "https://www.janwagenaar.nl/projects/record-delete-guardian");
  await expect(page.getByText("A demand map for Albert Heijn", { exact: true })).toBeVisible();
  await context.close();
});

test("projects remain operable without WebGL on a small touch screen", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  await context.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === "webgl" || type === "webgl2") return null;
      return getContext.call(this, type, ...args);
    };
  });
  const page = await context.newPage();
  await page.goto("./#work");
  await page.getByText("A field app for plant breeders", { exact: true }).tap();
  await expect(page.getByText("Breeders at Rijk Zwaan", { exact: false })).toBeVisible();
  await page.getByText("Record Delete Guardian", { exact: true }).tap();
  await expect(page.getByRole("link", { name: "Read the case" })).toBeVisible();
  await expect(page.locator("#work-scene")).toBeVisible();
  await context.close();
});

test("Space operates a project disclosure while the live scene is active", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("./#work");
  await expect(page.locator("canvas[data-ready]")).toBeVisible({ timeout: 90_000 });
  const project = page.getByRole("heading", { name: "Record Delete Guardian", level: 3 }).locator("..");
  await project.focus();
  await page.keyboard.press("Space");
  await expect(project.locator("..")).toHaveAttribute("open", "");
  await expect(page).toHaveURL(/#work$/);
  await expect(page.getByRole("link", { name: "Read the case" })).toBeVisible();
});
