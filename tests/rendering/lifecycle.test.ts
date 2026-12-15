import { it, expect } from "vitest";
import { PingPongTarget } from "../../src/rendering/PingPongTarget";
import { QualityController } from "../../src/rendering/quality";
it("swaps whole render targets without reassigning texture attachments", () => {
  const pair = new PingPongTarget(8),
    a = pair.read,
    b = pair.write,
    at = a.texture,
    bt = b.texture;
  pair.swap();
  expect(pair.read).toBe(b);
  expect(pair.write).toBe(a);
  expect(a.texture).toBe(at);
  expect(b.texture).toBe(bt);
  pair.swap();
  expect(pair.read).toBe(a);
  pair.dispose();
});
it("does not count background frames and obeys quality lock", () => {
  const c = new QualityController();
  for (let i = 0; i < 1000; i++)
    expect(c.sample(100, false, "medium")).toBe("medium");
  for (let i = 0; i < 1000; i++)
    expect(c.sample(100, true, "medium", true)).toBe("medium");
});
it("reduces actual work tier after sustained slow frames", () => {
  const c = new QualityController();
  let tier: "high" | "medium" | "low" = "high";
  for (let i = 0; i < 200; i++) tier = c.sample(34, true, tier);
  expect(tier).toBe("medium");
});
