import { useMemo, useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Environment,
  Lightformer,
  MeshTransmissionMaterial,
} from "@react-three/drei";
import * as T from "three";
import { useProjectStore } from "../state/projectStore";
import { useUI } from "../app/uiStore";
import { runtime } from "../rendering/runtime";
import {
  fullVertex,
  uniformsHeader,
  procedural,
  sandboxFragment,
} from "../rendering/shaders";
import { makeTesseract, projectTesseract } from "./geometric/tesseract";
import { FluidSolver } from "./fluidSolver";
import { consumeSteps } from "../rendering/SimulationStepper";
import { DEFAULT_SHADER } from "../../shared/schema";
import type { SystemId } from "../../shared/systems";

function commonUniforms() {
  return {
    uTime: { value: 0 },
    uResolution: { value: new T.Vector2(1, 1) },
    uAudio: { value: new T.Vector3() },
    uA: { value: new T.Color() },
    uB: { value: new T.Color() },
    uC: { value: new T.Color() },
    uParams: { value: new T.Vector3() },
    uPointer: { value: new T.Vector2() },
    uIntensity: { value: 1 },
  };
}
function useUniformFrame(material: T.RawShaderMaterial, id: SystemId) {
  const { gl } = useThree();
  useFrame(() => {
    const p = useProjectStore.getState().project,
      u = material.uniforms;
    u.uTime.value = runtime.time;
    gl.getDrawingBufferSize(u.uResolution.value);
    u.uAudio.value.set(
      runtime.audio.bass,
      runtime.audio.mid,
      runtime.audio.treble,
    );
    u.uA.value.set(p.palette.primary);
    u.uB.value.set(p.palette.secondary);
    u.uC.value.set(p.palette.accent);
    u.uParams.value.fromArray(Object.values(p.paramsBySystem[id]));
    u.uPointer.value.set(runtime.pointer.x, runtime.pointer.y);
    u.uIntensity.value =
      p.intensity * (1 + runtime.drop * 0.6 + runtime.audio.level * 0.5);
  }, -1);
}
export function Pattern({
  id,
}: {
  id: "mandala" | "glitch" | "lenticular" | "sandbox";
}) {
  const code = useProjectStore((s) => s.project.shaderCode);
  const material = useMemo(
    () =>
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        vertexShader: fullVertex,
        fragmentShader:
          id === "sandbox"
            ? sandboxFragment(code || DEFAULT_SHADER)
            : uniformsHeader + "\nvoid main(){" + procedural[id] + "}",
        uniforms: commonUniforms(),
        depthTest: false,
        depthWrite: false,
      }),
    [id, id === "sandbox" ? code : ""],
  );
  useUniformFrame(material, id);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
