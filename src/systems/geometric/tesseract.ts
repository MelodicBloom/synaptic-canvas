export function makeTesseract() {
  const vertices = new Float32Array(64),
    edges: number[] = [];
  for (let i = 0; i < 16; i++) {
    for (let k = 0; k < 4; k++) vertices[i * 4 + k] = (i >> k) & 1 ? 1 : -1;
    for (let k = 0; k < 4; k++) {
      const j = i ^ (1 << k);
      if (i < j) edges.push(i, j);
    }
  }
  return { vertices, edges: new Uint16Array(edges) };
}
export function projectTesseract(
  vertices: Float32Array,
  angles: number[],
  distance: number,
  out = new Float32Array(48),
) {
  const a = angles[0],
    b = angles[1],
    ca = Math.cos(a),
    sa = Math.sin(a),
    cb = Math.cos(b),
    sb = Math.sin(b);
  for (let i = 0; i < 16; i++) {
    const x = vertices[i * 4],
      y = vertices[i * 4 + 1],
      z = vertices[i * 4 + 2],
      w = vertices[i * 4 + 3];
    const xx = x * ca - w * sa,
      ww = x * sa + w * ca,
      zz = z * cb - ww * sb,
      www = z * sb + ww * cb,
      s = 2 / Math.max(0.5, distance - www);
    out[i * 3] = xx * s;
    out[i * 3 + 1] = y * s;
    out[i * 3 + 2] = zz * s;
  }
  return out;
}
