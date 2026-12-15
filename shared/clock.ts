import type { TransportAnchor } from "./schema";
export function transportPosition(
  anchor: TransportAnchor,
  now: number,
): number {
  return (
    anchor.positionSeconds +
    (anchor.running
      ? ((Math.max(0, now - anchor.updatedAtServerMs) / 1000) * anchor.bpm) /
        120
      : 0)
  );
}
