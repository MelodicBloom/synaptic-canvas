import { useState, useCallback } from "react";
import { Play, Code2, Check, Layers } from "lucide-react";
import { ShaderEditor } from "./ShaderEditor";
import { EXAMPLES } from "./examples";
import { useUI, notify } from "../app/uiStore";
import { useProjectStore, dispatch } from "../state/projectStore";
import { compileCandidate } from "./compiler";
import { runtime } from "../rendering/runtime";
export default function EditorView() {
  const ui = useUI(),
    p = useProjectStore((s) => s.project),
    [busy, setBusy] = useState(false);
  const code = ui.draft ?? p.shaderCode;
  const compile = useCallback(
    (effect = false) => {
      setBusy(true);
      ui.set({ compileStatus: "Compiling…" });
      requestAnimationFrame(() => {
        const gl = runtime.renderer?.getContext();
        if (!gl || !(gl instanceof WebGL2RenderingContext)) {
          ui.set({
            compileStatus:
              "Rendering unavailable. Retry rendering before applying.",
          });
          setBusy(false);
          return;
        }
        const result = compileCandidate(gl, code, runtime.renderer!);
        if (result.ok) {
          dispatch({ type: "shader", code, enabled: effect });
          ui.set({ compileStatus: "Applied", draft: code });
          if (!effect) dispatch({ type: "system", system: "sandbox" });
          notify(
            effect
              ? "Shader applied as a studio effect"
              : "Shader applied in Sandbox",
          );
        } else
          ui.set({
            compileStatus: "Compilation failed\n" + result.diagnostics,
          });
        setBusy(false);
      });
    },
    [code, ui],
  );
  return (
    <section className="editor-panel">
      <div className="panel-heading">
        <h2>
          <Code2 size={18} />
          GLSL studio
        </h2>
        <span className="muted">
          {code === p.shaderCode ? "Compiled" : "Draft changes"}
        </span>
      </div>
      <div className="editor-toolbar">
        <select
          aria-label="Shader examples"
          defaultValue=""
          onChange={(e) => {
            const example = EXAMPLES.find((x) => x.name === e.target.value);
            if (example)
              ui.set({ draft: example.code, compileStatus: "Draft changes" });
          }}
        >
          <option value="" disabled>
            Load an example
          </option>
          {EXAMPLES.map((e) => (
            <option key={e.name}>{e.name}</option>
          ))}
        </select>
        <button
          disabled={busy}
          className="primary"
          onClick={() => compile(false)}
        >
          <Play size={14} />
          Compile &amp; apply
        </button>
        <button
          disabled={busy}
          onClick={() => compile(true)}
          title="Apply to the current system as a post effect"
        >
          <Layers size={15} />
          Effect
        </button>
        {p.pluginEnabled && (
          <button
            onClick={() => {
              dispatch({ type: "shader", code: p.shaderCode, enabled: false });
              ui.set({ compileStatus: "Effect bypassed" });
            }}
          >
            Bypass effect
          </button>
        )}
      </div>
      {ui.incomingDraft !== null && (
        <div className="incoming-draft" role="status">
          <p>
            A room shader is available. Using it replaces the editor text; your
            applied shader keeps running.
          </p>
          <button
            onClick={() =>
              ui.set({
                draft: ui.incomingDraft,
                incomingDraft: null,
                compileStatus: "Remote draft — compile locally to apply",
              })
            }
          >
            Use room draft
          </button>
          <button onClick={() => ui.set({ incomingDraft: null })}>
            Keep my draft
          </button>
        </div>
      )}
      <ShaderEditor
        code={code}
        onChange={(draft) => ui.set({ draft, compileStatus: "Draft changes" })}
        onCompile={() => compile(false)}
      />
      <div
        className={
          "diagnostics " +
          (ui.compileStatus.startsWith("Compilation failed") ? "error" : "")
        }
        role="status"
      >
        {ui.compileStatus === "Applied" ? <Check size={15} /> : null}
        <pre>
          {ui.compileStatus || "Edit a function. Ctrl / ⌘ + Enter to compile."}
        </pre>
      </div>
      <details className="editor-help">
        <summary>Shader inputs &amp; limits</summary>
        <p>
          <code>vec3 user_effect(vec3 color, vec2 uv, float time)</code> returns
          RGB. <code>uv</code> is normalized; time follows transport.{" "}
          <code>uAudio</code> contains bass/mid/treble and{" "}
          <code>uResolution</code> is drawing-buffer pixels.
        </p>
        <p>
          GLSL ES 3.00 function code, 16 KiB maximum. No new uniforms or
          directives. Use constant-bounded loops up to 128 iterations. Remote
          code arrives as a draft and requires local compilation.
        </p>
      </details>
    </section>
  );
}
