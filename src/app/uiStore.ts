import { create } from "zustand";
import { readDraft, writeDraft } from "../editor/draft";
export type View = "studio" | "editor" | "library";
export type Quality = "high" | "medium" | "low";
type UIData = {
  view: View;
  output: boolean;
  mobileTab: string;
  notice: string;
  name: string;
  quality: Quality;
  qualityLock: boolean;
  fps: number;
  lost: boolean;
  renderKey: number;
  saveOpen: boolean;
  inspectorOpen: boolean;
  audioOpen: boolean;
  roomOpen: boolean;
  api: "local" | "server";
  motion: boolean;
  draft: string | null;
  incomingDraft: string | null;
  compileStatus: string;
};
function motionPreference() {
  try {
    const stored = localStorage.getItem("synaptic-motion-v1");
    if (stored === "true" || stored === "false") return stored === "true";
  } catch {}
  return !matchMedia("(prefers-reduced-motion: reduce)").matches;
}
export const useUI = create<UIData & { set: (patch: Partial<UIData>) => void }>(
  (set) => ({
    view: "studio",
    output: false,
    mobileTab: "Systems",
    notice: "",
    name: "Untitled look",
    quality: "medium",
    qualityLock: false,
    fps: 0,
    lost: false,
    renderKey: 0,
    saveOpen: false,
    inspectorOpen: false,
    audioOpen: false,
    roomOpen: false,
    api: "local",
    motion: motionPreference(),
    draft: readDraft(localStorage),
    incomingDraft: null,
    compileStatus: "",
    set: (patch) => set(patch),
  }),
);
export const notify = (notice: string) => useUI.getState().set({ notice });

let draftTimer: ReturnType<typeof setTimeout>;
function persistDraft() {
  const draft = useUI.getState().draft;
  if (draft === null) return;
  try {
    writeDraft(localStorage, draft);
  } catch (error) {
    notify(
      error instanceof Error
        ? error.message
        : "Could not save shader draft. Copy it before reloading.",
    );
  }
}
useUI.subscribe((state, previous) => {
  if (state.motion !== previous.motion) {
    try {
      localStorage.setItem("synaptic-motion-v1", String(state.motion));
    } catch {}
  }
  if (state.draft === previous.draft) return;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(persistDraft, 200);
});
window.addEventListener("pagehide", persistDraft);
