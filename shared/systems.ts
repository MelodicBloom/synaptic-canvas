export const SYSTEM_IDS = [
  "geometric",
  "organic",
  "mandala",
  "glitch",
  "tunnel",
  "prismatic",
  "thinFilm",
  "suminagashi",
  "lenticular",
  "sandbox",
] as const;
export type SystemId = (typeof SYSTEM_IDS)[number];
export type Control = {
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
  unit?: string;
};
export type SystemDefinition = {
  name: string;
  key: string;
  subtitle: string;
  description: string;
  controls: Record<string, Control>;
};
const c = (
  label: string,
  min: number,
  max: number,
  step: number,
  value: number,
  unit?: string,
): Control => ({ label, min, max, step, default: value, unit });
export const SYSTEMS: Record<SystemId, SystemDefinition> = {
  geometric: {
    name: "Geometric",
    key: "1",
    subtitle: "Order in another dimension",
    description:
      "A true 16-vertex tesseract, rotated in four dimensions and projected into three.",
    controls: {
      fold: c("Fold", 0, 2, 0.01, 1),
      rotation: c("Rotation", 0, 2, 0.01, 0.3),
      glow: c("Line glow", 0, 2, 0.01, 0.8),
    },
  },
  organic: {
    name: "Organic",
    key: "2",
    subtitle: "A field in motion",
    description:
      "GPU velocity and dye advection with pressure projection. Drag to inject color.",
    controls: {
      dissipation: c("Dissipation", 0.9, 0.999, 0.001, 0.985),
      force: c("Force", 0, 2, 0.01, 0.8),
      radius: c("Brush radius", 0.01, 0.15, 0.001, 0.04),
    },
  },
  mandala: {
    name: "Mandala",
    key: "3",
    subtitle: "Symmetry, unfolding",
    description:
      "Polar symmetry and repeated domain folds follow the shared transport.",
    controls: {
      segments: c("Segments", 3, 24, 1, 12),
      folds: c("Folds", 1, 6, 1, 4),
      expansion: c("Expansion", -1, 1, 0.01, 0.2),
    },
  },
  glitch: {
    name: "Glitch",
    key: "4",
    subtitle: "A beautiful interruption",
    description:
      "Seeded signal blocks, channel displacement and scanlines; a stylized glitch effect.",
    controls: {
      amount: c("Amount", 0, 1, 0.01, 0.15),
      blocks: c("Blocks", 4, 64, 1, 16),
      offset: c("RGB offset", 0, 0.03, 0.001, 0.004),
    },
  },
  tunnel: {
    name: "Hyper Tunnel",
    key: "5",
    subtitle: "An endless approach",
    description:
      "Instanced gates expand exponentially, fading at both boundaries of their cycle.",
    controls: {
      speed: c("Speed", 0, 2, 0.01, 0.25),
      twist: c("Twist", 0, 2, 0.01, 0.4),
      depth: c("Gates", 12, 64, 1, 48),
    },
  },
  prismatic: {
    name: "Prismatic",
    key: "6",
    subtitle: "Light takes a different path",
    description:
      "Real-time glass transmission and dispersion. An approximation, not a path tracer.",
    controls: {
      ior: c("Refraction index", 1, 2.4, 0.01, 1.5),
      thickness: c("Thickness", 0.1, 3, 0.01, 0.8),
      dispersion: c("Dispersion", 0, 0.1, 0.001, 0.025),
    },
  },
  thinFilm: {
    name: "Thin Film",
    key: "7",
    subtitle: "Color at the surface",
    description:
      "A physical iridescence material with thickness measured in nanometers.",
    controls: {
      thickness: c("Film thickness", 100, 1000, 1, 380, "nm"),
      ior: c("Film IOR", 1, 2, 0.01, 1.45),
      iridescence: c("Iridescence", 0, 1, 0.01, 1),
    },
  },
  suminagashi: {
    name: "Suminagashi",
    key: "8",
    subtitle: "Ink, floating",
    description:
      "Stylized floating-ink marbling: radial drops displace a persistent ink field.",
    controls: {
      push: c("Drop strength", 0, 2, 0.01, 0.7),
      flow: c("Flow", 0, 1, 0.01, 0.15),
      contours: c("Contours", 4, 32, 1, 16),
    },
  },
  lenticular: {
    name: "Lenticular",
    key: "9",
    subtitle: "Another point of view",
    description:
      "Two procedural images interlace along surface-local stripes. Move the pointer to change the view.",
    controls: {
      stripes: c("Stripes", 8, 120, 1, 64),
      parallax: c("Parallax", 0, 8, 0.01, 3),
      blend: c("Blend", 0.01, 0.5, 0.01, 0.1),
    },
  },
  sandbox: {
    name: "Sandbox",
    key: "0",
    subtitle: "Your code, in motion",
    description:
      "Write a GLSL color function. Compile explicitly; errors preserve the last working output.",
    controls: {
      scale: c("Scale", 0.2, 4, 0.01, 1),
      speed: c("Speed", 0, 2, 0.01, 1),
      glow: c("Glow", 0, 2, 0.01, 0.8),
    },
  },
};
export const defaultParams = () =>
  Object.fromEntries(
    SYSTEM_IDS.map((id) => [
      id,
      Object.fromEntries(
        Object.entries(SYSTEMS[id].controls).map(([key, c]) => [
          key,
          c.default,
        ]),
      ),
    ]),
  ) as Record<SystemId, Record<string, number>>;
