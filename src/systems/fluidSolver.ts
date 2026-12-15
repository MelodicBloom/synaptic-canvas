import * as T from "three";
import { PingPongTarget } from "../rendering/PingPongTarget";
import { fullVertex } from "../rendering/shaders";
const header = `precision highp float;in vec2 vUv;out vec4 fragColor;uniform sampler2D source;uniform sampler2D velocity;uniform sampler2D divergence;uniform vec2 texel;uniform vec2 pointer;uniform vec2 force;uniform float dt;uniform float dissipation;uniform float radius;uniform float time;uniform float seed;uniform float push;uniform float flow;`;
const code = {
  seed: `float f=.5+.22*sin(vUv.x*15.+seed)*cos(vUv.y*18.)+.2*sin(length(vUv-.5)*40.);fragColor=vec4(f,.4+.35*sin(vUv.x*8.),.45+.3*cos(vUv.y*9.),1.);`,
  velocity: `vec2 v=texture(source,vUv-dt*texture(source,vUv).xy*texel).xy*.999;float d=dot(vUv-pointer,vUv-pointer);v+=force*exp(-d/max(radius*radius,.00001));fragColor=vec4(v,0.,1.);`,
  divergence: `vec2 l=texture(source,vUv-vec2(texel.x,0)).xy,r=texture(source,vUv+vec2(texel.x,0)).xy,b=texture(source,vUv-vec2(0,texel.y)).xy,t=texture(source,vUv+vec2(0,texel.y)).xy;fragColor=vec4(.5*(r.x-l.x+t.y-b.y),0.,0.,1.);`,
  pressure: `float l=texture(source,vUv-vec2(texel.x,0)).r,r=texture(source,vUv+vec2(texel.x,0)).r,b=texture(source,vUv-vec2(0,texel.y)).r,t=texture(source,vUv+vec2(0,texel.y)).r;fragColor=vec4((l+r+b+t-texture(divergence,vUv).r)*.25,0.,0.,1.);`,
  gradient: `float l=texture(source,vUv-vec2(texel.x,0)).r,r=texture(source,vUv+vec2(texel.x,0)).r,b=texture(source,vUv-vec2(0,texel.y)).r,t=texture(source,vUv+vec2(0,texel.y)).r;vec2 v=texture(velocity,vUv).xy-.5*vec2(r-l,t-b);if(vUv.x<texel.x||vUv.x>1.-texel.x)v.x=0.;if(vUv.y<texel.y||vUv.y>1.-texel.y)v.y=0.;fragColor=vec4(v,0.,1.);`,
  dye: `vec2 uv=vUv-dt*texture(velocity,vUv).xy*texel;vec3 c=texture(source,uv).rgb*pow(dissipation,dt*60.);float d=dot(vUv-pointer,vUv-pointer);vec3 ink=.5+.5*cos(time*.4+vec3(0.,2.,4.));c+=ink*exp(-d/max(radius*radius,.00001))*min(length(force)*.05,.07);fragColor=vec4(clamp(c,0.,1.),1.);`,
  sumi: `vec2 dir=vUv-pointer;float len=max(length(dir),.001);vec2 drift=vec2(sin(vUv.y*12.+time*.1),cos(vUv.x*9.-time*.1))*flow*.012;vec2 uv=vUv-drift*dt-dir/len*exp(-len*len/.02)*push*dt*.15;fragColor=vec4(texture(source,clamp(uv,0.,1.)).rgb,1.);`,
};
export class FluidSolver {
  velocity: PingPongTarget;
  dye: PingPongTarget;
  pressure: PingPongTarget;
  div: T.WebGLRenderTarget;
  scene = new T.Scene();
  camera = new T.Camera();
  quad: T.Mesh;
  materials: Record<keyof typeof code, T.RawShaderMaterial>;
  iterations: number;
  constructor(
    private gl: T.WebGLRenderer,
    size: number,
    iterations: number,
    seed: number,
  ) {
    if (!gl.extensions.has("EXT_color_buffer_float"))
      throw new Error(
        "This device does not support half-float fluid targets. Try Mandala or Geometric.",
      );
    this.iterations = iterations;
    this.velocity = new PingPongTarget(size);
    this.dye = new PingPongTarget(size);
    this.pressure = new PingPongTarget(size);
    this.div = this.velocity.read.clone();
    this.materials = Object.fromEntries(
      Object.entries(code).map(([key, body]) => [
        key,
        new T.RawShaderMaterial({
          glslVersion: T.GLSL3,
          vertexShader: fullVertex,
          fragmentShader: header + "void main(){" + body + "}",
          uniforms: {
            source: { value: null },
            velocity: { value: null },
            divergence: { value: null },
            texel: { value: new T.Vector2(1 / size, 1 / size) },
            pointer: { value: new T.Vector2(0.5, 0.5) },
            force: { value: new T.Vector2() },
            dt: { value: 1 / 60 },
            dissipation: { value: 0.985 },
            radius: { value: 0.04 },
            time: { value: 0 },
            seed: { value: seed },
            push: { value: 0 },
            flow: { value: 0 },
          },
          depthTest: false,
          depthWrite: false,
        }),
      ]),
    ) as typeof this.materials;
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.materials.seed);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.reset(seed);
  }
  pass(
    key: keyof typeof code,
    target: T.WebGLRenderTarget,
    source: T.Texture | null,
    values: Record<string, unknown> = {},
  ) {
    const previous = this.gl.getRenderTarget();
    const material = this.materials[key];
    material.uniforms.source.value = source;
    for (const [k, v] of Object.entries(values)) material.uniforms[k].value = v;
    this.quad.material = material;
    try {
      this.gl.setRenderTarget(target);
      this.gl.render(this.scene, this.camera);
    } finally {
      this.gl.setRenderTarget(previous);
    }
  }
  reset(seed: number) {
    this.velocity.clear(this.gl);
    this.pressure.clear(this.gl);
    this.dye.clear(this.gl);
    this.pass("seed", this.dye.read, null, { seed });
    this.pass("seed", this.dye.write, null, { seed });
  }
  step(
    dt: number,
    input: {
      time: number;
      pointer: T.Vector2;
      force: T.Vector2;
      radius: number;
      dissipation: number;
      sumi: boolean;
      push: number;
      flow: number;
    },
  ) {
    if (input.sumi) {
      this.pass("sumi", this.dye.write, this.dye.read.texture, {
        dt,
        time: input.time,
        pointer: input.pointer,
        push: input.push,
        flow: input.flow,
      });
      this.dye.swap();
      return;
    }
    this.pass("velocity", this.velocity.write, this.velocity.read.texture, {
      dt,
      pointer: input.pointer,
      force: input.force,
      radius: input.radius,
    });
    this.velocity.swap();
    this.pass("divergence", this.div, this.velocity.read.texture);
    this.pressure.clear(this.gl);
    for (let i = 0; i < this.iterations; i++) {
      this.pass("pressure", this.pressure.write, this.pressure.read.texture, {
        divergence: this.div.texture,
      });
      this.pressure.swap();
    }
    this.pass("gradient", this.velocity.write, this.pressure.read.texture, {
      velocity: this.velocity.read.texture,
    });
    this.velocity.swap();
    this.pass("dye", this.dye.write, this.dye.read.texture, {
      dt,
      time: input.time,
      pointer: input.pointer,
      force: input.force,
      radius: input.radius,
      dissipation: input.dissipation,
      velocity: this.velocity.read.texture,
    });
    this.dye.swap();
  }
  dispose() {
    this.velocity.dispose();
    this.dye.dispose();
    this.pressure.dispose();
    this.div.dispose();
    for (const m of Object.values(this.materials)) m.dispose();
    this.quad.geometry.dispose();
  }
}
