import { useEffect } from "react";
import { SYSTEM_IDS, SYSTEMS } from "../../shared/systems";
import { dispatch } from "../state/projectStore";
import { useUI } from "./uiStore";
import { runtime } from "../rendering/runtime";
export function isEditing(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    !!target.closest(
      'input,textarea,select,[contenteditable="true"],.cm-editor,dialog',
    )
  );
}
export function useShortcuts() {
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        useUI.getState().set({ output: false });
        if (document.fullscreenElement) void document.exitFullscreen();
        return;
      }
      if (
        isEditing(event.target) ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      )
        return;
      const id = SYSTEM_IDS.find((id) => SYSTEMS[id].key === event.key);
      if (id) {
        dispatch({ type: "system", system: id });
        useUI.getState().set({
          view: id === "sandbox" ? "editor" : "studio",
          name: "Untitled look",
        });
      }
      if (
        event.code === "Space" &&
        event.target instanceof HTMLElement &&
        event.target.closest(".render-host")
      ) {
        event.preventDefault();
        runtime.drop = 1;
      }
    };
    const release = () => {
      runtime.drop = 0;
      runtime.pointer.down = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", release);
    };
  }, []);
}
