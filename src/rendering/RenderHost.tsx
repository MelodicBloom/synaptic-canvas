import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useProjectStore } from "../state/projectStore";
import { useUI, notify } from "../app/uiStore";
import { transportPosition } from "../../shared/clock";
import { SYSTEMS } from "../../shared/systems";
import {
  Geometric,
  Tunnel,
  Optical,
  Pattern,
  Fluid,
} from "../systems/VisualSystems";
import { OutputChain } from "./OutputChain";
import { runtime } from "./runtime";
import { QualityController, initialQuality } from "./quality";
function FrameBridge() {
  const { gl } = useThree(),
    quality = useRef(new QualityController()),
    samples = useRef({ frames: 0, time: 0, warm: 0 });
  useEffect(() => {
    runtime.renderer = gl;
    const lost = (e: Event) => {
      e.preventDefault();
      useUI.getState().set({ lost: true });
    };
    gl.domElement.addEventListener("webglcontextlost", lost);
    return () => {
      runtime.renderer = null;
      gl.domElement.removeEventListener("webglcontextlost", lost);
    };
  }, [gl]);
  useFrame((_, delta) => {
    const p = useProjectStore.getState().project,
      visible = !document.hidden;
    runtime.time = transportPosition(
      p.transport,
      Date.now() + runtime.serverOffset,
    );
    runtime.delta =
      p.transport.running && visible
        ? (Math.min(delta, 1 / 15) * p.transport.bpm) / 120
        : 0;
    if (!visible) return;
    const s = samples.current;
    s.frames++;
    s.time += delta;
    s.warm += delta;
    if (s.time >= 1) {
      useUI.getState().set({ fps: Math.round(s.frames / s.time) });
      s.frames = 0;
      s.time = 0;
    }
    const ui = useUI.getState();
    if (s.warm > 4) {
      const next = quality.current.sample(
        delta * 1000,
        visible,
        ui.quality,
        ui.qualityLock,
      );
      if (next !== ui.quality) ui.set({ quality: next });
    }
  }, -2);
  useFrame(() => {
    if (runtime.capture) {
      const capture = runtime.capture;
      runtime.capture = null;
      gl.domElement.toBlob(capture, "image/png");
    }
  }, 2);
  return null;
}
function Active() {
  const id = useProjectStore((s) => s.project.activeSystem);
  if (id === "geometric") return <Geometric />;
  if (id === "tunnel") return <Tunnel />;
  if (id === "prismatic" || id === "thinFilm")
    return <Optical film={id === "thinFilm"} />;
  if (id === "organic" || id === "suminagashi")
    return <Fluid sumi={id === "suminagashi"} />;
  return <Pattern id={id} />;
}
class SceneBoundary extends Component<
  { children: ReactNode; onError: (message: string) => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    this.props.onError(error.message);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export async function captureNextFrame() {
  if (!runtime.renderer) throw new Error("Renderer unavailable");
  if (runtime.capture) throw new Error("A capture is already pending");
  return new Promise<Blob>((resolve, reject) => {
    const timer = setTimeout(() => {
      runtime.capture = null;
      reject(new Error("Capture timed out"));
    }, 5000);
    runtime.capture = (blob) => {
      clearTimeout(timer);
      blob ? resolve(blob) : reject(new Error("Capture failed"));
    };
  });
}
export function RenderHost() {
  const ui = useUI(),
    p = useProjectStore((s) => s.project),
    [error, setError] = useState(""),
    [readyKey, setReadyKey] = useState(-1);
  const host = useRef<HTMLDivElement>(null);
  const reset = p.resetVersion;
  const point = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width,
      y = 1 - (e.clientY - r.top) / r.height;
    runtime.pointer.dx = x - runtime.pointer.x;
    runtime.pointer.dy = y - runtime.pointer.y;
    runtime.pointer.x = x;
    runtime.pointer.y = y;
  };
  const release = () => {
    runtime.pointer.down = false;
    runtime.pointer.dx = runtime.pointer.dy = 0;
  };
  return (
    <div
      ref={host}
      className="render-host"
      tabIndex={0}
      aria-label="Live visual canvas"
      onPointerDown={(e) => {
        if (e.target instanceof HTMLButtonElement) return;
        point(e);
        runtime.pointer.down = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={point}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <div className="canvas-heading">
        <span>{SYSTEMS[p.activeSystem].name}</span>
        <i>/</i>
        <span>{ui.name}</span>
      </div>
      <button
        className="tablet-controls"
        aria-expanded={ui.inspectorOpen}
        aria-controls="parameter-inspector"
        onClick={() => ui.set({ inspectorOpen: !ui.inspectorOpen })}
      >
        {ui.inspectorOpen ? "Close parameters" : "Parameters"}
      </button>
      {error || ui.lost ? (
        <div className="render-error">
          <h2>Rendering paused</h2>
          <p>
            {error ||
              "The graphics context was lost. Your project and presets are preserved."}
          </p>
          <button
            onClick={() => {
              setError("");
              ui.set({ lost: false, renderKey: ui.renderKey + 1 });
            }}
          >
            Retry rendering
          </button>
        </div>
      ) : (
        <SceneBoundary
          key={ui.renderKey}
          onError={(message) => {
            setError(message);
            notify(message);
          }}
        >
          <Canvas
            key={ui.renderKey}
            onCreated={({ gl }) => {
              const context = gl.getContext(),
                extension = context.getExtension("WEBGL_debug_renderer_info");
              const name = extension
                ? String(
                    context.getParameter(extension.UNMASKED_RENDERER_WEBGL),
                  )
                : "";
              const state = useUI.getState();
              state.set({
                quality: initialQuality(name, state.quality, state.qualityLock),
              });
              setReadyKey(ui.renderKey);
            }}
            camera={{ position: [0, 0, 5], fov: 45 }}
            dpr={ui.quality === "high" ? 1.5 : ui.quality === "low" ? 0.75 : 1}
            gl={{
              antialias: false,
              preserveDrawingBuffer: false,
              powerPreference: "high-performance",
            }}
          >
            <color attach="background" args={["#070a11"]} />
            {readyKey === ui.renderKey && (
              <>
                <FrameBridge />
                <Active key={p.activeSystem + ":" + reset} />
                <OutputChain />
              </>
            )}
          </Canvas>
        </SceneBoundary>
      )}
      <div className="canvas-caption">{SYSTEMS[p.activeSystem].subtitle}</div>
    </div>
  );
}
