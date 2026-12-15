import type { WebGLRenderer } from "three";
export const runtime = {
  audio: { bass: 0, mid: 0, treble: 0, level: 0 },
  pointer: { x: 0.5, y: 0.5, down: false, dx: 0, dy: 0 },
  time: 0,
  delta: 0,
  renderer: null as WebGLRenderer | null,
  serverOffset: 0,
  drop: 0,
  capture: null as null | ((blob: Blob | null) => void),
};
