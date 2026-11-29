import { expect, test } from "@playwright/test";

const routes = [
  "/",
  "/problem/list",
  "/problem/A1000",
  "/contest/list",
  "/discuss",
  "/article",
  "/training/list",
  "/class",
  "/help-center",
  "/ticket",
  "/api",
];

for (const route of routes) {
  test(`desktop shell renders ${route}`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator("body.ol-desktop")).toBeVisible();
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator('script[src^="http"]')).toHaveCount(0);
    await expect(page.locator('a[href^="/"][target="_blank"]')).toHaveCount(0);
  });
}

test("guest cannot access the admin panel", async ({ page }) => {
  const response = await page.goto("/admin");
  expect(response?.status()).toBe(403);
  await expect(page.getByText("需要管理员权限")).toBeVisible();
});

test("desktop layout keeps the mirror minimum content width", async ({ page }) => {
  await page.goto("/problem/list");
  const minWidth = await page.locator("body").evaluate((element) =>
    getComputedStyle(element).minWidth,
  );
  expect(Number.parseInt(minWidth, 10)).toBeGreaterThanOrEqual(1240);
});

test("local fonts load and unknown mirror assets return a clean 404", async ({
  request,
}) => {
  const font = await request.get("/__a/KaTeX_Main-Regular.woff2");
  expect(font.status()).toBe(200);
  expect(font.headers()["content-type"]).toBe("font/woff2");

  const missing = await request.get("/__a/does-not-exist.woff2");
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toBe("Not found");
});
