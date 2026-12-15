import { lazy, Suspense, useEffect, useRef } from "react";
import {
  Monitor,
  ArrowLeft,
  Download,
  Upload,
  X,
  ChevronDown,
} from "lucide-react";
import { useUI, notify } from "./app/uiStore";
import { SystemRail } from "./components/SystemRail";
import { Inspector } from "./components/Inspector";
import { TransportBar } from "./components/TransportBar";
import { ConnectionControl } from "./components/ConnectionControl";
import { RenderHost } from "./rendering/RenderHost";
import { SavePresetDialog } from "./presets/SavePresetDialog";
import { LibraryView } from "./presets/LibraryView";
import { AudioPanel } from "./audio/AudioPanel";
import { useShortcuts } from "./app/shortcuts";
import { repository, loadedProject } from "./presets/repository";
import { dispatch, useProjectStore } from "./state/projectStore";
import { parseProject } from "../shared/schema";
import { roomClient, useRoom } from "./collaboration/roomClient";
import { startLocalAutomation } from "./automation/localController";
import { audioEngine } from "./audio/AudioEngine";
const Editor = lazy(() => import("./editor/EditorView"));
export default function App() {
  const ui = useUI(),
    room = useRoom(),
    root = useRef<HTMLDivElement>(null);
  useShortcuts();
  useEffect(() => {
    void repository.initialize();
    const params = new URLSearchParams(location.hash.slice(1)),
      id = params.get("room"),
      token = params.get("token");
    if (id && token)
      void roomClient.connect(id, token).catch((e) => notify(e.message));
    const stop = startLocalAutomation();
    const onVisibility = () =>
      roomClient.socket?.emit("room:visibility", !document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      roomClient.disconnect(false);
      void audioEngine.stop();
    };
  }, []);
  const output = async () => {
    ui.set({ output: true, view: "studio" });
    try {
      await root.current?.requestFullscreen();
    } catch {
      /* in-page output remains usable */
    }
  };
  return (
    <div
      ref={root}
      className={
        "app " +
        (ui.output ? "output-mode" : "") +
        (ui.inspectorOpen ? " inspector-open" : "") +
        " mobile-" +
        ui.mobileTab.toLowerCase()
      }
    >
      <header className="app-header">
        <a
          className="wordmark"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            ui.set({ view: "studio" });
          }}
        >
          Synaptic<span>Canvas</span>
        </a>
        <nav aria-label="Workspace">
          {(["studio", "editor", "library"] as const).map((view, i) => (
            <button
              key={view}
              aria-pressed={ui.view === view}
              onClick={() =>
                ui.set({
                  view,
                  mobileTab: view === "library" ? "Presets" : "Controls",
                })
              }
            >
              {["Studio", "Shader Editor", "Preset Library"][i]}
            </button>
          ))}
        </nav>
        <div className="header-spacer" />
        <ConnectionControl />
        <button className="output-button" onClick={() => void output()}>
          <Monitor size={18} />
          Output
        </button>
      </header>
      <div className={"workspace view-" + ui.view}>
        <SystemRail />
        {ui.view === "library" ? (
          <LibraryView />
        ) : (
          <>
            <main className="creative-workspace">
              <RenderHost />
              {ui.view === "editor" && (
                <Suspense
                  fallback={
                    <div className="editor-loading">Loading editor…</div>
                  }
                >
                  <Editor />
                </Suspense>
              )}
            </main>
            <Inspector />
          </>
        )}
        <nav className="mobile-tabs" aria-label="Studio panels">
          {["Systems", "Controls", "Presets"].map((tab) => (
            <button
              key={tab}
              aria-pressed={ui.mobileTab === tab}
              onClick={() =>
                ui.set({
                  mobileTab: tab,
                  view: tab === "Presets" ? "library" : "studio",
                })
              }
            >
              {tab}
            </button>
          ))}
        </nav>
      </div>

      <TransportBar />
      <footer className="status-bar">
        <span>
          <span
            className={
              "connection-dot " +
              (room.status === "Connected" ? "connected" : "")
            }
          />
          {room.status}
          {room.role ? " · " + room.role : ""}
        </span>
        <div className="footer-spacer" />
        <label className="motion-setting">
          <input
            aria-label="Ambient motion"
            type="checkbox"
            checked={ui.motion}
            onChange={(e) => {
              ui.set({ motion: e.target.checked });
              if (!e.target.checked)
                dispatch({ type: "transport", running: false });
            }}
          />
          Ambient motion
        </label>
        <label className="import-project" title="Import project">
          <Upload size={13} />
          Project
          <input
            className="visually-hidden"
            type="file"
            accept=".json"
            aria-label="Import project"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f && f.size > 256 * 1024) notify("Project exceeds 256 KiB");
              else if (f)
                void f
                  .text()
                  .then((text) => {
                    const p = parseProject(text),
                      current = useProjectStore.getState().project;
                    dispatch({
                      type: "load",
                      project: loadedProject(p, current),
                    });
                    ui.set({
                      draft: p.shaderCode,
                      compileStatus: "Imported source — compile to apply",
                      name: "Imported project",
                    });
                    notify("Project imported");
                  })
                  .catch((error) => notify(error.message));
              e.target.value = "";
            }}
          />
        </label>
        <span className="fps">{ui.fps > 0 ? ui.fps + " FPS" : "— FPS"}</span>
        <label>
          Quality{" "}
          <select
            aria-label="Quality"
            value={ui.qualityLock ? ui.quality : "auto"}
            onChange={(e) => {
              if (e.target.value === "auto") ui.set({ qualityLock: false });
              else
                ui.set({
                  quality: e.target.value as "high" | "medium" | "low",
                  qualityLock: true,
                });
            }}
          >
            <option value="auto">Auto · {ui.quality}</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>
      </footer>
      {ui.output && (
        <button
          className="exit-output"
          onClick={() => {
            ui.set({ output: false });
            if (document.fullscreenElement) void document.exitFullscreen();
          }}
        >
          <ArrowLeft size={17} />
          Exit output <kbd>Esc</kbd>
        </button>
      )}
      {ui.notice && !ui.output && (
        <div className="notice" role="status">
          <span>{ui.notice}</span>
          <button
            aria-label="Dismiss notification"
            onClick={() => ui.set({ notice: "" })}
          >
            <X size={15} />
          </button>
        </div>
      )}
      {ui.saveOpen && <SavePresetDialog />}
      {ui.audioOpen && <AudioPanel />}
    </div>
  );
}
