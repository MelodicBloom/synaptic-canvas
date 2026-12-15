export const DRAFT_KEY = "synaptic-shader-draft-v1";
type DraftStorage = Pick<Storage, "getItem" | "setItem">;
export function readDraft(storage: DraftStorage): string | null {
  try {
    const raw = storage.getItem(DRAFT_KEY);
    if (raw === null || raw.length > 100_000) return null;
    const data = JSON.parse(raw);
    if (
      data.schemaVersion !== 1 ||
      typeof data.source !== "string" ||
      new TextEncoder().encode(data.source).length > 16384
    )
      return null;
    return data.source;
  } catch {
    return null;
  }
}
export function writeDraft(storage: DraftStorage, source: string) {
  if (new TextEncoder().encode(source).length > 16384)
    throw new Error(
      "Draft exceeds 16 KiB. Copy the source to a file before reloading.",
    );
  storage.setItem(DRAFT_KEY, JSON.stringify({ schemaVersion: 1, source }));
}
