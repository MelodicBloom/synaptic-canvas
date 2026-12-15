import { it, expect } from "vitest";
import { readDraft, writeDraft, DRAFT_KEY } from "../../src/editor/draft";
function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}
it("preserves empty and invalid shader drafts independently of the working source", () => {
  const s = storage();
  expect(readDraft(s)).toBeNull();
  writeDraft(s, "broken shader");
  expect(readDraft(s)).toBe("broken shader");
  writeDraft(s, "");
  expect(readDraft(s)).toBe("");
});
it("bounds draft storage and preserves an unreadable recovery copy", () => {
  const s = storage();
  s.setItem(DRAFT_KEY, "corrupt");
  expect(readDraft(s)).toBeNull();
  expect(s.getItem(DRAFT_KEY)).toBe("corrupt");
  expect(() => writeDraft(s, "a".repeat(16385))).toThrow(/16 KiB/);
  expect(s.getItem(DRAFT_KEY)).toBe("corrupt");
});
