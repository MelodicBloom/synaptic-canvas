import { z } from "zod";
import {
  presetInputSchema,
  validateProject,
  parsePresetImport,
  type Preset,
  type PresetInput,
  type ProjectState,
} from "../../shared/schema";
import { defaultPresets } from "../../shared/defaultPresets";
import { useUI } from "../app/uiStore";
const key = "synaptic-presets-v1";
const responsePreset = presetInputSchema.extend({
  id: z.string(),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch("/api" + path, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  if (!res.ok) {
    const error = await res
      .json()
      .catch(() => ({ error: "Service request failed" }));
    throw new Error(error.error || "Service request failed");
  }
  return res.status === 204 ? (undefined as T) : res.json();
}
function localRead(): Preset[] {
  const raw = localStorage.getItem(key);
  if (raw) return z.array(responsePreset).parse(JSON.parse(raw)) as Preset[];
  const now = Date.now(),
    presets = defaultPresets().map((p) => ({
      ...p,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    }));
  localWrite(presets);
  return presets;
}
function localWrite(p: Preset[]) {
  localStorage.setItem(key, JSON.stringify(p));
}
let initialized = false;
export const repository = {
  async initialize() {
    if (initialized) return;
    try {
      await request("/health");
      useUI.getState().set({ api: "server" });
    } catch {
      useUI.getState().set({ api: "local" });
    }
    initialized = true;
  },
  async list({
    query = "",
    system = "",
    favorite = false,
    offset = 0,
  }: {
    query?: string;
    system?: string;
    favorite?: boolean;
    offset?: number;
  } = {}): Promise<Preset[]> {
    await this.initialize();
    if (useUI.getState().api === "server")
      return z.array(responsePreset).parse(
        await request(
          "/presets?" +
            new URLSearchParams({
              q: query,
              system,
              favorite: String(favorite),
              offset: String(offset),
            }),
        ),
      ) as Preset[];
    return localRead()
      .filter(
        (p) =>
          p.name.toLowerCase().includes(query.toLowerCase()) &&
          (!system || p.configuration.activeSystem === system) &&
          (!favorite || p.favorite),
      )
      .slice(offset, offset + 50);
  },
  async save(value: PresetInput): Promise<Preset> {
    const p = presetInputSchema.parse(value) as PresetInput;
    await this.initialize();
    if (useUI.getState().api === "server")
      return request("/presets", { method: "POST", body: JSON.stringify(p) });
    const now = Date.now(),
      saved = { ...p, id: crypto.randomUUID(), createdAt: now, updatedAt: now };
    localWrite([saved, ...localRead()]);
    return saved;
  },
  async update(
    id: string,
    patch: { name?: string; favorite?: boolean },
  ): Promise<Preset> {
    if (useUI.getState().api === "server")
      return request("/presets/" + id, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
    const p = localRead(),
      index = p.findIndex((v) => v.id === id);
    if (index < 0) throw new Error("Preset not found");
    const next = { ...p[index], ...patch, updatedAt: Date.now() };
    responsePreset.parse(next);
    p[index] = next;
    localWrite(p);
    return next;
  },
  async remove(id: string) {
    if (useUI.getState().api === "server")
      return request<void>("/presets/" + id, { method: "DELETE" });
    localWrite(localRead().filter((p) => p.id !== id));
  },
  async import(text: string) {
    const parsed = parsePresetImport(text);
    if (useUI.getState().api === "server")
      return request<Preset[]>("/presets/import", {
        method: "POST",
        body: JSON.stringify(parsed),
      });
    const now = Date.now(),
      added = parsed.map((p) => ({
        ...p,
        id: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
      }));
    localWrite([...added, ...localRead()]);
    return added;
  },
  async export() {
    if (useUI.getState().api === "server")
      return request<PresetInput[]>("/presets/export");
    return localRead()
      .slice(0, 100)
      .map(({ name, configuration, favorite }) => ({
        name,
        configuration,
        favorite,
      }));
  },
};
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportJson(data: unknown, name: string) {
  download(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    name,
  );
}
export function loadedProject(project: ProjectState, current: ProjectState) {
  return validateProject({
    ...project,
    shaderCode: current.shaderCode,
    pluginEnabled: current.pluginEnabled,
    phantom: current.phantom,
    autoDj: current.autoDj,
  });
}
