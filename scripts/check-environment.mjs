import assert from "node:assert/strict";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const artifacts = resolve(root, ".cache/environment-check");
await mkdir(artifacts, { recursive: true });
process.env.PLAYWRIGHT_BROWSERS_PATH ||= resolve(root, ".cache/ms-playwright");

const { chromium } = await import("@playwright/test");
const { default: Database } = await import("better-sqlite3");
const { default: express } = await import("express");
const { createServer: createHttpServer } = await import("node:http");
const { Server } = await import("socket.io");
const { io } = await import("socket.io-client");
const { build } = await import("vite");
const { default: react } = await import("@vitejs/plugin-react");

const results = {
  node: process.versions.node,
  platform: `${process.platform}/${process.arch}`,
  checks: {},
  browsers: [],
};
const databasePath = resolve(artifacts, "native-sqlite.db");
await rm(databasePath, { force: true });
let database = new Database(databasePath);
database.exec(
  "CREATE TABLE environment_probe (id INTEGER PRIMARY KEY, name TEXT NOT NULL)",
);
database
  .prepare("INSERT INTO environment_probe (name) VALUES (?)")
  .run("SynapticCanvas");
database.close();
database = new Database(databasePath);
assert.equal(
  database.prepare("SELECT name FROM environment_probe WHERE id=1").get().name,
  "SynapticCanvas",
);
results.checks.nativeSqlitePersistence = "pass";
results.sqliteVersion = database
  .prepare("select sqlite_version() AS version")
  .get().version;
database.close();

// Build a disposable real React/R3F fixture; this is not the application UI.
const fixture = resolve(artifacts, "fixture");
await mkdir(fixture, { recursive: true });
await writeFile(
  resolve(fixture, "index.html"),
  '<!doctype html><html><head><title>SynapticCanvas environment probe</title></head><body style="margin:0"><div id="root"></div><script type="module" src="/main.tsx"></script></body></html>',
);
await writeFile(
  resolve(fixture, "main.tsx"),
  `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas } from '@react-three/fiber';
import { shaderMaterial } from '@react-three/drei';
import { create } from 'zustand';
import { z } from 'zod';
const state = create(() => ({ ready: true }));
z.boolean().parse(state.getState().ready);
if (typeof shaderMaterial !== 'function') throw new Error('Drei is unavailable');
createRoot(document.getElementById('root')!).render(
  <main><h1>SynapticCanvas environment probe</h1><div style={{ width: 320, height: 200 }}>
    <Canvas camera={{position:[0,0,3]}} gl={{preserveDrawingBuffer:true}} onCreated={() => { (window as any).r3fReady = true; }}>
      <color attach="background" args={['#070a11']} />
      <mesh rotation={[0.3,0.5,0]}><boxGeometry /><meshBasicMaterial color="#80ffe5" /></mesh>
    </Canvas>
  </div><button onClick={async () => {const audio=new AudioContext();await audio.resume();(window as any).audioReady=audio.state;await audio.close();}}>Check audio</button></main>
);
`,
);
await build({
  root: fixture,
  configFile: false,
  plugins: [react()],
  logLevel: "warn",
  build: { outDir: resolve(artifacts, "dist"), emptyOutDir: true },
});
results.checks.viteReactR3fBuild = "pass";

