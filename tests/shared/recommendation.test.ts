import { it, expect } from "vitest";
import { recommendPreset } from "../../shared/recommendation";
import { createDefaultProject } from "../../shared/schema";
it("prioritizes explicit favorites and uses defaults before five observations", () => {
  const project = createDefaultProject(0);
  project.activeSystem = "mandala";
  expect(
    recommendPreset([{ configuration: project }], [], () => 0).source,
  ).toBe("saved favorite");
  expect(recommendPreset([], [{ project, seconds: 20 }], () => 0).source).toBe(
    "curated default",
  );
  expect(
    recommendPreset(
      [],
      Array.from({ length: 5 }, () => ({ project, seconds: 20 })),
      () => 0,
    ).source,
  ).toBe("foreground dwell");
});
