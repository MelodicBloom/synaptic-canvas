import { it, expect } from "vitest";
import { validateSource, mapDiagnostics } from "../../src/editor/compiler";
import { recordHumanInterval, phantomStep } from "../../shared/automation";
import { createDefaultProject } from "../../shared/schema";
import { aggregateBands } from "../../src/audio/bands";
it("rejects oversized and unbounded shader source", () => {
  expect(validateSource("x".repeat(16385))).toBeTruthy();
  expect(
    validateSource(
      "vec3 user_effect(vec3 c,vec2 uv,float t){while(true){}return c;}",
    ),
  ).toBeTruthy();
  expect(
    validateSource("vec3 user_effect(vec3 c,vec2 uv,float t){return c;}"),
  ).toBe("");
});
it("maps compiler lines into editable source", () =>
  expect(mapDiagnostics("ERROR: 0:12: syntax error", 8)).toContain("Line 4"));
it("attributes dwell to the prior state and excludes hidden or excessive gaps", () => {
  const p = createDefaultProject(0);
  expect(recordHumanInterval(p, 20000, true)?.project).toEqual(p);
  expect(recordHumanInterval(p, 20000, false)).toBeNull();
  expect(recordHumanInterval(p, 121000, true)).toBeNull();
});
it("keeps Phantom off by default and bounded when enabled", () => {
  const p = createDefaultProject(0);
  expect(phantomStep(p, 20000, 20000)).toBeNull();
  p.phantom = true;
  expect(phantomStep(p, 14000, 20000)).toBeNull();
  const a = phantomStep(p, 20000, 20000);
  expect(a?.type).toBe("param");
});
it("aggregates real FFT bins within Nyquist and normalizes silence", () => {
  const zero = new Uint8Array(512);
  expect(aggregateBands(zero, 48000, 1024)).toEqual({
    bass: 0,
    mid: 0,
    treble: 0,
    level: 0,
  });
  zero[2] = 255;
  expect(aggregateBands(zero, 48000, 1024).bass).toBeGreaterThan(0);
  expect(aggregateBands(zero, 48000, 1024).treble).toBe(0);
});
it("excludes intervals touched by automation from human preferences", () => {
  expect(
    recordHumanInterval(createDefaultProject(0), 20000, true, true),
  ).toBeNull();
});
it("rejects loops whose update cannot reach their constant bound", () => {
  expect(
    validateSource(
      "vec3 user_effect(vec3 c,vec2 uv,float t){for(int i=0;i<128;i--){c+=0.1;}return c;}",
    ),
  ).toBeTruthy();
  expect(
    validateSource(
      "vec3 user_effect(vec3 c,vec2 uv,float t){for(int i=0;i<4;i++){i=0;}return c;}",
    ),
  ).toBeTruthy();
  expect(
    validateSource(
      "vec3 user_effect(vec3 c,vec2 uv,float t){for(int i=0;i<4;i++){c+=0.1;}return c;}",
    ),
  ).toBe("");
});
