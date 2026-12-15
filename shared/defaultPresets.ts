import { EXAMPLES } from "./shaderExamples";
import { createDefaultProject, type PresetInput } from "./schema";
import { SYSTEM_IDS } from "./systems";
export function defaultPresets(): PresetInput[] {
  const visuals = SYSTEM_IDS.filter((id) => id !== "sandbox").map((id, i) => {
    const p = createDefaultProject(0);
    p.activeSystem = id;
    p.seed = 41 + i;
    return {
      name: [
        "Higher order",
        "Chromatic currents",
        "Radial bloom",
        "Signal fragments",
        "Event horizon",
        "Cut glass",
        "Pearl surface",
        "Floating ink",
        "Alternate view",
      ][i],
      configuration: p,
      favorite: i === 0,
    };
  });
  return [
    ...visuals,
    ...EXAMPLES.map((example) => {
      const configuration = createDefaultProject(0);
      configuration.activeSystem = "sandbox";
      configuration.shaderCode = example.code;
      return { name: example.name, configuration, favorite: false };
    }),
  ];
}
