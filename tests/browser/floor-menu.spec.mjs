import { expect, test } from "@playwright/test";

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };
const butter = "rgb(247, 201, 112)";
const bone = "rgb(246, 238, 221)";

// The menu looks the same without the 3D office, which is slow to load.
test.beforeEach(async ({ page }) => {
  await page.route(/\/officeScene(?:\.[^/]+)?\.(?:js|ts)$/, (route) => route.abort());
});

const open = async (page, viewport, path = "./") => {
  await page.setViewportSize(viewport);
  await page.goto(path);
  const menu = page.getByRole("navigation", { name: "Floors" });
  return {
    menu,
    rail: menu.locator(".rail"),
    car: menu.locator(".car"),
    link: (name) => menu.getByRole("link", { name }),
  };
};

const pseudoBox = (car) => car.evaluate((element) => {
  const { x, y } = element.getBoundingClientRect();
  const style = getComputedStyle(element, "::before");
  return {
    x: x + parseFloat(style.left),
    y: y + parseFloat(style.top),
    width: parseFloat(style.width),
    height: parseFloat(style.height),
  };
});

// Measured from the links, because a headed scrollbar narrows the mobile menu.
const betweenEndFloors = async (link) => {
  const [first, last] = await Promise.all(["5 Desk", "0 Coffee"].map(async (name) => {
    const { x, width } = await link(name).boundingBox();
    return x + width / 2;
  }));
  return { x: first, width: last - first };
};

for (const [layout, viewport, lineSize, lift] of [
  ["desktop", desktop, () => ({ width: 1, height: 230 }), { width: 9, height: 16 }],
  [
    "mobile",
    mobile,
    async (link) => ({ width: (await betweenEndFloors(link)).width, height: 1 }),
    { width: 16, height: 9 },
  ],
]) {
  test(`the ${layout} menu shows the shaft line and the lift car`, async ({ page }) => {
    const { rail, car, link } = await open(page, viewport);

    await expect(rail).toBeVisible();
    await expect(rail).toHaveCSS("opacity", "1");
    const box = await rail.boundingBox();
    const line = await lineSize(link);
    expect(box.width).toBeCloseTo(line.width, 0);
    expect(box.height).toBeCloseTo(line.height, 0);
    expect(await pseudoBox(car)).toMatchObject(lift);
  });
}

test("only the floor number turns butter for hover, the current floor and a ride's target", async ({ page }) => {
  const { link } = await open(page, desktop);
  const current = link("5 Desk");
  await expect(current.locator("b")).toHaveCSS("color", butter);
  await expect(current.locator(".title")).toHaveCSS("color", bone);

  const other = link("4 Selected work");
  await expect(other.locator("b")).toHaveCSS("color", bone);
  await other.hover();
  await expect(other.locator("b")).toHaveCSS("color", butter);

  // The office scene marks the floor a ride is heading to with `next`.
  const target = link("1 Off the clock");
  await target.evaluate((element) => element.classList.add("next"));
  await expect(target.locator("b")).toHaveCSS("color", butter);
});

test("a floor's label slides in beside it on hover and keyboard focus", async ({ page }) => {
  const { link } = await open(page, desktop);
  const work = link("4 Selected work");
  const title = work.locator(".title");
  await expect(title).toHaveCSS("opacity", "0");
  await expect(title).toHaveCSS("transform", "matrix(1, 0, 0, 1, 6, 0)");
  await expect(title).toHaveCSS("font-size", "15px");
  await expect(title).toHaveCSS("font-weight", "400");

  await work.hover();
  await expect(title).toHaveCSS("opacity", "1");
  await expect(title).toHaveCSS("transform", "none");

  await page.mouse.move(0, 0);
  await expect(title).toHaveCSS("opacity", "0");
  await link("5 Desk").focus();
  await page.keyboard.press("Tab");
  await expect(title).toHaveCSS("opacity", "1");
  await expect(work).toHaveCSS("outline", `2px solid ${butter}`);
  await expect(work).toHaveCSS("outline-offset", "-4px");
});

test("the lift car follows the current floor when the office is not running", async ({ page }) => {
  const { car, link } = await open(page, desktop);
  const top = (await pseudoBox(car)).y;

  await link("0 Coffee").click();

  await expect(link("0 Coffee")).toHaveAttribute("aria-current", "location");
  await expect.poll(async () => (await pseudoBox(car)).y - top).toBeCloseTo(230, 0);
});

test("the mobile menu sets its numbers below the shaft line", async ({ page }) => {
  const { rail, link } = await open(page, mobile);
  const number = link("4 Selected work").locator("b");

  await expect(number).toHaveCSS("font-size", "17px");
  expect((await number.boundingBox()).y - (await rail.boundingBox()).y).toBeCloseTo(16.5, 0);
  expect((await rail.boundingBox()).x).toBeCloseTo((await betweenEndFloors(link)).x, 0);
  await expect(link("4 Selected work").locator(".title")).toBeHidden();
});

test("the menu tightens on a short landscape screen", async ({ page }) => {
  const { menu, rail } = await open(page, { width: 844, height: 390 });

  expect((await menu.boundingBox()).height).toBe(256);
  expect((await rail.boundingBox()).height).toBeCloseTo(210, 0);
});

test("the menu's type grows on a large screen", async ({ page }) => {
  const { link } = await open(page, { width: 1920, height: 1080 });

  await expect(link("4 Selected work").locator("b")).toHaveCSS("font-size", "18px");
});

test("without JavaScript the menu keeps its line but no misleading car", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const { rail, car, link } = await open(await context.newPage(), desktop);

  await expect(rail).toBeVisible();
  await expect(car).toBeHidden();
  await expect(link("0 Coffee")).toBeVisible();
  await context.close();
});
