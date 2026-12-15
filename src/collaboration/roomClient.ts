import { io, type Socket } from "socket.io-client";
import { create } from "zustand";
import type { ProjectState } from "../../shared/schema";
import { validateProject } from "../../shared/schema";
import { applyAction, type ProjectAction } from "../../shared/actions";
import { useProjectStore, setCommandSink } from "../state/projectStore";
import { notify, useUI } from "../app/uiStore";
import { runtime } from "../rendering/runtime";
import { request } from "../presets/repository";
type Invite = { roomId: string; controllerToken: string; viewerToken: string };
type Snapshot = {
  roomId: string;
  revision: number;
  project: ProjectState;
  role: "controller" | "viewer";
  serverNowMs: number;
  participants: number;
  automationSource?: string;
  shaderDraft?: string;
};
export const useRoom = create<{
  status: string;
  role: string;
  participants: number;
  invite: Invite | null;
}>()(() => ({
  status: "Local session",
  role: "",
  participants: 0,
  invite: null,
}));
class RoomClient {
  socket: Socket | null = null;
  revision = 0;
  id = "";
  token = "";
  pending: ProjectAction | null = null;
  inFlight = false;
  timer = 0;
  heartbeat = 0;
  role = "";
  lastDraft = "";
  hydrate(s: Snapshot) {
    const p = validateProject(s.project),
      current = useProjectStore.getState().project;
    if (s.revision > this.revision && p.autoDj && s.automationSource)
      notify("Auto-DJ · " + s.automationSource);
    this.revision = s.revision;
    this.role = s.role;
    const source = s.shaderDraft ?? p.shaderCode;
    if (source !== current.shaderCode && source !== this.lastDraft) {
      this.receiveDraft(source);
    }
    this.lastDraft = source;
    useProjectStore.getState().replaceProject({
      ...p,
      shaderCode: current.shaderCode,
      pluginEnabled: current.pluginEnabled,
    });
    useRoom.setState({
      status: "Connected",
      role: s.role,
      participants: s.participants,
    });
  }
  receiveDraft(code: string) {
    const ui = useUI.getState();
    const applied = useProjectStore.getState().project.shaderCode;
    if (ui.draft !== null && ui.draft !== applied && ui.draft !== code) {
      ui.set({ incomingDraft: code });
      notify(
        "A room shader draft is available. Your editor text is preserved.",
      );
    } else {
      ui.set({
        draft: code,
        compileStatus: "Remote draft — compile locally to apply",
      });
      notify("Room shader source is ready to review in Shader Editor.");
    }
  }
  async create() {
    const invite = await request<Invite>("/rooms", {
      method: "POST",
      body: JSON.stringify(useProjectStore.getState().project),
    });
    await this.connect(invite.roomId, invite.controllerToken);
    useRoom.setState({ invite });
    history.replaceState(
      null,
      "",
      location.pathname +
        "#" +
        new URLSearchParams({
          room: invite.roomId,
          token: invite.controllerToken,
        }),
    );
    return invite;
  }
  connect(roomId: string, token: string): Promise<void> {
    this.disconnect(false);
    this.id = roomId;
    this.token = token;
    this.lastDraft = "";
    useRoom.setState({ status: "Connecting" });
    const socket = io({ autoConnect: false });
    this.socket = socket;
    setCommandSink((a) => {
      if (a.type === "shader") {
        if (this.role === "viewer") {
          notify("Viewer mode: shader edits stay local.");
          return false;
        }
        socket.emit("room:shader-draft", a.code);
        return false;
      }
      if (this.role === "viewer") {
        notify("This invitation has view-only access.");
        return true;
      }
      if (!socket.connected) {
        notify("Disconnected: room controls are paused until resync.");
        return true;
      }
      useProjectStore
        .getState()
        .replaceProject(
          applyAction(
            useProjectStore.getState().project,
            a,
            Date.now() + runtime.serverOffset,
          ),
        );
      this.pending = a;
      this.flush();
      return true;
    });
    socket.on("room:snapshot", (s: Snapshot) => this.hydrate(s));
    socket.on("room:shader-draft", (code: string) => {
      this.lastDraft = code;
      this.receiveDraft(code);
    });
    socket.on("disconnect", () => {
      this.inFlight = false;
      this.pending = null;
      useRoom.setState({ status: "Reconnecting" });
    });
    socket.on("connect_error", (e) => {
      useRoom.setState({ status: "Disconnected" });
      notify(e.message);
    });
    this.heartbeat = window.setInterval(
      () => socket.emit("room:visibility", !document.hidden),
      5000,
    );
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error("Room connection timed out")),
        12000,
      );
      socket.on("connect", () => {
        const started = Date.now();
        socket
          .timeout(5000)
          .emit("clock:ping", null, (_error: unknown, serverNow: number) => {
            if (Number.isFinite(serverNow))
              runtime.serverOffset = serverNow - (started + Date.now()) / 2;
          });
        socket
          .timeout(8000)
          .emit(
            "room:join",
            { roomId, token },
            (
              error: unknown,
              result: { ok: boolean; error: string; snapshot: Snapshot },
            ) => {
              clearTimeout(timeout);
              if (error || !result?.ok) {
                useRoom.setState({ status: "Disconnected" });
                reject(new Error(result?.error || "Cannot join room"));
                socket.disconnect();
                return;
              }
              this.hydrate(result.snapshot);
              socket.emit("room:visibility", !document.hidden);
              resolve();
            },
          );
      });
      socket.connect();
    });
  }
  flush() {
    if (this.inFlight || this.timer || !this.pending || !this.socket?.connected)
      return;
    this.timer = window.setTimeout(() => {
      this.timer = 0;
      const action = this.pending;
      if (!action || !this.socket?.connected) return;
      this.pending = null;
      this.inFlight = true;
      this.socket.timeout(7000).emit(
        "room:command",
        {
          commandId: crypto.randomUUID(),
          baseRevision: this.revision,
          action,
        },
        (
          error: unknown,
          result: { ok: boolean; error: string; snapshot?: Snapshot },
        ) => {
          this.inFlight = false;
          if (result?.snapshot) this.hydrate(result.snapshot);
          if (error || !result?.ok) {
            this.pending = null;
            notify(result?.error || "Room update timed out. Reconnecting.");
            if (error) {
              this.socket?.disconnect();
              this.socket?.connect();
            }
          }
          this.flush();
        },
      );
    }, 34);
  }
  disconnect(clearUrl = true) {
    this.socket?.removeAllListeners();
    this.socket?.disconnect();
    this.socket = null;
    clearInterval(this.heartbeat);
    clearTimeout(this.timer);
    this.timer = 0;
    this.inFlight = false;
    this.pending = null;
    runtime.serverOffset = 0;
    setCommandSink(null);
    useRoom.setState({
      status: "Local session",
      role: "",
      participants: 0,
      invite: null,
    });
    if (clearUrl) history.replaceState(null, "", location.pathname);
  }
  inviteUrl(viewer: boolean) {
    const invite = useRoom.getState().invite;
    if (!invite) throw new Error("Create a room to make invitations");
    return (
      location.origin +
      location.pathname +
      "#" +
      new URLSearchParams({
        room: invite.roomId,
        token: viewer ? invite.viewerToken : invite.controllerToken,
      })
    );
  }
}
export const roomClient = new RoomClient();
