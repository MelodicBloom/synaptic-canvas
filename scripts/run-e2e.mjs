import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
const root = fileURLToPath(new URL("../", import.meta.url));
const port = process.env.SYNAPTIC_E2E_PORT || "4173";
const url = `http://127.0.0.1:${port}`;
const server = spawn(
  process.execPath,
  ["--import", "tsx", "server/index.ts"],
  {
    cwd: root,
    env: {
      ...process.env,
      PORT: port,
      DATA_DIR: resolve(root, ".cache/e2e-data"),
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
server.stdout.pipe(process.stdout);
server.stderr.pipe(process.stderr);
let child;
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(url + "/api/health");
      if (r.ok) {
        ready = true;
        break;
      }
    } catch {}
    await delay(100);
  }
  if (!ready) throw new Error("Built server did not become ready");
  child = spawn(
    process.execPath,
    [resolve(root, "scripts/playwright.mjs"), "test", ...process.argv.slice(2)],
    {
      cwd: root,
      env: { ...process.env, SYNAPTIC_TEST_URL: url },
      stdio: "inherit",
    },
  );
  process.exitCode = await new Promise((done, reject) => {
    child.once("error", reject);
    child.once("exit", (code) => done(code ?? 1));
  });
} finally {
  child?.kill("SIGTERM");
  server.kill("SIGTERM");
  await Promise.race([
    new Promise((done) => server.once("exit", done)),
    delay(5000),
  ]);
  if (server.exitCode === null) server.kill("SIGKILL");
}
