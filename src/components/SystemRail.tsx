import {
  Box,
  Waves,
  Flower,
  ScanLine,
  Orbit,
  Diamond,
  Shell,
  Droplets,
  Layers,
  Code2,
} from "lucide-react";
import { SYSTEM_IDS, SYSTEMS } from "../../shared/systems";
import { useProjectStore, dispatch } from "../state/projectStore";
import { useUI } from "../app/uiStore";
const icons = [
  Box,
  Waves,
  Flower,
  ScanLine,
  Orbit,
  Diamond,
  Shell,
  Droplets,
  Layers,
  Code2,
];
export function SystemRail() {
  const active = useProjectStore((s) => s.project.activeSystem);
  return (
    <aside className="system-rail" aria-label="Visual systems">
      {SYSTEM_IDS.map((id, i) => {
        const Icon = icons[i];
        return (
          <button
            className="system-button"
            aria-pressed={id === active}
            key={id}
            onClick={() => {
              dispatch({ type: "system", system: id });
              useUI.getState().set({
                view: id === "sandbox" ? "editor" : "studio",
                mobileTab: "Controls",
                name: "Untitled look",
              });
            }}
          >
            <kbd>{SYSTEMS[id].key}</kbd>
            <Icon className="system-icon" size={27} strokeWidth={1.25} />
            <span>{SYSTEMS[id].name}</span>
          </button>
        );
      })}
      <div className="rail-foot">
        A visual instrument.
        <br />
        Made to be played.
      </div>
    </aside>
  );
}
