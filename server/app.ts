import express from "express";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { z } from "zod";
import { PresetDatabase } from "./db";
import { RoomAuthority } from "./rooms";
export function createApp(
  db: PresetDatabase,
  rooms: RoomAuthority,
  dist = join(process.cwd(), "dist"),
) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "256kb" }));
  app.get("/api/health", (_, res) => res.json({ ready: true }));
  app.get("/api/presets", (req, res) =>
    res.json(
      db.list({
        query: String(req.query.q || ""),
        system: String(req.query.system || ""),
        favorite: req.query.favorite === "true",
        offset: Math.max(0, Number(req.query.offset) || 0),
      }),
    ),
  );
  app.get("/api/presets/export", (_, res) =>
    res.json(
      db.list({ limit: 100 }).map(({ name, configuration, favorite }) => ({
        name,
        configuration,
        favorite,
      })),
    ),
  );
  app.post("/api/presets/import", (req, res) =>
    res.status(201).json(db.import(req.body)),
  );
  app.post("/api/presets", (req, res) =>
    res.status(201).json(db.save(req.body)),
  );
  app.patch("/api/presets/:id", (req, res) =>
    res.json(db.update(String(req.params.id), req.body)),
  );
  app.delete("/api/presets/:id", (req, res) => {
    db.remove(String(req.params.id));
    res.status(204).end();
  });
  app.post("/api/rooms", (req, res) =>
    res.status(201).json(rooms.create(req.body)),
  );
  app.post("/api/rooms/join", (req, res) => {
    const v = z
      .strictObject({ roomId: z.string(), token: z.string() })
      .parse(req.body);
    res.json(rooms.get(v.roomId, v.token));
  });
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get("/{*path}", (_, res) => res.sendFile(join(dist, "index.html")));
  }
  app.use(
    (
      error: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => res.status(400).json({ error: error.message.slice(0, 600) }),
  );
  return app;
}
