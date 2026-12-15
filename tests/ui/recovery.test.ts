import { it, expect } from "vitest";
import {
  recoverProject,
  PROJECT_KEY,
  RECOVERY_KEY,
} from "../../src/state/recovery";
function storage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
  };
}
it("backs up corrupt project bytes before autosave may replace the active key", () => {
  const s = storage();
  s.setItem(PROJECT_KEY, "{broken");
  expect(recoverProject(s).project).toBeNull();
  expect(s.getItem(RECOVERY_KEY)).toBe("{broken");
  expect(recoverProject(s).canPersist).toBe(true);
});
it("disables autosave if a recovery copy cannot be secured", () => {
  const s = storage();
  s.setItem(PROJECT_KEY, "new broken");
  s.setItem(RECOVERY_KEY, "old recovery");
  expect(recoverProject(s).canPersist).toBe(false);
  expect(s.getItem(PROJECT_KEY)).toBe("new broken");
  expect(s.getItem(RECOVERY_KEY)).toBe("old recovery");
});
