import { useEffect, useState } from "react";
import {
  Search,
  Star,
  Play,
  Trash2,
  Pencil,
  Upload,
  Download,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import type { Preset } from "../../shared/schema";
import { SYSTEM_IDS, SYSTEMS } from "../../shared/systems";
import { repository, exportJson, loadedProject } from "./repository";
import { dispatch, useProjectStore } from "../state/projectStore";
import { useUI, notify } from "../app/uiStore";
import { Dialog } from "../components/Dialog";
export function LibraryView() {
  const [presets, setPresets] = useState<Preset[]>([]),
    [query, setQuery] = useState(""),
    [system, setSystem] = useState(""),
    [favorite, setFavorite] = useState(false),
    [offset, setOffset] = useState(0),
    [revision, setRevision] = useState(0),
    [error, setError] = useState(""),
    [edit, setEdit] = useState<Preset | null>(null),
    [name, setName] = useState(""),
    [deleting, setDeleting] = useState<Preset | null>(null);
  useEffect(() => {
    let current = true;
    setError("");
    repository
      .list({ query, system, favorite, offset })
      .then((p) => {
        if (current) setPresets(p);
      })
      .catch((e) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [query, system, favorite, offset, revision]);
  const refresh = () => setRevision((n) => n + 1);
  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <section className="library-view">
      <header className="view-heading">
        <div>
          <h1>Preset Library</h1>
          <p>A collection of places to return to.</p>
        </div>
        <div className="button-row">
          <label className="button">
            <Upload size={16} />
            Import
            <input
              type="file"
              accept=".json,application/json"
              className="visually-hidden"
              aria-label="Import presets"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f && f.size > 256 * 1024)
                  setError("Import exceeds 256 KiB");
                else if (f)
                  void act(async () => {
                    await repository.import(await f.text());
                    notify("Presets imported");
                  });
                e.target.value = "";
              }}
            />
          </label>
          <button
            onClick={() =>
              void act(async () =>
                exportJson(await repository.export(), "synaptic-presets.json"),
              )
            }
          >
            <Download size={16} />
            Export
          </button>
        </div>
      </header>
      <div className="library-filters">
        <label className="search">
          <Search size={17} />
          <input
            aria-label="Search presets"
            placeholder="Find a look…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOffset(0);
            }}
          />
        </label>
        <select
          aria-label="Filter system"
          value={system}
          onChange={(e) => {
            setSystem(e.target.value);
            setOffset(0);
          }}
        >
          <option value="">All systems</option>
          {SYSTEM_IDS.map((id) => (
            <option key={id} value={id}>
              {SYSTEMS[id].name}
            </option>
          ))}
        </select>
        <button
          aria-pressed={favorite}
          onClick={() => {
            setFavorite(!favorite);
            setOffset(0);
          }}
        >
          <Star size={16} fill={favorite ? "currentColor" : "none"} />
          Favorites
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="preset-list">
        {presets.length === 0 ? (
          <p className="empty-state">
            No presets here yet. Save a look in Studio or change your filters.
          </p>
        ) : (
          presets.map((p) => (
            <article className="preset-row" key={p.id}>
              <div
                className="preset-swatch"
                style={{
                  background: `linear-gradient(135deg,${p.configuration.palette.primary},${p.configuration.palette.secondary})`,
                }}
              />
              <div className="preset-title">
                <strong>{p.name}</strong>
                <span>{SYSTEMS[p.configuration.activeSystem].name}</span>
              </div>
              <button
                className="icon-button"
                aria-label={"Favorite " + p.name}
                aria-pressed={p.favorite}
                onClick={() =>
                  void act(() =>
                    repository.update(p.id, { favorite: !p.favorite }),
                  )
                }
              >
                <Star size={17} fill={p.favorite ? "currentColor" : "none"} />
              </button>
              <button
                aria-label={"Load " + p.name}
                onClick={() => {
                  const current = useProjectStore.getState().project;
                  dispatch({
                    type: "load",
                    project: loadedProject(p.configuration, current),
                  });
                  useUI.getState().set({
                    view: "studio",
                    name: p.name,
                    mobileTab: "Controls",
                    ...(p.configuration.shaderCode !== current.shaderCode
                      ? {
                          draft: p.configuration.shaderCode,
                          compileStatus: "Loaded source — compile to apply",
                        }
                      : {}),
                  });
                  notify("Preset loaded");
                }}
              >
                <Play size={15} />
                Load
              </button>
              <button
                className="icon-button"
                aria-label={"Rename " + p.name}
                onClick={() => {
                  setEdit(p);
                  setName(p.name);
                }}
              >
                <Pencil size={16} />
              </button>
              <button
                className="icon-button"
                aria-label={"Delete " + p.name}
                onClick={() => setDeleting(p)}
              >
                <Trash2 size={16} />
              </button>
            </article>
          ))
        )}
      </div>
      <div className="pagination">
        <button
          disabled={offset === 0}
          onClick={() => setOffset(Math.max(0, offset - 50))}
        >
          <ArrowLeft size={16} />
          Previous
        </button>
        <span>
          {offset + 1}–{offset + presets.length}
        </span>
        <button
          disabled={presets.length < 50}
          onClick={() => setOffset(offset + 50)}
        >
          Next
          <ArrowRight size={16} />
        </button>
      </div>
      {edit && (
        <Dialog title="Rename preset" onClose={() => setEdit(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void act(async () => {
                await repository.update(edit.id, { name });
                setEdit(null);
              });
            }}
          >
            <input
              autoFocus
              aria-label="New preset name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={80}
            />
            <div className="dialog-actions">
              <button type="button" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <button className="primary">Save name</button>
            </div>
          </form>
        </Dialog>
      )}
      {deleting && (
        <Dialog title="Delete preset?" onClose={() => setDeleting(null)}>
          <p>Delete “{deleting.name}” from this library?</p>
          <div className="dialog-actions">
            <button onClick={() => setDeleting(null)}>Cancel</button>
            <button
              className="danger"
              onClick={() =>
                void act(async () => {
                  await repository.remove(deleting.id);
                  setDeleting(null);
                })
              }
            >
              Delete preset
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
