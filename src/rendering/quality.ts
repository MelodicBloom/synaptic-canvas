import type { Quality } from "../app/uiStore";
export class QualityController {
  elapsed = 0;
  total = 0;
  count = 0;
  bad = 0;
  good = 0;
  cooldown = 0;
  sample(ms: number, visible: boolean, tier: Quality, locked = false): Quality {
    if (!visible || locked || !Number.isFinite(ms)) return tier;
    this.elapsed += ms;
    this.total += ms;
    this.count++;
    this.cooldown += ms;
    if (this.elapsed < 2000) return tier;
    const avg = this.total / this.count;
    this.good = avg < 13 ? this.good + this.elapsed : 0;
    this.bad = avg > 22 ? this.bad + 1 : 0;
    this.elapsed = 0;
    this.total = 0;
    this.count = 0;
    const order: Quality[] = ["low", "medium", "high"],
      index = order.indexOf(tier);
    if (this.bad >= 3 && index > 0) {
      this.bad = 0;
      this.good = 0;
      this.cooldown = 0;
      return order[index - 1];
    }
    if (this.good >= 15000 && this.cooldown >= 15000 && index < 2) {
      this.good = 0;
      this.cooldown = 0;
      return order[index + 1];
    }
    return tier;
  }
}
export function initialQuality(
  renderer: string,
  current: Quality,
  locked: boolean,
): Quality {
  return !locked && /swiftshader|llvmpipe|software/i.test(renderer)
    ? "low"
    : current;
}
