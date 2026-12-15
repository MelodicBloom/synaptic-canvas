import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url)),
  folder = resolve(root, ".cache/fluid-probe");
await mkdir(folder, { recursive: true });
const entry = resolve(folder, "index.html");
await writeFile(
  entry,
  '<!doctype html><title>Fluid pressure probe</title><script type="module" src="/tests/rendering/fluidProbe.ts"></script>',
);
process.env.PLAYWRIGHT_BROWSERS_PATH ||= resolve(root, ".cache/ms-playwright");
const { build } = await import("vite");
const express = (await import("express")).default;
const { chromium } = await import("@playwright/test");
await build({
  root,
  configFile: false,
  logLevel: "warn",
  build: {
    outDir: resolve(folder, "dist"),
    emptyOutDir: true,
    rolldownOptions: { input: entry },
  },
});
const app = express();
app.use(express.static(resolve(folder, "dist"), { dotfiles: "allow" }));
const server = app.listen(0, "127.0.0.1");
await new Promise((done) => server.once("listening", done));
let browser;
try {
  browser = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage();
  await page.goto(
    `http://127.0.0.1:${server.address().port}/.cache/fluid-probe/index.html`,
  );
  await page.waitForFunction(() => window.fluidProbe);
  const result = await page.evaluate(() => window.fluidProbe);
  await writeFile(
    resolve(folder, "result.json"),
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
} finally {
  await browser?.close();
  await new Promise((done) => server.close(done));
}
