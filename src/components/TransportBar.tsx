import { Play, Pause, AudioLines, Box, Camera, Download } from "lucide-react";
import { useProjectStore, dispatch } from "../state/projectStore";
import { useUI, notify } from "../app/uiStore";
import { runtime } from "../rendering/runtime";
import { captureNextFrame } from "../rendering/RenderHost";
import { download, exportJson } from "../presets/repository";
import { useRoom } from "../collaboration/roomClient";
export function TransportBar() {
  const p = useProjectStore((s) => s.project),
    ui = useUI(),
    role = useRoom((s) => s.role);
  return (
    <div className="transport">
      <button
        className="play-button primary"
        disabled={role === "viewer"}
        aria-label={p.transport.running ? "Pause" : "Play"}
        onClick={() =>
          dispatch({ type: "transport", running: !p.transport.running })
        }
      >
        {p.transport.running ? <Pause size={21} /> : <Play size={21} />}
      </button>
      <label className="bpm-label">
        BPM
        <input
          aria-label="BPM"
          type="number"
          min={40}
          max={200}
          value={p.transport.bpm}
          disabled={role === "viewer"}
          onChange={(e) => {
            const v = e.currentTarget.valueAsNumber;
            if (Number.isFinite(v) && v >= 40 && v <= 200)
              dispatch({ type: "transport", bpm: v });
          }}
        />
      </label>
      <label className="intensity-label">
        Intensity
        <input
          aria-label="Intensity"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={p.intensity}
          disabled={role === "viewer"}
          onChange={(e) =>
            dispatch({ type: "intensity", value: +e.target.value })
          }
        />
        <output>{Math.round(p.intensity * 100)}%</output>
      </label>
      <button
        className="drop-button"
        onPointerDown={(e) => {
          runtime.drop = 1;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={() => {
          runtime.drop = 0;
        }}
        onPointerCancel={() => {
          runtime.drop = 0;
        }}
        onLostPointerCapture={() => {
          runtime.drop = 0;
        }}
        onKeyDown={(e) => {
          if (e.code === "Space" || e.code === "Enter") runtime.drop = 1;
        }}
        onKeyUp={() => {
          runtime.drop = 0;
        }}
        onBlur={() => {
          runtime.drop = 0;
        }}
      >
        <Box size={18} />
        Drop
      </button>
      <button onClick={() => ui.set({ audioOpen: true })}>
        <AudioLines size={18} />
        Audio
      </button>
      <div className="transport-spacer" />
      <button
        className="icon-button"
        aria-label="Capture PNG"
        title="Capture PNG"
        onClick={() =>
          void captureNextFrame()
            .then((blob) => download(blob, "synaptic-canvas.png"))
            .catch((e) => notify(e.message))
        }
      >
        <Camera size={18} />
      </button>
      <button
        className="icon-button"
        aria-label="Export project"
        title="Export project"
        onClick={() =>
          exportJson(
            useProjectStore.getState().project,
            "synaptic-project.json",
          )
        }
      >
        <Download size={18} />
      </button>
    </div>
  );
}
