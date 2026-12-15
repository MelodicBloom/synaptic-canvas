import { test, expect } from "@playwright/test";
test("controller and viewer synchronize controls and viewer writes are rejected", async ({
  page: a,
  browser,
  baseURL,
}) => {
  test.setTimeout(90000);
  const second = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 720 },
    isMobile: false,
  });
  try {
    const b = await second.newPage();
    await a.goto("/");
    if (
      await a.getByRole("button", { name: "Controls", exact: true }).isVisible()
    )
      await a.getByRole("button", { name: "Controls", exact: true }).click();
    await a.getByRole("button", { name: "Local session", exact: true }).click();
    await a.getByRole("button", { name: "Create room", exact: true }).click();
    await expect(
      a.getByRole("textbox", { name: "Viewer invitation URL" }),
    ).toBeVisible({ timeout: 20000 });
    const link = await a
      .getByRole("textbox", { name: "Viewer invitation URL" })
      .inputValue();
    await a.getByRole("button", { name: "Close dialog" }).click();
    await b.goto(link);
    await expect(b.locator(".status-bar")).toContainText("viewer", {
      timeout: 20000,
    });
    await a.getByRole("slider", { name: "Fold", exact: true }).fill("1.3");
    await expect(b.getByRole("spinbutton", { name: "Fold value" })).toHaveValue(
      "1.3",
      { timeout: 20000 },
    );
    await expect(
      b.getByRole("slider", { name: "Fold", exact: true }),
    ).toBeDisabled();
    await b.reload();
    await expect(b.getByRole("spinbutton", { name: "Fold value" })).toHaveValue(
      "1.3",
      { timeout: 20000 },
    );
    await second.setOffline(true);
    await expect(b.locator(".status-bar")).toContainText("Reconnecting", {
      timeout: 20000,
    });
    await a.getByRole("slider", { name: "Fold", exact: true }).fill("1.6");
    await second.setOffline(false);
    await expect(b.getByRole("spinbutton", { name: "Fold value" })).toHaveValue(
      "1.6",
      { timeout: 20000 },
    );
    await a.reload();
    if (
      await a.getByRole("button", { name: "Controls", exact: true }).isVisible()
    )
      await a.getByRole("button", { name: "Controls", exact: true }).click();
    await expect(a.locator(".status-bar")).toContainText("controller", {
      timeout: 20000,
    });
    await expect(a.getByRole("spinbutton", { name: "Fold value" })).toHaveValue(
      "1.6",
      { timeout: 20000 },
    );
    await b.getByRole("button", { name: "Shader Editor", exact: true }).click();
    await b.locator(".cm-content").click();
    await b.keyboard.press("ControlOrMeta+a");
    await b.keyboard.insertText("my unfinished shader draft");
    await a.getByRole("button", { name: "Shader Editor", exact: true }).click();
    await a
      .getByRole("combobox", { name: "Shader examples" })
      .selectOption({ label: "Spectral waves" });
    await a
      .getByRole("button", { name: "Compile & apply", exact: true })
      .click();
    await expect(a.locator(".diagnostics")).toContainText("Applied");
    await expect(
      b.getByRole("button", { name: "Use room draft", exact: true }),
    ).toBeVisible({ timeout: 20000 });
    await expect(b.locator(".cm-content")).toContainText(
      "my unfinished shader draft",
    );
    expect(
      await b.evaluate(
        () =>
          JSON.parse(localStorage.getItem("synaptic-project-v1") || "{}")
            .shaderCode,
      ),
    ).not.toContain("vec3 wave");
    await b
      .getByRole("button", { name: "Use room draft", exact: true })
      .click();
    await expect(b.locator(".cm-content")).toContainText("vec3 wave");
  } finally {
    await second.close();
  }
});
