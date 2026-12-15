import { it, expect } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PresetDatabase } from "../../server/db";
import { RoomAuthority } from "../../server/rooms";
import { createDefaultProject } from "../../shared/schema";
it("persists presets across database reopening and rejects invalid imports atomically", () => {
  const dir = mkdtempSync(join(tmpdir(), "sc-"));
  try {
    const path = join(dir, "test.db");
    let db = new PresetDatabase(path);
    const p = db.save({
      name: "Saved look",
      configuration: createDefaultProject(0),
      favorite: true,
    });
    db.close();
    db = new PresetDatabase(path);
    expect(db.list({ query: "Saved look" })[0].id).toBe(p.id);
    expect(() =>
      db.import([
        { name: "valid", configuration: createDefaultProject(0) },
        { name: "bad", configuration: {} },
      ]),
    ).toThrow();
    expect(db.list({ query: "valid" })).toHaveLength(0);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
it("isolates rooms, rejects viewers, stale revisions and duplicate commands", () => {
  const service = new RoomAuthority();
  const a = service.create(createDefaultProject(0)),
    b = service.create(createDefaultProject(0));
  const command = {
    commandId: "test-1",
    baseRevision: 0,
    action: {
      type: "param" as const,
      system: "mandala" as const,
      key: "segments",
      value: 8,
    },
  };
  expect(() => service.accept(a.roomId, a.viewerToken, command, 100)).toThrow(
    /viewer/i,
  );
  expect(
    service.accept(a.roomId, a.controllerToken, command, 100).revision,
  ).toBe(1);
  expect(
    service.accept(a.roomId, a.controllerToken, command, 100).revision,
  ).toBe(1);
  expect(
    service.get(b.roomId, b.controllerToken).project.paramsBySystem.mandala
      .segments,
  ).toBe(12);
  expect(() =>
    service.accept(
      a.roomId,
      a.controllerToken,
      { ...command, commandId: "test-2" },
      100,
    ),
  ).toThrow(/revision/i);
  expect(() => service.get(a.roomId, "wrong")).toThrow();
});
it("upgrades the starter library without replacing saved user presets", () => {
  const dir = mkdtempSync(join(tmpdir(), "sc-upgrade-"));
  const path = join(dir, "test.db");
  try {
    let db = new PresetDatabase(path);
    for (const p of db.list({ system: "sandbox" })) db.remove(p.id);
    db.db.prepare("UPDATE metadata SET value='1' WHERE key='seeded'").run();
    const saved = db.save({
      name: "Keep my look",
      configuration: createDefaultProject(0),
      favorite: true,
    });
    db.close();
    db = new PresetDatabase(path);
    expect(db.list({ system: "sandbox" })).toHaveLength(3);
    expect(db.list({ query: "Keep my look" })[0].id).toBe(saved.id);
    db.close();
    db = new PresetDatabase(path);
    expect(db.list({ system: "sandbox" })).toHaveLength(3);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
