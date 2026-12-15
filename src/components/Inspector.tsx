import { RotateCcw, Save, SlidersHorizontal } from "lucide-react";
import { SYSTEMS } from "../../shared/systems";
import { useProjectStore, dispatch } from "../state/projectStore";
import { useUI } from "../app/uiStore";
import { ParameterControl } from "./ParameterControl";
import { useRoom } from "../collaboration/roomClient";
export function Inspector() {
  const p = useProjectStore((s) => s.project),
    ui = useUI(),
    definition = SYSTEMS[p.activeSystem],
    role = useRoom((s) => s.role);
  return (
    <aside
      id="parameter-inspector"
      className="inspector"
      aria-label="Parameters"
    >
      <div className="panel-heading">
        <h2>Parameters</h2>
        <SlidersHorizontal size={18} />
      </div>
      <fieldset disabled={role === "viewer"} className="controls-group">
        {Object.entries(definition.controls).map(([key, control]) => (
          <ParameterControl
            key={p.activeSystem + key}
            control={control}
            value={p.paramsBySystem[p.activeSystem][key]}
            onChange={(value) =>
              dispatch({ type: "param", system: p.activeSystem, key, value })
            }
          />
        ))}
      </fieldset>
      <section className="palette-group">
        <h3>Palette</h3>
        <div className="swatches">
          {(["primary", "secondary", "accent"] as const).map((key) => (
            <label key={key}>
              <input
                type="color"
                aria-label={key + " color"}
                value={p.palette[key]}
                disabled={role === "viewer"}
                onChange={(e) =>
                  dispatch({ type: "palette", key, value: e.target.value })
                }
              />
              <span>{key}</span>
            </label>
          ))}
        </div>
      </section>
      <div className="inspector-actions">
        <button onClick={() => ui.set({ saveOpen: true })}>
          <Save size={17} />
          Save preset
        </button>
        <button
          disabled={role === "viewer"}
          onClick={() => dispatch({ type: "reset" })}
        >
          <RotateCcw size={17} />
          Reset system
        </button>
      </div>
      <section className="system-description">
        <h3>{definition.name}</h3>
        <p>{definition.description}</p>
      </section>
      <section className="automation-controls">
        <h3>Autoplay</h3>
        <label className="check-row">
          <span>
            Phantom <small>Drift after 15 seconds idle</small>
          </span>
          <input
            aria-label="Phantom"
            type="checkbox"
            checked={p.phantom}
            disabled={role === "viewer"}
            onChange={(e) =>
              dispatch({
                type: "automation",
                key: "phantom",
                enabled: e.target.checked,
              })
            }
          />
        </label>
        <label className="check-row">
          <span>
            Auto-DJ <small>Favorites first, every 30 seconds</small>
          </span>
          <input
            aria-label="Auto-DJ"
            type="checkbox"
            checked={p.autoDj}
            disabled={role === "viewer"}
            onChange={(e) =>
              dispatch({
                type: "automation",
                key: "autoDj",
                enabled: e.target.checked,
              })
            }
          />
        </label>
        <p className="help">
          Preference suggestions use favorites and foreground dwell. They are
          heuristics, not a generative model.
        </p>
      </section>
    </aside>
  );
}
