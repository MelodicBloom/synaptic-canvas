export function consumeSteps(acc: number, delta: number) {
  const total = acc + Math.max(0, Math.min(delta, 1 / 15));
  const steps = Math.min(4, Math.floor((total + 1e-10) / (1 / 60)));
  return {
    steps,
    remainderSeconds: Math.max(0, total - steps / 60) % (1 / 60),
  };
}
