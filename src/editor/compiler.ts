import {
  fullVertex,
  uniformsHeader,
  sandboxFragment,
} from "../rendering/shaders";
import { UserEffect } from "../rendering/UserEffect";
import { EffectPass, BloomEffect } from "postprocessing";
import {
  Scene,
  Camera,
  Mesh,
  PlaneGeometry,
  HalfFloatType,
  WebGLRenderTarget,
  Vector4,
  type WebGLRenderer,
} from "three";
export function validateSource(source: string) {
  if (new TextEncoder().encode(source).length > 16384)
    return "Source exceeds 16 KiB";
  const s = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  if (!/vec3\s+user_effect\s*\(/.test(s))
    return "Define vec3 user_effect(vec3 color, vec2 uv, float time)";
  if (/#|\b(uniform|attribute|varying|while|do|main)\b/.test(s))
    return "Use function code only: no directives, new uniforms, main, while or do loops";
  const loops = s.match(/\bfor\s*\([^)]*\)/g) || [];
  const body = s.replace(/\bfor\s*\([^)]*\)/g, "");
  for (const loop of loops) {
    const bounded = loop.match(
      /^for\s*\(\s*int\s+([A-Za-z_]\w*)\s*=\s*(\d+)\s*;\s*\1\s*<\s*(\d+)\s*;\s*(?:\1\s*\+\+|\+\+\s*\1)\s*\)$/,
    );
    if (!bounded || +bounded[2] >= +bounded[3] || +bounded[3] > 128)
      return "Use for(int i=0; i<N; i++) with a constant N up to 128";
    const counter = bounded[1];
    if (
      new RegExp(
        `\\b${counter}\\s*(?:=(?!=)|[+*/%-]=|\\+\\+|--)|(?:\\+\\+|--)\\s*${counter}\\b`,
      ).test(body)
    )
      return "Loop counters cannot be changed in the function body";
  }
  return "";
}
export function mapDiagnostics(log: string, lineOffset: number) {
  return log.replace(
    /ERROR:\s*\d+:(\d+):/g,
    (_, line) => `Line ${Math.max(1, Number(line) - lineOffset)}:`,
  );
}
export function compileCandidate(
  gl: WebGL2RenderingContext,
  code: string,
  renderer?: WebGLRenderer,
): { ok: boolean; diagnostics: string } {
  const invalid = validateSource(code);
  if (invalid) return { ok: false, diagnostics: invalid };
  const prefix = "#version 300 es\n" + uniformsHeader;
  const vertex = gl.createShader(gl.VERTEX_SHADER),
    fragment = gl.createShader(gl.FRAGMENT_SHADER),
    program = gl.createProgram();
  if (!vertex || !fragment || !program)
    return { ok: false, diagnostics: "Graphics context unavailable" };
  try {
    gl.shaderSource(vertex, "#version 300 es\n" + fullVertex);
    gl.shaderSource(fragment, "#version 300 es\n" + sandboxFragment(code));
    for (const shader of [vertex, fragment]) {
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        return {
          ok: false,
          diagnostics: mapDiagnostics(
            gl.getShaderInfoLog(shader) || "Compile failed",
            prefix.split("\n").length - 1,
          ),
        };
    }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    return gl.getProgramParameter(program, gl.LINK_STATUS)
      ? renderer
        ? compileEffect(renderer, code)
        : { ok: true, diagnostics: "" }
      : {
          ok: false,
          diagnostics: gl.getProgramInfoLog(program) || "Link failed",
        };
  } finally {
    gl.deleteProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
  }
}

// Exercise the same library integration used by the sole output chain, before promotion.
function compileEffect(renderer: WebGLRenderer, code: string) {
  const effect = new UserEffect(code);
  const bloom = new BloomEffect({
    intensity: 0.45,
    luminanceThreshold: 0.8,
    mipmapBlur: true,
  });
  const pass = new EffectPass(new Camera(), effect, bloom);
  const geometry = new PlaneGeometry(2, 2);
  const scene = new Scene();
  const target = new WebGLRenderTarget(1, 1);
  const previousTarget = renderer.getRenderTarget();
  const previousViewport = renderer.getViewport(new Vector4()).clone();
  const previousScissor = renderer.getScissor(new Vector4()).clone();
  const previousScissorTest = renderer.getScissorTest();
  const previousHandler = renderer.debug.onShaderError;
  const previousCheck = renderer.debug.checkShaderErrors;
  let diagnostics = "";
  renderer.debug.checkShaderErrors = true;
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    diagnostics =
      gl.getShaderInfoLog(fragment) ||
      gl.getProgramInfoLog(program) ||
      gl.getShaderInfoLog(vertex) ||
      "Effect compilation failed";
  };
  try {
    pass.initialize(renderer, false, HalfFloatType);
    scene.add(new Mesh(geometry, pass.fullscreenMaterial));
    renderer.setRenderTarget(target);
    renderer.setScissorTest(false);
    renderer.render(scene, new Camera());
    return {
      ok: !diagnostics,
      diagnostics: diagnostics ? "Effect wrapper: " + diagnostics : "",
    };
  } catch (error) {
    return {
      ok: false,
      diagnostics:
        "Effect wrapper: " +
        (error instanceof Error ? error.message : String(error)),
    };
  } finally {
    renderer.debug.onShaderError = previousHandler;
    renderer.debug.checkShaderErrors = previousCheck;
    renderer.setRenderTarget(previousTarget);
    renderer.setViewport(previousViewport);
    renderer.setScissor(previousScissor);
    renderer.setScissorTest(previousScissorTest);
    target.dispose();
    geometry.dispose();
    pass.dispose();
  }
}
