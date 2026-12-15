import { test, expect } from "@playwright/test";
test("invalid imports are atomic and an unavailable service keeps device presets", async ({
  page,
  request,
}) => {
  test.setTimeout(60000);
  const before = await (await request.get("/api/presets")).json();
  const invalid = await request.post("/api/presets/import", {
    data: [{ name: "bad", configuration: {} }],
  });
  expect(invalid.ok()).toBe(false);
  expect((await (await request.get("/api/presets")).json()).length).toBe(
    before.length,
  );
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/");
  if (
    await page
      .getByRole("button", { name: "Controls", exact: true })
      .isVisible()
  )
    await page.getByRole("button", { name: "Controls", exact: true }).click();
  await page.getByRole("button", { name: "Save preset", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Preset name", exact: true })
    .fill("Device recovery");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save preset", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await page
    .getByRole("button", { name: "Preset Library", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Search presets" })
    .fill("Device recovery");
  await expect(
    page.getByText("Device recovery", { exact: true }),
  ).toBeVisible();
});
test("tablet parameters use a reachable drawer without horizontal overflow", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 900, height: 900 },
  });
  try {
    const page = await context.newPage();
    await page.goto("/");
    await expect(
      page.getByRole("complementary", { name: "Parameters", exact: true }),
    ).toBeHidden();
    await page.getByRole("button", { name: "Parameters", exact: true }).click();
    await expect(
      page.getByRole("slider", { name: "Fold", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Close parameters", exact: true })
      .click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  } finally {
    await context.close();
  }
});