export function Geometric() {
  const group = useRef<T.Group>(null);
  const data = useMemo(makeTesseract, []);
  const geometry = useMemo(() => {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(48), 3));
    g.setIndex(Array.from(data.edges));
    return g;
  }, [data]);
  const positions = useMemo(() => new Float32Array(48), []);
  const primary = useProjectStore((s) => s.project.palette.primary),
    secondary = useProjectStore((s) => s.project.palette.secondary);
  useFrame(() => {
    const p = useProjectStore.getState().project,
      c = p.paramsBySystem.geometric;
    projectTesseract(
      data.vertices,
      [runtime.time * 0.22 * c.fold, runtime.time * 0.17 * c.fold + 0.4],
      4,
      positions,
    );
    (geometry.attributes.position as T.BufferAttribute).array.set(positions);
    geometry.attributes.position.needsUpdate = true;
    geometry.computeBoundingSphere();
    if (group.current) {
      group.current.rotation.set(0.2, runtime.time * 0.1 * c.rotation, 0.15);
      group.current.scale.setScalar(
        1.5 + runtime.audio.bass * 0.15 + runtime.drop * 0.2,
      );
      group.current.children.forEach((child, i) => {
        const mat = (child as T.LineSegments).material as T.LineBasicMaterial;
        mat.color
          .set(i % 2 ? p.palette.secondary : p.palette.primary)
          .multiplyScalar(p.intensity * (1 + c.glow * 1.5 + runtime.drop));
      });
    }
  });
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group ref={group}>
      {[1, 0.72, 0.45].map((scale, i) => (
        <lineSegments geometry={geometry} scale={scale} key={i}>
          <lineBasicMaterial
            color={i % 2 ? secondary : primary}
            transparent
            opacity={0.85 - i * 0.15}
            toneMapped={false}
          />
        </lineSegments>
      ))}
    </group>
  );
}
export function Tunnel() {
  const mesh = useRef<T.InstancedMesh>(null);
  const dummy = useMemo(() => new T.Object3D(), []),
    color = useMemo(() => new T.Color(), []),
    secondary = useMemo(() => new T.Color(), []);
  useFrame(() => {
    const p = useProjectStore.getState().project,
      c = p.paramsBySystem.tunnel,
      m = mesh.current;
    if (!m) return;
    m.count = c.depth;
    for (let i = 0; i < c.depth; i++) {
      const phase = (i / c.depth + runtime.time * c.speed * 0.15) % 1;
      const size = Math.pow(2, phase * 7 - 4);
      dummy.position.set(0, 0, -phase * 0.1);
      dummy.rotation.z = phase * c.twist * 4 + runtime.time * 0.04;
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      const fade =
        T.MathUtils.smoothstep(phase, 0, 0.12) *
        (1 - T.MathUtils.smoothstep(phase, 0.85, 1));
      color
        .set(p.palette.primary)
        .lerp(secondary.set(p.palette.secondary), phase)
        .multiplyScalar(fade * p.intensity * (1 + runtime.drop));
      m.setColorAt(i, color);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, 64]}
      frustumCulled={false}
    >
      <torusGeometry args={[1, 0.012, 4, 4]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}
export function Optical({ film }: { film: boolean }) {
  const mesh = useRef<T.Mesh>(null);
  const p = useProjectStore((s) => s.project),
    c = p.paramsBySystem[film ? "thinFilm" : "prismatic"];
  useFrame(() => {
    if (mesh.current) {
      mesh.current.rotation.x = runtime.time * 0.08;
      mesh.current.rotation.y =
        runtime.time * 0.15 + (runtime.pointer.x - 0.5) * 0.4;
      const scale = 1 + runtime.audio.bass * 0.12 + runtime.drop * 0.12;
      mesh.current.scale.setScalar(scale);
    }
  });
  return (
    <>
      <ambientLight intensity={p.intensity * 0.8} />
      <directionalLight position={[3, 4, 5]} intensity={p.intensity * 7.5} />
      <directionalLight
        position={[-4, 0, 2]}
        color={p.palette.secondary}
        intensity={5}
      />
      <Environment resolution={128}>
        <Lightformer position={[0, 4, -3]} scale={[10, 3, 1]} intensity={6} />
        <Lightformer
          position={[-3, 1, 2]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[5, 2, 1]}
          color={p.palette.primary}
          intensity={6}
        />
        <Lightformer
          position={[3, -2, 1]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[5, 2, 1]}
          color={p.palette.accent}
          intensity={4}
        />
      </Environment>
      <mesh ref={mesh}>
        {film ? (
          <sphereGeometry args={[1.35, 64, 48]} />
        ) : (
          <torusKnotGeometry args={[0.95, 0.3, 128, 24]} />
        )}{" "}
        {film ? (
          <meshPhysicalMaterial
            color="#ffffff"
            metalness={1}
            roughness={0.14}
            iridescence={c.iridescence}
            iridescenceIOR={c.ior}
            iridescenceThicknessRange={[c.thickness, c.thickness + 120]}
            envMapIntensity={2 * p.intensity}
          />
        ) : (
          <MeshTransmissionMaterial
            resolution={256}
            samples={4}
            thickness={c.thickness}
            ior={c.ior}
            chromaticAberration={c.dispersion}
            envMapIntensity={2 * p.intensity}
            roughness={0.04}
            backside
            color="#ffffff"
          />
        )}
      </mesh>
      {!film && (
        <mesh position={[0, 0, -2]}>
          <planeGeometry args={[15, 15]} />
          <meshBasicMaterial color={p.palette.secondary} wireframe />
        </mesh>
      )}
    </>
  );
}
export function Fluid({ sumi }: { sumi: boolean }) {
  const { gl } = useThree();
  const quality = useUI((s) => s.quality),
    seed = useProjectStore((s) => s.project.seed);
  const solver = useMemo(
    () =>
      new FluidSolver(
        gl,
        quality === "high" ? 256 : 128,
        quality === "high" ? 16 : quality === "medium" ? 12 : 8,
        seed,
      ),
    [gl, quality, seed],
  );
  const material = useMemo(
    () =>
      new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        vertexShader: fullVertex,
        fragmentShader:
          uniformsHeader +
          `uniform sampler2D uDye;void main(){vec3 dye=texture(uDye,vUv).rgb;` +
          (sumi
            ? `float rings=.5+.5*sin(dye.r*uParams.z*6.283);float ink=smoothstep(.48-fwidth(rings),.52+fwidth(rings),rings);fragColor=vec4(mix(vec3(.86,.87,.9),uA*.12,ink)*(.4+.6*uIntensity),1.);}`
            : `vec3 c=mix(uA,uB,dye.g)*pow(max(dye.r,0.),1.2)+uC*dye.b*.35;fragColor=vec4(c*uIntensity*3.,1.);}`),
        uniforms: {
          ...commonUniforms(),
          uDye: { value: solver.dye.read.texture },
        },
        depthTest: false,
        depthWrite: false,
      }),
    [sumi, solver],
  );
  useUniformFrame(material, sumi ? "suminagashi" : "organic");
  const acc = useRef(0),
    pointer = useMemo(() => new T.Vector2(), []),
    force = useMemo(() => new T.Vector2(), []);
  useFrame(() => {
    const p = useProjectStore.getState().project,
      c = p.paramsBySystem[sumi ? "suminagashi" : "organic"];
    const steps = consumeSteps(acc.current, runtime.delta);
    acc.current = steps.remainderSeconds;
    for (let i = 0; i < steps.steps; i++) {
      const down = runtime.pointer.down;
      pointer.set(
        down ? runtime.pointer.x : 0.5 + Math.sin(runtime.time * 0.7) * 0.25,
        down ? runtime.pointer.y : 0.5 + Math.cos(runtime.time * 0.9) * 0.25,
      );
      force
        .set(
          down ? runtime.pointer.dx * 150 : Math.sin(runtime.time) * 0.8,
          down ? runtime.pointer.dy * 150 : Math.cos(runtime.time) * 0.8,
        )
        .multiplyScalar(c.force ?? 1);
      solver.step(1 / 60, {
        time: runtime.time,
        pointer,
        force,
        radius: c.radius ?? 0.04,
        dissipation: c.dissipation ?? 0.99,
        sumi,
        push: down ? c.push : 0,
        flow: c.flow ?? 0,
      });
    }
    material.uniforms.uDye.value = solver.dye.read.texture;
  }, -1);
  useEffect(
    () => () => {
      solver.dispose();
      material.dispose();
    },
    [solver, material],
  );
  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
