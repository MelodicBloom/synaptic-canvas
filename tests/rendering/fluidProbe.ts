import * as T from "three";
import { FluidSolver } from "../../src/systems/fluidSolver";
declare global {
  interface Window {
    fluidProbe: {
      ok: boolean;
      before?: number;
      after?: number;
      error?: string;
    };
  }
}
const gl = new T.WebGLRenderer({ antialias: false });
gl.setSize(32, 32);
document.body.appendChild(gl.domElement);
try {
  const solver = new FluidSolver(gl, 32, 16, 41),
    target = new T.WebGLRenderTarget(32, 32, {
      type: T.FloatType,
      depthBuffer: false,
    }),
    pixels = new Float32Array(32 * 32 * 4);
  solver.pass("seed", solver.velocity.read, null, { seed: 41 });
  const norm = () => {
    solver.pass("divergence", target, solver.velocity.read.texture);
    gl.readRenderTargetPixels(target, 0, 0, 32, 32, pixels);
    let sum = 0,
      n = 0;
    for (let y = 3; y < 29; y++)
      for (let x = 3; x < 29; x++) {
        sum += Math.abs(pixels[(y * 32 + x) * 4]);
        n++;
      }
    return sum / n;
  };
  const before = norm();
  solver.step(0, {
    time: 0,
    pointer: new T.Vector2(0.5, 0.5),
    force: new T.Vector2(),
    radius: 0.04,
    dissipation: 0.985,
    sumi: false,
    push: 0,
    flow: 0,
  });
  const after = norm();
  window.fluidProbe = {
    ok: Number.isFinite(after) && after < before * 0.95,
    before,
    after,
  };
  target.dispose();
  solver.dispose();
} catch (e) {
  window.fluidProbe = { ok: false, error: (e as Error).message };
} finally {
  gl.dispose();
}
