import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
test("PNG capture, clean output and context recovery keep the project", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/");
  const mobile = await page
    .getByRole("button", { name: "Controls", exact: true })
    .isVisible();
  if (mobile)
    await page.getByRole("button", { name: "Controls", exact: true }).click();
  await page.getByRole("slider", { name: "Fold", exact: true }).fill("1.2");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Capture PNG", exact: true }).click();
  const image = await download;
  expect(image.suggestedFilename()).toBe("synaptic-canvas.png");
  expect(await image.failure()).toBeNull();
  const bytes = await readFile((await image.path())!);
  const pixels = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(
      new Blob([new Uint8Array(data)], { type: "image/png" }),
    );
    const canvas = new OffscreenCanvas(64, 64),
      ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0, 64, 64);
    const rgba = ctx.getImageData(0, 0, 64, 64).data;
    const colors = new Set<string>();
    for (let i = 0; i < rgba.length; i += 4)
      colors.add(`${rgba[i]},${rgba[i + 1]},${rgba[i + 2]}`);
    bitmap.close();
    return { width: bitmap.width, colors: colors.size };
  }, Array.from(bytes));
  expect(pixels.colors).toBeGreaterThan(10);
  await page.getByRole("button", { name: "Output", exact: true }).click();
  await expect(page.locator(".app")).toHaveClass(/output-mode/);
  await page.keyboard.press("Escape");
  await expect(page.locator(".app-header")).toBeVisible();
  await page
    .locator("canvas")
    .evaluate((c: HTMLCanvasElement) =>
      c.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext(),
    );
  await expect(
    page.getByRole("heading", { name: "Rendering paused" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Retry rendering" }).click();
  await expect(page.locator("canvas")).toBeVisible();
  await expect(
    page.getByRole("spinbutton", { name: "Fold value" }),
  ).toHaveValue("1.2");
});
test("reduced motion starts paused and editor input does not trigger shortcuts", async ({
  browser,
}) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Play", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("spinbutton", { name: "BPM", exact: true })
      .fill("150");
    await expect(
      page.locator(".system-button[aria-pressed=true]"),
    ).toContainText("Geometric");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  } finally {
    await context.close();
  }
});
test("local audio file drives actual FFT meters and stops cleanly", async ({
  page,
}) => {
  test.setTimeout(60000);
  const rate = 8000,
    length = rate * 2,
    buffer = Buffer.alloc(44 + length * 2);
  buffer.write("RIFF");
  buffer.writeUInt32LE(36 + length * 2, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(length * 2, 40);
  for (let i = 0; i < length; i++)
    buffer.writeInt16LE(
      Math.round(Math.sin((i / rate) * Math.PI * 2 * 100) * 28000),
      44 + i * 2,
    );
  await page.goto("/");
  await page.getByRole("button", { name: "Audio", exact: true }).click();
  await page
    .getByLabel("Local audio file", { exact: true })
    .setInputFiles({ name: "test-tone.wav", mimeType: "audio/wav", buffer });
  await expect(
    page.getByText("Playing local file", { exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.getByRole("meter", { name: "bass level" }).getAttribute("value"),
    )
    .not.toBe("0");
  await page.getByRole("button", { name: "Stop audio" }).click();
  await expect(page.getByText("Microphone off", { exact: true })).toBeVisible();
  await expect(page.getByRole("meter", { name: "bass level" })).toHaveAttribute(
    "value",
    "0",
  );
});
