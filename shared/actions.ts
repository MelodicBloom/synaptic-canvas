import { z } from "zod";
import {
  createDefaultProject,
  projectSchema,
  systemSchema,
  validateProject,
  type ProjectState,
} from "./schema";
import { transportPosition } from "./clock";
export const actionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("system"), system: systemSchema }),
  z.strictObject({
    type: z.literal("param"),
    system: systemSchema,
    key: z.string().max(40),
    value: z.number(),
  }),
  z.strictObject({
    type: z.literal("transport"),
    running: z.boolean().optional(),
    bpm: z.number().min(40).max(200).optional(),
  }),
  z.strictObject({
    type: z.literal("intensity"),
    value: z.number().min(0).max(1),
  }),
  z.strictObject({
    type: z.literal("palette"),
    key: z.enum(["primary", "secondary", "accent"]),
    value: z.string(),
  }),
  z.strictObject({ type: z.literal("reset") }),
  z.strictObject({
    type: z.literal("shader"),
    code: z.string().max(16384),
    enabled: z.boolean(),
  }),
  z.strictObject({
    type: z.literal("automation"),
    key: z.enum(["phantom", "autoDj"]),
    enabled: z.boolean(),
  }),
  z.strictObject({ type: z.literal("load"), project: projectSchema }),
]);
export type ProjectAction = z.infer<typeof actionSchema>;
export function applyAction(
  project: ProjectState,
  input: ProjectAction,
  now: number,
): ProjectState {
  const a = actionSchema.parse(input);
  const p = structuredClone(project);
  switch (a.type) {
    case "system":
      p.activeSystem = a.system;
      p.resetVersion++;
      break;
    case "param":
      if (!Object.hasOwn(p.paramsBySystem[a.system], a.key))
        throw new Error("Unknown parameter");
      p.paramsBySystem[a.system][a.key] = a.value;
      break;
    case "transport":
      p.transport = {
        ...p.transport,
        positionSeconds: transportPosition(p.transport, now),
        updatedAtServerMs: now,
        ...(a.bpm !== undefined ? { bpm: a.bpm } : {}),
        ...(a.running !== undefined ? { running: a.running } : {}),
      };
      break;
    case "intensity":
      p.intensity = a.value;
      break;
    case "palette":
      p.palette[a.key] = a.value;
      break;
    case "reset":
      p.paramsBySystem[p.activeSystem] =
        createDefaultProject(now).paramsBySystem[p.activeSystem];
      p.resetVersion++;
      break;
    case "shader":
      p.shaderCode = a.code;
      p.pluginEnabled = a.enabled;
      break;
    case "automation":
      p[a.key] = a.enabled;
      break;
    case "load":
      return validateProject({
        ...a.project,
        resetVersion: p.resetVersion + 1,
        transport: { ...a.project.transport, updatedAtServerMs: now },
      });
  }
  return validateProject(p);
}
