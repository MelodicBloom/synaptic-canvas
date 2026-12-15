export const EXAMPLES = [
  {
    name: "Spectral waves",
    code: `vec3 user_effect(vec3 color, vec2 uv, float time) {\n  vec3 wave = 0.5 + 0.5*cos(time*0.4 + uv.xyx*5.0 + vec3(0.0,2.0,4.0));\n  return mix(color, wave, 0.7);\n}`,
  },
  {
    name: "Radial rings",
    code: `vec3 user_effect(vec3 color, vec2 uv, float time) {\n  float ring = 0.5+0.5*sin(length(uv-0.5)*60.0-time*2.0);\n  return color*(0.2+ring*1.5);\n}`,
  },
  {
    name: "Chroma bands",
    code: `vec3 user_effect(vec3 color, vec2 uv, float time) {\n  float band = smoothstep(0.4,0.6,sin(uv.y*35.0+time));\n  return mix(color, color.brg, band);\n}`,
  },
];
