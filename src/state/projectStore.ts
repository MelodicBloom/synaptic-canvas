import { create } from "zustand";
import {
  createDefaultProject,
  validateProject,
  type ProjectState,
} from "../../shared/schema";
import { applyAction, type ProjectAction } from "../../shared/actions";
import { recoverProject, PROJECT_KEY } from "./recovery";
import { transportPosition } from "../../shared/clock";
import { notify, useUI } from "../app/uiStore";
let sink: ((action: ProjectAction) => boolean) | null = null;
export const humanListeners = new Set<
  (previous: ProjectState, now: number) => void
>();
export function setCommandSink(next: typeof sink) {
  sink = next;
}
const recovery = recoverProject(localStorage);
if (recovery.warning) notify(recovery.warning);
function initial() {
  const p = recovery.project ?? createDefaultProject(Date.now());
  return {
    ...p,
    transport: {
      ...p.transport,
      running: useUI.getState().motion && p.transport.running,
      updatedAtServerMs: Date.now(),
    },
  };
}
export const useProjectStore = create<{
  project: ProjectState;
  dispatch: (a: ProjectAction) => void;
  replaceProject: (p: ProjectState) => void;
}>((set, get) => ({
  project: initial(),
  dispatch: (a) => {
    humanListeners.forEach((fn) => fn(get().project, Date.now()));
    if (sink?.(a)) return;
    set((s) => ({ project: applyAction(s.project, a, Date.now()) }));
  },
  replaceProject: (p) => set({ project: validateProject(p) }),
}));
let timer: ReturnType<typeof setTimeout>;
useProjectStore.subscribe(({ project }) => {
  if (!recovery.canPersist) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      localStorage.setItem(
        PROJECT_KEY,
        JSON.stringify({
          ...project,
          transport: {
            ...project.transport,
            positionSeconds: transportPosition(project.transport, Date.now()),
            updatedAtServerMs: Date.now(),
          },
        }),
      );
    } catch {
      notify(
        "Local draft storage is full or unavailable. Export your project to keep a backup.",
      );
    }
  }, 400);
});
export const dispatch = (action: ProjectAction) =>
  useProjectStore.getState().dispatch(action);
