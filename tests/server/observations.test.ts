import { it, expect } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PresetDatabase } from "../../server/db";
import { createDefaultProject } from "../../shared/schema";
it("keeps learned observations isolated by room/session", () => {
  const path = mkdtempSync(join(tmpdir(), "sc-observe-"));
  const db = new PresetDatabase(join(path, "test.db"));
  try {
    const a = createDefaultProject(0),
      b = createDefaultProject(0);
    b.activeSystem = "organic";
    db.observe(a, 20, "room-a");
    db.observe(b, 30, "room-b");
    expect(db.observations("room-a")).toHaveLength(1);
    expect(db.observations("room-a")[0].project.activeSystem).toBe("geometric");
    expect(db.observations("room-c")).toHaveLength(0);
  } finally {
    db.close();
    rmSync(path, { recursive: true, force: true });
  }
});
