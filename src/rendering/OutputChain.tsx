import { useMemo, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import { UserEffect } from "./UserEffect";
import { useProjectStore } from "../state/projectStore";
import { useUI } from "../app/uiStore";
function DirectOutput() {
  const { gl, scene, camera } = useThree();
  useFrame(() => gl.render(scene, camera), 1);
  return null;
}
export function OutputChain() {
  const p = useProjectStore((s) => s.project),
    quality = useUI((s) => s.quality);
  const effect = useMemo(() => new UserEffect(p.shaderCode), [p.shaderCode]);
  useEffect(() => () => effect.dispose(), [effect]);
  const enabled = p.pluginEnabled && p.activeSystem !== "sandbox";
  if (quality === "low" && !enabled) return <DirectOutput />;
  return (
    <EffectComposer multisampling={0}>
      {enabled ? (
        <primitive object={effect} />
      ) : (
        <Bloom intensity={0} luminanceThreshold={10} />
      )}{" "}
      {quality !== "low" ? (
        <Bloom intensity={0.45} luminanceThreshold={0.8} mipmapBlur />
      ) : (
        <Bloom intensity={0} luminanceThreshold={10} />
      )}
    </EffectComposer>
  );
}
