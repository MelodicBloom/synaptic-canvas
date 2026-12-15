import { describe, it, expect } from "vitest";
import {
  createDefaultProject,
  validateProject,
  parseProject,
  serializeProject,
} from "../../shared/schema";
import { applyAction } from "../../shared/actions";
import { transportPosition } from "../../shared/clock";
describe("project contracts", () => {
  it("creates ten independent systems with the approved defaults", () => {
    const p = createDefaultProject(1000);
    expect(p).toMatchObject({
      schemaVersion: 1,
      seed: 41,
      intensity: 0.65,
      activeSystem: "geometric",
      transport: { bpm: 120, positionSeconds: 0, running: true },
    });
    expect(Object.keys(p.paramsBySystem)).toHaveLength(10);
  });
  it.each([NaN, Infinity, -1, 201])("rejects invalid BPM %s", (bpm) => {
    const p = createDefaultProject(1000);
    p.transport.bpm = bpm;
    expect(() => validateProject(p)).toThrow();
  });
  it("rejects unknown keys and untrusted schema versions", () => {
    expect(() =>
      validateProject({ ...createDefaultProject(0), surprise: 1 }),
    ).toThrow();
    expect(() =>
      validateProject({ ...createDefaultProject(0), schemaVersion: 9 }),
    ).toThrow();
  });
  it("validates namespaced parameter ranges", () => {
    const p = createDefaultProject(0);
    p.paramsBySystem.mandala.segments = 99;
    expect(() => validateProject(p)).toThrow();
  });
  it("round trips validated projects", () =>
    expect(parseProject(serializeProject(createDefaultProject(1000)))).toEqual(
      createDefaultProject(1000),
    ));
  it("rejects oversized JSON", () =>
    expect(() => parseProject(" ".repeat(262145))).toThrow());
  it("changes only the named system parameter", () => {
    const p = createDefaultProject(0);
    const q = applyAction(
      p,
      { type: "param", system: "mandala", key: "segments", value: 8 },
      2000,
    );
    expect(q.paramsBySystem.mandala.segments).toBe(8);
    expect(q.paramsBySystem.geometric).toEqual(p.paramsBySystem.geometric);
    expect(p.paramsBySystem.mandala.segments).toBe(12);
  });
  it("holds phase when paused and anchors BPM edits without jumps", () => {
    const p = createDefaultProject(1000);
    expect(transportPosition(p.transport, 3000)).toBe(2);
    const q = applyAction(p, { type: "transport", bpm: 180 }, 3000);
    expect(transportPosition(q.transport, 3000)).toBe(2);
    const r = applyAction(q, { type: "transport", running: false }, 4000);
    expect(transportPosition(r.transport, 9000)).toBe(3.5);
  });
});
