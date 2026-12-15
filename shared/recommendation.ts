import type { ProjectState } from "./schema";
import { defaultPresets } from "./defaultPresets";
export function recommendPreset(
  favorites: { configuration: ProjectState }[],
  observations: { project: ProjectState; seconds: number }[],
  random = Math.random,
) {
  if (favorites.length)
    return {
      project:
        favorites[
          Math.min(
            favorites.length - 1,
            Math.floor(random() * favorites.length),
          )
        ].configuration,
      source: "saved favorite",
      sampleCount: favorites.length,
    };
  if (observations.length >= 5) {
    const total = observations.reduce((sum, o) => sum + o.seconds, 0);
    let cursor = random() * total;
    const selected =
      observations.find((o) => (cursor -= o.seconds) < 0) ??
      observations[observations.length - 1];
    return {
      project: selected.project,
      source: "foreground dwell",
      sampleCount: observations.length,
    };
  }
  const defaults = defaultPresets().filter(
    (p) => p.configuration.activeSystem !== "sandbox",
  );
  return {
    project:
      defaults[
        Math.min(defaults.length - 1, Math.floor(random() * defaults.length))
      ].configuration,
    source: "curated default",
    sampleCount: 0,
  };
}
