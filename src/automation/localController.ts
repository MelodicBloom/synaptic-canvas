import { useProjectStore, humanListeners } from "../state/projectStore";
import { useRoom } from "../collaboration/roomClient";
import { applyAction } from "../../shared/actions";
import { phantomStep, recordHumanInterval } from "../../shared/automation";
import type { ProjectState } from "../../shared/schema";
import { repository, loadedProject } from "../presets/repository";
import { recommendPreset } from "../../shared/recommendation";
import { notify } from "../app/uiStore";
export function startLocalAutomation() {
  let lastHuman = Date.now(),
    lastAuto = 0,
    intervalVisible = !document.hidden,
    busy = false,
    automatedSinceHuman = false;
  const observations: { project: ProjectState; seconds: number }[] = [];
  const onVisibility = () => {
    if (document.hidden) intervalVisible = false;
  };
  const onHuman = (p: ProjectState, now: number) => {
    if (useRoom.getState().status !== "Local session") return;
    const observed = recordHumanInterval(
      p,
      now - lastHuman,
      intervalVisible && !document.hidden,
      automatedSinceHuman,
    );
    if (observed) {
      observations.push(observed);
      if (observations.length > 1000) observations.shift();
    }
    lastHuman = now;
    automatedSinceHuman = false;
    intervalVisible = !document.hidden;
  };
  humanListeners.add(onHuman);
  document.addEventListener("visibilitychange", onVisibility);
  const timer = setInterval(() => {
    if (document.hidden || useRoom.getState().status !== "Local session")
      return;
    const now = Date.now(),
      p = useProjectStore.getState().project;
    if (
      p.autoDj &&
      now - lastHuman >= 30000 &&
      now - lastAuto >= 30000 &&
      !busy
    ) {
      busy = true;
      lastAuto = now;
      void repository
        .list({ favorite: true })
        .then((favorites) => {
          if (
            useRoom.getState().status !== "Local session" ||
            Date.now() - lastHuman < 30000 ||
            !useProjectStore.getState().project.autoDj
          )
            return;
          const recommendation = recommendPreset(favorites, observations);
          const candidate = recommendation.project;
          if (candidate) {
            automatedSinceHuman = true;
            const current = useProjectStore.getState().project;
            useProjectStore
              .getState()
              .replaceProject(
                applyAction(
                  current,
                  { type: "load", project: loadedProject(candidate, current) },
                  Date.now(),
                ),
              );
            notify(
              `Auto-DJ · ${recommendation.source}${recommendation.sampleCount ? " · " + recommendation.sampleCount + " samples" : ""}`,
            );
          }
        })
        .catch((e) => notify(e.message))
        .finally(() => {
          busy = false;
        });
    } else {
      const a = phantomStep(p, now - lastHuman, now);
      if (a) {
        automatedSinceHuman = true;
        useProjectStore.getState().replaceProject(applyAction(p, a, now));
      }
    }
  }, 100);
  return () => {
    clearInterval(timer);
    humanListeners.delete(onHuman);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
