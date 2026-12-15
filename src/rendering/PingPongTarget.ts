import {
  WebGLRenderTarget,
  HalfFloatType,
  LinearFilter,
  Color,
  type WebGLRenderer,
} from "three";
export class PingPongTarget {
  read: WebGLRenderTarget;
  write: WebGLRenderTarget;
  constructor(size: number) {
    const options = {
      type: HalfFloatType,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    };
    this.read = new WebGLRenderTarget(size, size, options);
    this.write = new WebGLRenderTarget(size, size, options);
  }
  swap() {
    [this.read, this.write] = [this.write, this.read];
  }
  clear(gl: WebGLRenderer) {
    const target = gl.getRenderTarget(),
      color = gl.getClearColor(new Color()),
      alpha = gl.getClearAlpha();
    gl.setClearColor(0, 0);
    for (const rt of [this.read, this.write]) {
      gl.setRenderTarget(rt);
      gl.clear();
    }
    gl.setRenderTarget(target);
    gl.setClearColor(color, alpha);
  }
  dispose() {
    this.read.dispose();
    this.write.dispose();
  }
}
