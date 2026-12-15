import { Effect } from "postprocessing";
import { Uniform, Vector2, Vector3 } from "three";
import { runtime } from "./runtime";
export class UserEffect extends Effect {
  constructor(code: string) {
    super(
      "SynapticUser",
      `uniform float uTime;uniform vec2 uResolution;uniform vec3 uAudio;${code}\nvoid mainImage(const in vec4 inputColor,const in vec2 uv,out vec4 outputColor){outputColor=vec4(user_effect(inputColor.rgb,uv,uTime),inputColor.a);}`,
      {
        uniforms: new Map<string, Uniform>([
          ["uTime", new Uniform(0)],
          ["uResolution", new Uniform(new Vector2(1, 1))],
          ["uAudio", new Uniform(new Vector3())],
        ]),
      },
    );
  }
  update() {
    this.uniforms.get("uTime")!.value = runtime.time;
    this.uniforms
      .get("uAudio")!
      .value.set(runtime.audio.bass, runtime.audio.mid, runtime.audio.treble);
    if (runtime.renderer)
      runtime.renderer.getDrawingBufferSize(
        this.uniforms.get("uResolution")!.value,
      );
  }
}
