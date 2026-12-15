import { useEffect, useState } from "react";
import { Mic, Square, Upload, Pause, Play } from "lucide-react";
import { Dialog } from "../components/Dialog";
import { audioEngine } from "./AudioEngine";
import { runtime } from "../rendering/runtime";
import { useUI } from "../app/uiStore";
export function AudioPanel() {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [, refresh] = useState(0);
  useEffect(() => {
    const t = setInterval(() => refresh((x) => x + 1), 100);
    return () => clearInterval(t);
  }, []);
  const run = async (fn: () => Promise<void>) => {
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      title="Audio input"
      onClose={() => useUI.getState().set({ audioOpen: false })}
    >
      <p className="muted">
        Let sound shape the visual. Microphone input is never played through
        your speakers or uploaded.
      </p>
      <div className="button-row">
        <button
          className="primary"
          disabled={busy}
          onClick={() => void run(() => audioEngine.startMicrophone())}
        >
          <Mic size={17} />
          Microphone
        </button>
        <label className="button">
          <Upload size={17} />
          Local audio file
          <input
            type="file"
            accept="audio/*"
            hidden
            aria-label="Local audio file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void run(() => audioEngine.startFile(file));
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <p role="status">{audioEngine.status}</p>
      {(["bass", "mid", "treble"] as const).map((band) => (
        <label className="audio-meter" key={band}>
          <span>{band}</span>
          <meter
            aria-label={band + " level"}
            min={0}
            max={1}
            value={runtime.audio[band]}
          />
        </label>
      ))}
      <label className="field-label">
        Sensitivity
        <input
          aria-label="Audio sensitivity"
          type="range"
          min={0}
          max={2}
          step={0.01}
          defaultValue={audioEngine.sensitivity}
          onChange={(e) => {
            audioEngine.sensitivity = +e.target.value;
          }}
        />
      </label>
      <div className="button-row">
        {audioEngine.element && (
          <button
            onClick={() =>
              void run(async () => {
                const a = audioEngine.element!;
                if (a.paused) {
                  await a.play();
                  audioEngine.status = "Playing local file";
                } else {
                  a.pause();
                  audioEngine.status = "File paused";
                }
              })
            }
          >
            {audioEngine.element.paused ? (
              <Play size={16} />
            ) : (
              <Pause size={16} />
            )}
            Pause / resume file
          </button>
        )}
        <button onClick={() => void run(() => audioEngine.stop())}>
          <Square size={16} />
          Stop audio
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  );
}
