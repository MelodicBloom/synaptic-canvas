import { useState } from "react";
import { Dialog } from "../components/Dialog";
import { repository } from "./repository";
import { useProjectStore } from "../state/projectStore";
import { notify, useUI } from "../app/uiStore";
export function SavePresetDialog() {
  const [name, setName] = useState(
      useUI.getState().name === "Untitled look" ? "" : useUI.getState().name,
    ),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  const close = () => useUI.getState().set({ saveOpen: false });
  return (
    <Dialog title="Save preset" onClose={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          setError("");
          try {
            await repository.save({
              name,
              configuration: useProjectStore.getState().project,
              favorite: false,
            });
            useUI.getState().set({ name });
            notify(
              useUI.getState().api === "server"
                ? "Saved to library"
                : "Saved on this device",
            );
            close();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setSaving(false);
          }
        }}
      >
        <label className="field-label" htmlFor="preset-name">
          Preset name
        </label>
        <input
          autoFocus
          id="preset-name"
          required
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name this look"
        />
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={saving || !name.trim()}>
            {saving ? "Saving…" : "Save preset"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
