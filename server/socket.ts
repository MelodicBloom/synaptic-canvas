import { Server } from "socket.io";
import type { Server as HttpServer } from "node:http";
import { recommendPreset } from "../shared/recommendation";
import { applyAction } from "../shared/actions";
import { phantomStep, recordHumanInterval } from "../shared/automation";
import { RoomAuthority } from "./rooms";
import type { PresetDatabase } from "./db";
export function attachSockets(
  server: HttpServer,
  authority: RoomAuthority,
  db: PresetDatabase,
) {
  const io = new Server(server, { maxHttpBufferSize: 32768 });
  const respond = (callback: unknown, value: unknown) => {
    if (typeof callback === "function") callback(value);
  };
  const members = new Map<
    string,
    {
      roomId: string;
      token: string;
      visible: boolean;
      heartbeat: number;
      rate: number;
      window: number;
      intervalVisible: boolean;
    }
  >();
  const broadcast = (id: string) => {
    for (const [sid, m] of members)
      if (m.roomId === id)
        io.to(sid).emit("room:snapshot", authority.get(id, m.token));
  };
  io.on("connection", (socket) => {
    socket.on("room:join", (input, reply) => {
      try {
        const snapshot = authority.get(input.roomId, input.token),
          room = authority.rooms.get(input.roomId)!;
        if (room.participants.size >= 16) throw new Error("Room is full");
        const old = members.get(socket.id);
        if (old)
          authority.rooms.get(old.roomId)?.participants.delete(socket.id);
        room.participants.add(socket.id);
        members.set(socket.id, {
          roomId: input.roomId,
          token: input.token,
          visible: true,
          heartbeat: Date.now(),
          rate: 0,
          window: Date.now(),
          intervalVisible: true,
        });
        respond(reply, {
          ok: true,
          snapshot: authority.get(input.roomId, input.token),
        });
        broadcast(input.roomId);
      } catch (e) {
        respond(reply, { ok: false, error: (e as Error).message });
      }
    });
    socket.on("clock:ping", (_, reply) => respond(reply, Date.now()));
    socket.on("room:visibility", (visible) => {
      const m = members.get(socket.id);
      if (m) {
        m.visible = visible === true;
        if (!m.visible) m.intervalVisible = false;
        m.heartbeat = Date.now();
      }
    });
    socket.on("room:shader-draft", (code, reply) => {
      const m = members.get(socket.id);
      try {
        if (!m || authority.get(m.roomId, m.token).role !== "controller")
          throw new Error("Controller invitation required");
        if (typeof code !== "string" || Buffer.byteLength(code) > 16384)
          throw new Error("Invalid shader draft");
        authority.rooms.get(m.roomId)!.shaderDraft = code;
        for (const [sid, other] of members)
          if (sid !== socket.id && other.roomId === m.roomId)
            io.to(sid).emit("room:shader-draft", code);
        respond(reply, { ok: true });
      } catch (e) {
        respond(reply, { ok: false, error: (e as Error).message });
      }
    });
    socket.on("room:command", (command, reply) => {
      const m = members.get(socket.id);
      try {
        if (!m) throw new Error("Join a room first");
        const now = Date.now();
        if (now - m.window > 1000) {
          m.window = now;
          m.rate = 0;
        }
        if (++m.rate > 60) throw new Error("Control rate exceeded");
        const room = authority.rooms.get(m.roomId)!;
        const observation = recordHumanInterval(
          room.project,
          now - room.lastHuman,
          m.visible && m.intervalVisible && now - m.heartbeat < 15000,
          room.automatedSinceHuman,
        );
        const priorRevision = room.revision;
        const snapshot = authority.accept(m.roomId, m.token, command, now);
        if (observation && snapshot.revision > priorRevision)
          db.observe(observation.project, observation.seconds, m.roomId);
        m.intervalVisible = m.visible;
        respond(reply, { ok: true, snapshot });
        broadcast(m.roomId);
      } catch (e) {
        respond(reply, {
          ok: false,
          error: (e as Error).message,
          snapshot: m ? authority.get(m.roomId, m.token) : undefined,
        });
      }
    });
    socket.on("disconnect", () => {
      const m = members.get(socket.id);
      members.delete(socket.id);
      if (m) {
        authority.rooms.get(m.roomId)?.participants.delete(socket.id);
        broadcast(m.roomId);
      }
    });
  });
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [id, room] of authority.rooms) {
      if (!room.participants.size && now - room.lastHuman > 1800000) {
        authority.rooms.delete(id);
        continue;
      }
      if (!room.participants.size) continue;
      if (
        room.project.autoDj &&
        now - room.lastAuto >= 30000 &&
        now - room.lastHuman >= 30000
      ) {
        const favorites = db.list({ favorite: true, limit: 100 }),
          obs = db.observations(id),
          recommendation = recommendPreset(favorites, obs),
          chosen = recommendation.project;
        if (chosen) {
          const phantom = room.project.phantom;
          room.automationSource = `${recommendation.source}${recommendation.sampleCount ? " · " + recommendation.sampleCount + " samples" : ""}`;
          room.project = applyAction(
            room.project,
            {
              type: "load",
              project: {
                ...chosen,
                phantom,
                autoDj: true,
                shaderCode: room.project.shaderCode,
                pluginEnabled: room.project.pluginEnabled,
              },
            },
            now,
          );
          room.revision++;
          room.automatedSinceHuman = true;
          room.lastAuto = now;
          broadcast(id);
        }
      } else if (now - room.lastTick >= 100) {
        room.lastTick = now;
        const action = phantomStep(room.project, now - room.lastHuman, now);
        if (action) {
          room.project = applyAction(room.project, action, now);
          room.revision++;
          room.automatedSinceHuman = true;
          broadcast(id);
        }
      }
    }
  }, 100);
  timer.unref();
  io.on("close", () => clearInterval(timer));
  return io;
}
