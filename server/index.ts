import { createServer } from "node:http";
import { resolve } from "node:path";
import { PresetDatabase } from "./db";
import { RoomAuthority } from "./rooms";
import { createApp } from "./app";
import { attachSockets } from "./socket";
const db = new PresetDatabase(
  resolve(process.env.DATA_DIR || "data", "synaptic.db"),
);
const rooms = new RoomAuthority();
const server = createServer(createApp(db, rooms));
const io = attachSockets(server, rooms, db);
const host = process.env.HOST || "127.0.0.1",
  port = Number(process.env.PORT || 3001);
server.listen(port, host, () =>
  console.log(`SynapticCanvas: http://${host}:${port}`),
);
function stop() {
  io.close(() => {
    db.close();
    server.close(() => process.exit(0));
  });
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
