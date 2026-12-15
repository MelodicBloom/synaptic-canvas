import { randomBytes } from "node:crypto";
import { z } from "zod";
import { validateProject, type ProjectState } from "../shared/schema";
import { actionSchema, applyAction } from "../shared/actions";
export type Room = {
  project: ProjectState;
  revision: number;
  controllerToken: string;
  viewerToken: string;
  commands: Set<string>;
  lastHuman: number;
  lastAuto: number;
  lastTick: number;
  automatedSinceHuman: boolean;
  automationSource: string;
  shaderDraft: string;
  participants: Set<string>;
};
export const commandSchema = z.strictObject({
  commandId: z.string().min(1).max(100),
  baseRevision: z.number().int().min(0),
  action: actionSchema,
});
export class RoomAuthority {
  rooms = new Map<string, Room>();
  create(input: unknown) {
    if (this.rooms.size >= 100) throw new Error("Room limit reached");
    const roomId = randomBytes(8).toString("hex"),
      controllerToken = randomBytes(24).toString("hex"),
      viewerToken = randomBytes(24).toString("hex");
    this.rooms.set(roomId, {
      project: validateProject(input),
      revision: 0,
      controllerToken,
      viewerToken,
      commands: new Set(),
      lastHuman: Date.now(),
      lastAuto: 0,
      lastTick: 0,
      automatedSinceHuman: false,
      automationSource: "",
      shaderDraft: validateProject(input).shaderCode,
      participants: new Set(),
    });
    return { roomId, controllerToken, viewerToken };
  }
  get(id: string, token: string) {
    const room = this.rooms.get(id);
    if (!room || ![room.controllerToken, room.viewerToken].includes(token))
      throw new Error("Room unavailable or invitation is invalid");
    return {
      roomId: id,
      revision: room.revision,
      project: room.project,
      role:
        token === room.controllerToken
          ? ("controller" as const)
          : ("viewer" as const),
      serverNowMs: Date.now(),
      participants: room.participants.size,
      automationSource: room.automationSource,
      shaderDraft: room.shaderDraft,
    };
  }
  accept(id: string, token: string, value: unknown, now: number) {
    const snapshot = this.get(id, token),
      room = this.rooms.get(id)!;
    if (snapshot.role === "viewer")
      throw new Error("Viewer invitations cannot change controls");
    const c = commandSchema.parse(value);
    if (room.commands.has(c.commandId)) return snapshot;
    if (c.baseRevision !== room.revision)
      throw new Error("Revision conflict. Current room state restored.");
    if (c.action.type === "shader")
      throw new Error("Share shader drafts separately");
    room.project = applyAction(room.project, c.action, now);
    room.revision++;
    room.lastHuman = now;
    room.automatedSinceHuman = false;
    room.automationSource = "";
    room.commands.add(c.commandId);
    if (room.commands.size > 1000)
      room.commands.delete(room.commands.values().next().value!);
    return this.get(id, token);
  }
}
