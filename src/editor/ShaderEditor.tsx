import { useEffect, useRef } from "react";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { cpp } from "@codemirror/lang-cpp";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";
export function ShaderEditor({
  code,
  onChange,
  onCompile,
}: {
  code: string;
  onChange: (code: string) => void;
  onCompile: () => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    view = useRef<EditorView | null>(null),
    change = useRef(onChange),
    compile = useRef(onCompile);
  change.current = onChange;
  compile.current = onCompile;
  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: code,
        extensions: [
          basicSetup,
          cpp(),
          syntaxHighlighting(
            HighlightStyle.define([
              { tag: tags.keyword, color: "#c7a4ff" },
              { tag: tags.typeName, color: "#80ffe5" },
              { tag: tags.variableName, color: "#dce4f1" },
              { tag: tags.number, color: "#ffcfa0" },
              { tag: tags.comment, color: "#899ab2" },
              { tag: tags.string, color: "#a9e7c6" },
            ]),
          ),
          keymap.of([
            {
              key: "Mod-Enter",
              run: () => {
                compile.current();
                return true;
              },
            },
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) change.current(update.state.doc.toString());
          }),
          EditorView.theme(
            {
              "&": {
                height: "100%",
                backgroundColor: "#0d111a",
                color: "#dce4f1",
              },
              ".cm-content": {
                fontFamily: '"JetBrains Mono",monospace',
                fontSize: "13px",
                padding: "20px 0",
              },
              ".cm-gutters": {
                backgroundColor: "#0d111a",
                color: "#718197",
                border: "none",
              },
              ".cm-activeLine": { backgroundColor: "#151b26" },
              ".cm-cursor": { borderLeftColor: "#b4a0ff" },
              "&.cm-focused": { outline: "none" },
              ".cm-scroller": { overflow: "auto" },
            },
            { dark: true },
          ),
        ],
      }),
    });
    view.current = editor;
    return () => {
      view.current = null;
      editor.destroy();
    };
  }, []);
  useEffect(() => {
    const editor = view.current;
    if (editor && code !== editor.state.doc.toString())
      editor.dispatch({
        changes: { from: 0, to: editor.state.doc.length, insert: code },
      });
  }, [code]);
  return (
    <div className="code-editor" ref={host} aria-label="GLSL source editor" />
  );
}
