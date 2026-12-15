import { test, expect } from "@playwright/test";
test("studio loads, controls work, and all visual systems render", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "SynapticCanvas" }),
  ).toBeVisible();
  await expect(page.locator("canvas")).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.screenshot({
    path:
      ".cache/" +
      (info.project.name === "desktop-chromium"
        ? "studio-desktop.png"
        : "studio-mobile.png"),
    fullPage: info.project.name === "mobile-chromium",
  });
  for (const name of [
    "Geometric",
    "Organic",
    "Mandala",
    "Glitch",
    "Hyper Tunnel",
    "Prismatic",
    "Thin Film",
    "Suminagashi",
    "Lenticular",
    "Sandbox",
  ]) {
    if (info.project.name === "mobile-chromium") {
      await page.getByRole("button", { name: "Systems", exact: true }).click();
    }
    await page.locator(".system-button").filter({ hasText: name }).click();
    await expect(page.locator("canvas")).toBeVisible();
    await page.waitForTimeout(650);
    await expect(
      page.getByText("Rendering paused", { exact: true }),
    ).toHaveCount(0);
    const data = await page.locator("canvas").screenshot({
      path: `.cache/${info.project.name}-${name.replaceAll(" ", "-")}.png`,
    });
    expect(data.length, name).toBeGreaterThan(2500);
  }
  if (info.project.name === "desktop-chromium")
    await page.screenshot({ path: ".cache/editor-desktop.png" });
  expect(errors).toEqual([]);
});
test("save a preset, find it, rename it, and load it", async ({
  page,
}, info) => {
  await page.goto("/");
  if (
    (await page
      .getByRole("button", { name: "Controls", exact: true })
      .count()) > 0 &&
    (await page
      .getByRole("button", { name: "Controls", exact: true })
      .isVisible())
  )
    await page.getByRole("button", { name: "Controls", exact: true }).click();
  await page.getByRole("button", { name: "Save preset", exact: true }).click();
  const name = "QA look " + Date.now();
  await page
    .getByRole("textbox", { name: "Preset name", exact: true })
    .fill(name);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save preset", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Preset Library", exact: true })
    .click();
  await page.getByRole("textbox", { name: "Search presets" }).fill(name);
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Rename " + name, exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "New preset name" })
    .fill(name + " renamed");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.screenshot({
    path: `.cache/library-${info.project.name}.png`,
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Load " + name + " renamed", exact: true })
    .click();
  await expect(page.locator(".canvas-heading")).toContainText(name);
});
test("invalid shader preserves the last working output", async ({ page }) => {
  test.setTimeout(60000);
  await page.goto("/");
  await page
    .getByRole("combobox", { name: "Quality", exact: true })
    .selectOption("low");
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page
    .getByRole("button", { name: "Shader Editor", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Shader examples" })
    .selectOption({ label: "Spectral waves" });
  await page
    .getByRole("button", { name: "Compile & apply", exact: true })
    .click();
  await expect(page.locator(".diagnostics")).toContainText("Applied");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("synaptic-project-v1") || "{}")
            .shaderCode,
      ),
    )
    .toContain("vec3 wave");
  const before = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("synaptic-project-v1") || "{}")
        .shaderCode,
  );
  const renderedBefore = await page.locator("canvas").screenshot();
  const code = page.locator(".cm-content");
  await code.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(
    "vec3 user_effect(vec3 color, vec2 uv, float time) { return broken_symbol; }",
  );
  await page
    .getByRole("button", { name: "Compile & apply", exact: true })
    .click();
  await expect(page.locator(".diagnostics")).toContainText(
    "Compilation failed",
  );
  await expect(page.locator(".diagnostics")).toContainText("Line 1");
  await expect(page.locator("canvas")).toBeVisible();
  await page.waitForTimeout(500);
  const after = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("synaptic-project-v1") || "{}")
        .shaderCode,
  );
  expect(after).toBe(before);
  expect(
    (await page.locator("canvas").screenshot()).equals(renderedBefore),
  ).toBe(true);
  await page.reload();
  await page
    .getByRole("button", { name: "Shader Editor", exact: true })
    .click();
  await expect(page.locator(".cm-content")).toContainText("broken_symbol");
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  await expect(page.locator(".cm-content")).toHaveText("");
  await page.keyboard.insertText(
    "float hash(vec2 p){return 0.0;}\nvec3 user_effect(vec3 color, vec2 uv, float time){return color;}",
  );
  await page
    .getByRole("button", { name: "Compile & apply", exact: true })
    .click();
  await expect(page.locator(".diagnostics")).toContainText(
    "Compilation failed",
  );
  await expect(page.locator(".diagnostics")).toContainText("hash");
  await page.waitForTimeout(500);
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("synaptic-project-v1") || "{}")
          .shaderCode,
    ),
  ).toBe(before);
});
