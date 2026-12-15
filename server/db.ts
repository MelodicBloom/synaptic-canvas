import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  presetInputSchema,
  type Preset,
  type PresetInput,
  validateProject,
} from "../shared/schema";
import { defaultPresets } from "../shared/defaultPresets";
type Row = {
  id: string;
  name: string;
  configuration: string;
  favorite: number;
  created_at: number;
  updated_at: number;
};
export class PresetDatabase {
  db: Database.Database;
  constructor(path: string) {
    mkdirSync(dirname(path), { recursive: true });
    this.db = new Database(path);
    this.db.pragma("journal_mode = WAL");
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS presets(id TEXT PRIMARY KEY,name TEXT NOT NULL,configuration TEXT NOT NULL,favorite INTEGER NOT NULL,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS observations(id INTEGER PRIMARY KEY, timestamp INTEGER NOT NULL, state TEXT NOT NULL, seconds REAL NOT NULL); CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL)",
    );
    if (
      !(
        this.db.prepare("PRAGMA table_info(observations)").all() as {
          name: string;
        }[]
      ).some((c) => c.name === "session")
    )
      this.db.exec(
        "ALTER TABLE observations ADD COLUMN session TEXT NOT NULL DEFAULT 'local'",
      );
    const seeded = this.db
      .prepare("SELECT value FROM metadata WHERE key='seeded'")
      .get() as { value: string } | undefined;
    if (!seeded || seeded.value === "1") {
      this.db.transaction(() => {
        defaultPresets()
          .filter((p) => !seeded || p.configuration.activeSystem === "sandbox")
          .forEach((p) => this.save(p));
        this.db
          .prepare("INSERT OR REPLACE INTO metadata VALUES ('seeded','2')")
          .run();
      })();
    }
  }
  decode(row: Row): Preset {
    return {
      id: row.id,
      name: row.name,
      configuration: validateProject(JSON.parse(row.configuration)),
      favorite: !!row.favorite,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
  list({
    query = "",
    system = "",
    favorite = false,
    offset = 0,
    limit = 50,
  }: {
    query?: string;
    system?: string;
    favorite?: boolean;
    offset?: number;
    limit?: number;
  } = {}): Preset[] {
    const rows = this.db
      .prepare(
        "SELECT * FROM presets WHERE name LIKE ? ORDER BY updated_at DESC,id",
      )
      .all("%" + query.slice(0, 80) + "%") as Row[];
    return rows
      .map((r) => this.decode(r))
      .filter(
        (p) =>
          (!system || p.configuration.activeSystem === system) &&
          (!favorite || p.favorite),
      )
      .slice(offset, offset + Math.min(limit, 100));
  }
  save(value: unknown): Preset {
    const input = presetInputSchema.parse(value) as PresetInput;
    const now = Date.now();
    const p = { ...input, id: randomUUID(), createdAt: now, updatedAt: now };
    this.db
      .prepare("INSERT INTO presets VALUES(?,?,?,?,?,?)")
      .run(
        p.id,
        p.name,
        JSON.stringify(p.configuration),
        +p.favorite,
        now,
        now,
      );
    return p;
  }
  update(id: string, patch: unknown): Preset {
    const changes = z
      .strictObject({
        name: z.string().trim().min(1).max(80).optional(),
        favorite: z.boolean().optional(),
      })
      .parse(patch);
    const row = this.db.prepare("SELECT * FROM presets WHERE id=?").get(id) as
      | Row
      | undefined;
    if (!row) throw new Error("Preset not found");
    const p = { ...this.decode(row), ...changes, updatedAt: Date.now() };
    this.db
      .prepare("UPDATE presets SET name=?,favorite=?,updated_at=? WHERE id=?")
      .run(p.name, +p.favorite, p.updatedAt, id);
    return p;
  }
  remove(id: string) {
    if (!this.db.prepare("DELETE FROM presets WHERE id=?").run(id).changes)
      throw new Error("Preset not found");
  }
  import(value: unknown): Preset[] {
    const inputs = z.array(presetInputSchema).max(100).parse(value);
    return this.db.transaction(() => inputs.map((v) => this.save(v)))();
  }
  observe(project: unknown, seconds: number, session = "local") {
    this.db
      .prepare(
        "INSERT INTO observations(timestamp,state,seconds,session) VALUES(?,?,?,?)",
      )
      .run(Date.now(), JSON.stringify(project), seconds, session);
    this.db
      .prepare(
        "DELETE FROM observations WHERE session=? AND id NOT IN(SELECT id FROM observations WHERE session=? ORDER BY id DESC LIMIT 1000)",
      )
      .run(session, session);
  }
  observations(session = "local") {
    return (
      this.db
        .prepare(
          "SELECT state,seconds FROM observations WHERE session=? ORDER BY id DESC LIMIT 1000",
        )
        .all(session) as { state: string; seconds: number }[]
    ).map((r) => ({
      project: validateProject(JSON.parse(r.state)),
      seconds: r.seconds,
    }));
  }
  close() {
    this.db.close();
  }
}
