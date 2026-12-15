import { it, expect } from "vitest";
import {
  makeTesseract,
  projectTesseract,
} from "../../src/systems/geometric/tesseract";
import { consumeSteps } from "../../src/rendering/SimulationStepper";
it("constructs a real tesseract with degree four at every vertex", () => {
  const { vertices, edges } = makeTesseract();
  expect(vertices.length).toBe(64);
  expect(edges.length).toBe(64);
  const degrees = new Array(16).fill(0);
  for (let i = 0; i < edges.length; i += 2) {
    const a = edges[i],
      b = edges[i + 1];
    degrees[a]++;
    degrees[b]++;
    expect(
      Array.from(
        { length: 4 },
        (_, k) => vertices[a * 4 + k] !== vertices[b * 4 + k],
      ).filter(Boolean),
    ).toHaveLength(1);
  }
  expect(degrees).toEqual(new Array(16).fill(4));
});
it("projects supported rotations to finite coordinates", () => {
  const { vertices } = makeTesseract();
  for (let t = 0; t < 10; t += 0.1)
    expect(
      Array.from(projectTesseract(vertices, [t, t * 0.7], 4)).every(
        Number.isFinite,
      ),
    ).toBe(true);
});
it("caps simulation catch-up and never produces negative remainder", () => {
  expect(consumeSteps(0, 100).steps).toBe(4);
  expect(consumeSteps(0, 1 / 60).steps).toBe(1);
  expect(consumeSteps(0, 0).steps).toBe(0);
  expect(consumeSteps(0, 100).remainderSeconds).toBeLessThan(1 / 60);
});
