import { validateProject, type ProjectState } from "../../shared/schema";
export const PROJECT_KEY = "synaptic-project-v1";
export const RECOVERY_KEY = "synaptic-project-recovery-v1";
type ProjectStorage = Pick<Storage, "getItem" | "setItem">;
export function recoverProject(storage: ProjectStorage): {
  project: ProjectState | null;
  canPersist: boolean;
  warning: string;
} {
  let raw: string | null = null;
  try {
    raw = storage.getItem(PROJECT_KEY);
    if (raw === null) return { project: null, canPersist: true, warning: "" };
    if (raw.length > 256 * 1024) throw new Error("Oversized project");
    return {
      project: validateProject(JSON.parse(raw)),
      canPersist: true,
      warning: "",
    };
  } catch {
    if (raw !== null) {
      try {
        const previous = storage.getItem(RECOVERY_KEY);
        if (previous !== null && previous !== raw)
          throw new Error("Existing recovery");
        storage.setItem(RECOVERY_KEY, raw);
        return {
          project: null,
          canPersist: true,
          warning:
            "Could not restore the local draft. Its original bytes are preserved in browser recovery storage.",
        };
      } catch {}
    }
    return {
      project: null,
      canPersist: false,
      warning:
        "Local storage is unavailable or recovery storage is occupied. Autosave is paused to preserve your work. Export a project backup.",
    };
  }
}
