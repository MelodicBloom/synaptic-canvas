export const fullVertex = `in vec3 position;in vec2 uv;out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export const uniformsHeader = `precision highp float;in vec2 vUv;out vec4 fragColor;uniform float uTime;uniform vec2 uResolution;uniform vec3 uAudio;uniform vec3 uA;uniform vec3 uB;uniform vec3 uC;uniform vec3 uParams;uniform vec2 uPointer;uniform float uIntensity;
const float PI=3.14159265359;
mat2 rot(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
vec3 pal(float t){return mix(mix(uA,uB,.5+.5*sin(t*2.4)),uC,.25+.25*cos(t*3.));}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
`;
export const procedural: Record<string, string> = {
  mandala: `vec2 p=(vUv-.5)*vec2(uResolution.x/uResolution.y,1.)*2.;float r=max(length(p),.001);float a=atan(p.y,p.x);float wedge=2.*PI/uParams.x;a=abs(mod(a,wedge)-wedge*.5);vec2 q=r*vec2(cos(a),sin(a));vec3 col=vec3(0.);for(int i=0;i<6;i++){if(float(i)>=uParams.y)break;q=abs(q)/(max(dot(q,q),.12))-.8;float d=abs(sin(length(q)*3.+uTime*uParams.z+float(i)));float w=max(fwidth(d),.003);col+=pal(r+float(i)*.4+uTime*.08)*(.045/max(d,w));}fragColor=vec4(col*exp(-r*.7)*uIntensity,1.);`,
  glitch: `vec2 uv=vUv;float n=hash(floor(uv*uParams.y)+floor(uTime*6.));float jump=step(n,uParams.x)*(.5-n)*uParams.x;uv.x+=jump;float bands=step(.7,fract((uv.x+sin(uv.y*15.+uTime)*.02)*uParams.y));float bars=step(.94,fract(uv.y*40.-uTime*.1));vec3 col=pal(uv.y+uTime*.03)*(bands*.65+bars*.7);col.r+=step(.75,fract((uv.x+uParams.z)*uParams.y))*.4;col.b+=step(.75,fract((uv.x-uParams.z)*uParams.y))*.3;col*=.9+.1*sin(vUv.y*uResolution.y*2.);fragColor=vec4(col*uIntensity,1.);`,
  lenticular: `vec2 p=vUv-.5;float angle=(uPointer.x-.5)*uParams.y;float phase=vUv.x*uParams.x*6.283+angle;float aa=max(fwidth(phase),uParams.z);float mask=smoothstep(-aa,aa,sin(phase));float grid=pow(abs(sin(p.x*28.)*sin(p.y*28.)),8.);float ring=pow(.5+.5*cos(length(p)*55.-uTime),9.);vec3 a=mix(uA*.08,uA,grid);vec3 b=mix(uB*.1,uC,ring);float frame=1.-smoothstep(.35,.46,max(abs(p.x),abs(p.y)*.75));fragColor=vec4(mix(a,b,mask)*frame*uIntensity,1.);`,
  sandbox: `vec2 p=(vUv-.5)*uParams.x+.5;vec3 c=pal(length(p-.5)*4.+sin(p.x*10.+uTime)*.3)*(.3+.7*pow(.5+.5*sin(length(p-.5)*35.-uTime*uParams.y),3.));fragColor=vec4(user_effect(c,p,uTime)*uIntensity,1.);`,
};

export function sandboxFragment(code: string) {
  return uniformsHeader + code + "\nvoid main(){" + procedural.sandbox + "}";
}
