import { z } from "zod";
import { defaultParams, SYSTEM_IDS, SYSTEMS, type SystemId } from "./systems";
export const DEFAULT_SHADER =
  "vec3 user_effect(vec3 color, vec2 uv, float time) {\n  return color;\n}";
export const systemSchema = z.enum(SYSTEM_IDS);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const paramsShape = Object.fromEntries(
  SYSTEM_IDS.map((id) => [
    id,
    z.strictObject(
      Object.fromEntries(
        Object.entries(SYSTEMS[id].controls).map(([key, c]) => [
          key,
          c.step === 1
            ? z.number().int().min(c.min).max(c.max)
            : z.number().min(c.min).max(c.max),
        ]),
      ),
    ),
  ]),
);
export const projectSchema = z.strictObject({
  schemaVersion: z.literal(1),
  activeSystem: systemSchema,
  seed: z.number().int().min(0).max(1e9),
  intensity: z.number().min(0).max(1),
  palette: z.strictObject({ primary: color, secondary: color, accent: color }),
  paramsBySystem: z.strictObject(paramsShape),
  transport: z.strictObject({
    positionSeconds: z.number().min(0),
    running: z.boolean(),
    bpm: z.number().min(40).max(200),
    updatedAtServerMs: z.number(),
  }),
  shaderCode: z.string().max(16384),
  pluginEnabled: z.boolean(),
  resetVersion: z.number().int().min(0),
  phantom: z.boolean(),
  autoDj: z.boolean(),
});
export type ProjectState = Omit<
  z.infer<typeof projectSchema>,
  "paramsBySystem"
> & { paramsBySystem: Record<SystemId, Record<string, number>> };
export type TransportAnchor = ProjectState["transport"];
export function createDefaultProject(now: number): ProjectState {
  return {
    schemaVersion: 1,
    activeSystem: "geometric",
    seed: 41,
    intensity: 0.65,
    palette: { primary: "#80ffe5", secondary: "#a58bff", accent: "#ff8bc8" },
    paramsBySystem: defaultParams(),
    transport: {
      positionSeconds: 0,
      running: true,
      bpm: 120,
      updatedAtServerMs: now,
    },
    shaderCode: DEFAULT_SHADER,
    pluginEnabled: false,
    resetVersion: 0,
    phantom: false,
    autoDj: false,
  };
}
export function validateProject(input: unknown): ProjectState {
  return projectSchema.parse(input) as ProjectState;
}
export function parseProject(text: string): ProjectState {
  if (new TextEncoder().encode(text).length > 262144)
    throw new Error("JSON exceeds 256 KiB");
  return validateProject(JSON.parse(text));
}
export function serializeProject(input: ProjectState): string {
  return JSON.stringify(validateProject(input), null, 2);
}
export const presetInputSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  configuration: projectSchema,
  favorite: z.boolean().default(false),
});
export type PresetInput = Omit<
  z.infer<typeof presetInputSchema>,
  "configuration"
> & { configuration: ProjectState };
export type Preset = PresetInput & {
  id: string;
  createdAt: number;
  updatedAt: number;
};
export function parsePresetImport(text: string): PresetInput[] {
  if (new TextEncoder().encode(text).length > 262144)
    throw new Error("Import exceeds 256 KiB");
  return z
    .array(presetInputSchema)
    .max(100)
    .parse(JSON.parse(text)) as PresetInput[];
}
