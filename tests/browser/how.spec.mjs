import { expect, test } from "@playwright/test";

test("the How I work floor is reachable and receives focus", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await page.getByRole("link", { name: "3 How I work" }).click();
  await expect(page).toHaveURL(/#how$/);
  await expect(page.getByRole("heading", { name: "How I work" })).toBeFocused();
  await expect(page.getByRole("link", { name: "3 How I work" })).toHaveAttribute("aria-current", "location");
});

test("each step selects its explanation through pointer and keyboard", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./#how");
  const steps = page.getByRole("group", { name: "How I work, step by step" });
  const note = page.locator("#tool-note");
  await expect(note).toHaveAttribute("aria-live", "polite");
  const choices = [
    ["Find the problem", "A request is often somebody’s first solution. I ask what happens if we don’t build it."],
    ["Try odd ideas", "I sketch or prototype a few, the odd ones included, and let people try them."],
    ["Bring people along", "Product, operations, other teams. I’d rather hear an objection in week one than in the review."],
    ["Get the concept right", "When the names and the boundaries are right, most of the code follows."],
    ["Build it to grow", "Clear ownership of data and typed agreements, so another team can add to it without asking me."],
    ["Break it first", "I rehearse slow and failing APIs with Playwright and Mock Service Worker before anyone runs into them."],
  ];
  for (const [name, explanation] of choices) {
    const button = steps.getByRole("button", { name });
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(steps.getByRole("button", { pressed: true })).toHaveCount(1);
    await expect(note).toHaveText(explanation);
  }
  await steps.getByRole("button", { name: "Find the problem" }).hover();
  await expect(note).toHaveText(choices[0][1]);
});

test("the explanations and still remain available without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("./#how");
  await expect(page.getByRole("heading", { name: "How I work" })).toBeVisible();
  await expect(page.getByText("When the names and the boundaries are right, most of the code follows.")).toBeVisible();
  await expect(page.locator("#how-scene img")).toHaveJSProperty("naturalWidth", 1600);
  await expect(page.getByRole("group", { name: "How I work, step by step" })).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  const lastExplanation = page.getByText("I rehearse slow and failing APIs with Playwright and Mock Service Worker before anyone runs into them.");
  await lastExplanation.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const text = document.querySelector(".fallback dd:last-child").getBoundingClientRect();
    const navigation = document.querySelector("nav[aria-label='Floors']").getBoundingClientRect();
    window.scrollBy({ top: Math.max(0, text.bottom - navigation.top + 1), behavior: "instant" });
  });
  const textBox = await lastExplanation.boundingBox();
  const navigationBox = await page.getByRole("navigation", { name: "Floors" }).boundingBox();
  expect(textBox.y + textBox.height).toBeLessThanOrEqual(navigationBox.y);
  await context.close();
});

test("touch selection works without WebGL", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type.includes("webgl")) return null;
      return getContext.call(this, type, ...args);
    };
  });
  await page.goto("./#how");
  const button = page.getByRole("button", { name: "Break it first" });
  await button.tap();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#tool-note")).toContainText("slow and failing APIs");
  await expect(page.locator("#how-scene")).toBeVisible();
  await context.close();
});

test("the live switchboard loads and remains usable after graphics loss", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./#how");
  const scene = page.locator("canvas[data-ready]");
  await expect(scene).toBeVisible({ timeout: 150_000 });
  const before = await scene.screenshot();
  await page.getByRole("button", { name: "Try odd ideas" }).click();
  await expect(page.locator("#tool-note")).toContainText("sketch or prototype");
  await expect.poll(async () => (await scene.screenshot()).equals(before), { timeout: 15_000 }).toBe(false);
  await scene.dispatchEvent("webglcontextlost");
  await expect(page.locator("#how-scene")).toBeVisible();
  await expect(page.getByRole("heading", { name: "How I work" })).toBeInViewport();
  await page.getByRole("button", { name: "Bring people along" }).click();
  await expect(page.locator("#tool-note")).toContainText("an objection in week one");
  expect(errors).toEqual([]);
});
