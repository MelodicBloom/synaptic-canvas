import type { ProjectState } from "./schema";
import type { ProjectAction } from "./actions";
import { SYSTEMS } from "./systems";
export function recordHumanInterval(
  project: ProjectState,
  duration: number,
  visible: boolean,
  automated = false,
) {
  return !automated && visible && duration >= 10000 && duration <= 120000
    ? { project: structuredClone(project), seconds: duration / 1000 }
    : null;
}
export function phantomStep(
  project: ProjectState,
  idleMs: number,
  now: number,
): ProjectAction | null {
  if (!project.phantom || project.autoDj || idleMs < 15000) return null;
  const entries = Object.entries(SYSTEMS[project.activeSystem].controls).filter(
    ([, c]) => c.step < 1,
  );
  if (!entries.length) return null;
  const [key, c] = entries[0];
  const t = now / 1000;
  const value =
    c.min +
    (c.max - c.min) * (0.5 + 0.22 * Math.sin(t * 0.11) * Math.cos(t * 0.07));
  return {
    type: "param",
    system: project.activeSystem,
    key,
    value: Math.min(c.max, Math.max(c.min, value)),
  };
}
