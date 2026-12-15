import { it, expect } from "vitest";
import { initialQuality } from "../../src/rendering/quality";
it("starts software renderers at low quality without overriding manual choice", () => {
  expect(initialQuality("ANGLE SwiftShader", "medium", false)).toBe("low");
  expect(initialQuality("llvmpipe", "high", true)).toBe("high");
  expect(initialQuality("AMD Radeon", "medium", false)).toBe("medium");
});