const app = express();
app.get("/health", (_, response) => response.json({ ready: true }));
app.use(express.static(resolve(artifacts, "dist")));
const server = createHttpServer(app);
const sockets = new Server(server);
sockets.on("connection", (socket) =>
  socket.on("environment:ping", (value, reply) => reply(value)),
);
await new Promise((done, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", done);
});
const url = `http://127.0.0.1:${server.address().port}`;
let client;
try {
  const response = await fetch(`${url}/health`);
  assert.deepEqual(await response.json(), { ready: true });
  results.checks.expressHttp = "pass";
  client = io(url, { transports: ["websocket"], reconnection: false });
  await new Promise((done, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Socket handshake timed out")),
      10000,
    );
    client.once("connect_error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    client.once("connect", () =>
      client
        .timeout(5000)
        .emit("environment:ping", { value: 41 }, (error, value) => {
          clearTimeout(timer);
          try {
            assert.ifError(error);
            assert.deepEqual(value, { value: 41 });
            done();
          } catch (failure) {
            reject(failure);
          }
        }),
    );
  });
  results.checks.socketIoWebSocket = "pass";

  const candidates = [
    { name: "playwright-managed", executablePath: chromium.executablePath() },
  ];
  if (existsSync("/usr/bin/chromium"))
    candidates.push({ name: "system", executablePath: "/usr/bin/chromium" });
  for (const candidate of candidates) {
    const browser = await chromium.launch({
      headless: true,
      executablePath: candidate.executablePath,
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    });
    try {
      const page = await browser.newPage({
        viewport: { width: 960, height: 640 },
      });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(url);
      await page.waitForFunction(() => window.r3fReady === true);
      await page.waitForFunction(() => {
        const canvas = document.querySelector("canvas");
        const gl = canvas?.getContext("webgl2");
        if (!gl) return false;
        const pixels = new Uint8Array(4);
        gl.readPixels(
          Math.floor(canvas.width / 2),
          Math.floor(canvas.height / 2),
          1,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          pixels,
        );
        return pixels[0] > 20 && pixels[1] > 100;
      });
      const graphics = await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 8;
        canvas.height = 8;
        const gl = canvas.getContext("webgl2");
        if (!gl) throw new Error("WebGL2 unavailable");
        const vertex = gl.createShader(gl.VERTEX_SHADER);
        gl.shaderSource(
          vertex,
          "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.0-1.0,0.0,1.0);}",
        );
        gl.compileShader(vertex);
        if (!gl.getShaderParameter(vertex, gl.COMPILE_STATUS))
          throw new Error(gl.getShaderInfoLog(vertex));
        const fragment = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(
          fragment,
          "#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(gl_FragCoord.xy/8.0,0.5,1.0);}",
        );
        gl.compileShader(fragment);
        if (!gl.getShaderParameter(fragment, gl.COMPILE_STATUS))
          throw new Error(gl.getShaderInfoLog(fragment));
        const program = gl.createProgram();
        gl.attachShader(program, vertex);
        gl.attachShader(program, fragment);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS))
          throw new Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        const pixels = new Uint8Array(4);
        gl.readPixels(4, 4, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        if (pixels[0] < 100 || pixels[1] < 100 || pixels[2] < 100)
          throw new Error("GLSL draw/readback failed");
        const extension = gl.getExtension("EXT_color_buffer_float");
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA16F,
          8,
          8,
          0,
          gl.RGBA,
          gl.HALF_FLOAT,
          null,
        );
        const framebuffer = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          texture,
          0,
        );
        const complete =
          gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        const debug = gl.getExtension("WEBGL_debug_renderer_info");
        const renderer = debug
          ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)
          : gl.getParameter(gl.RENDERER);
        const result = {
          webgl2: true,
          glsl300CompileLinkDraw: true,
          pixel: Array.from(pixels),
          halfFloatFramebuffer: !!extension && complete,
          renderer,
          maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
          microphoneApi: !!navigator.mediaDevices?.getUserMedia,
        };
        gl.deleteFramebuffer(framebuffer);
        gl.deleteTexture(texture);
        gl.deleteProgram(program);
        gl.deleteShader(vertex);
        gl.deleteShader(fragment);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return result;
      });
      assert.equal(graphics.halfFloatFramebuffer, true);
      assert.equal(graphics.microphoneApi, true);
      await page.getByRole("button", { name: "Check audio" }).click();
      await page.waitForFunction(() => window.audioReady === "running");
      assert.deepEqual(errors, []);
      await page.screenshot({
        path: resolve(artifacts, `${candidate.name}.png`),
      });
      results.browsers.push({
        name: candidate.name,
        version: browser.version(),
        executablePath: candidate.executablePath || chromium.executablePath(),
        r3fCanvas: "rendered",
        webAudio: "running after click",
        pageErrors: errors,
        ...graphics,
      });
    } finally {
      await browser.close();
    }
  }
} finally {
  client?.disconnect();
  await new Promise((done) => sockets.close(done));
  if (server.listening) await new Promise((done) => server.close(done));
}
results.scope =
  "Environment validation with a disposable fixture; no SynapticCanvas application feature is claimed complete. Browser rendering uses SwiftShader software graphics, not a physical-GPU performance benchmark.";
await writeFile(
  resolve(artifacts, "result.json"),
  JSON.stringify(results, null, 2) + "\n",
);
console.log(JSON.stringify(results, null, 2));
