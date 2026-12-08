import type { ModelPart, ModelSpec, SpinStyle, TierConfig, TrailStyle } from '../types';

/** Tiny builders so sport files read like a parts list. Models face -Z; offsets are [x, y, z]. */
export type V3 = [number, number, number];
export const HP = Math.PI / 2;
type X = Partial<ModelPart>;

export const sphere = (r: number, color: string, offset?: V3, x: X = {}): ModelPart =>
  ({ shape: 'sphere', size: [r], color, offset, ...x });
export const box = (w: number, h: number, d: number, color: string, offset?: V3, x: X = {}): ModelPart =>
  ({ shape: 'box', size: [w, h, d], color, offset, ...x });
/** Y-up cylinder (rTop at +Y). */
export const cyl = (rt: number, rb: number, h: number, color: string, offset?: V3, x: X = {}): ModelPart =>
  ({ shape: 'cylinder', size: [rt, rb, h], color, offset, ...x });
/** Cylinder lying along Z: `front` radius faces -Z, `back` radius faces +Z. */
export const cylZ = (front: number, back: number, len: number, color: string, offset?: V3, x: X = {}): ModelPart =>
  ({ shape: 'cylinder', size: [back, front, len], color, offset, rotation: [HP, 0, 0], ...x });
export const cone = (r: number, h: number, color: string, offset?: V3, x: X = {}): ModelPart =>
  ({ shape: 'cone', size: [r, h], color, offset, ...x });
/** Cone whose tip points forward (-Z). */
export const coneFwd = (r: number, h: number, color: string, offset?: V3, x: X = {}): ModelPart =>
  ({ shape: 'cone', size: [r, h], color, offset, rotation: [-HP, 0, 0], ...x });
/** Cone whose tip points backward (+Z) — thruster nozzles. */
export const coneBack = (r: number, h: number, color: string, offset?: V3, x: X = {}): ModelPart =>
  ({ shape: 'cone', size: [r, h], color, offset, rotation: [HP, 0, 0], ...x });
/** Ring facing forward (band around the Z axis). */
export const ring = (r: number, tube: number, color: string, offset?: V3, x: X = {}): ModelPart =>
  ({ shape: 'torus', size: [r, tube], color, offset, noOutline: true, ...x });
/** Horizontal ring (hoop rim / puck stripe). */
export const ringFlat = (r: number, tube: number, color: string, offset?: V3, x: X = {}): ModelPart =>
  ({ shape: 'torus', size: [r, tube], color, offset, rotation: [HP, 0, 0], noOutline: true, ...x });
/** Ring around the Y axis seen side-on (ball seam going over the top). */
export const ringSide = (r: number, tube: number, color: string, offset?: V3, x: X = {}): ModelPart =>
  ({ shape: 'torus', size: [r, tube], color, offset, rotation: [0, HP, 0], noOutline: true, ...x });
export const capsule = (r: number, len: number, color: string, offset?: V3, x: X = {}): ModelPart =>
  ({ shape: 'capsule', size: [r, len], color, offset, ...x });
export const capsuleZ = (r: number, len: number, color: string, offset?: V3, x: X = {}): ModelPart =>
  ({ shape: 'capsule', size: [r, len], color, offset, rotation: [HP, 0, 0], ...x });

export const glow = { emissive: true } as const;
export const decal = { noOutline: true } as const;

export const C = {
  white: '#ffffff', black: '#20232e', metal: '#b8c4d6', gun: '#4a5568', dark: '#2d3142',
  cyan: '#00f0ff', magenta: '#ff2bd6', fire: '#ff8a1f', ember: '#ffb02e', gold: '#ffd23f',
  red: '#d62828', wood: '#c8915a', leather: '#8b4a1f', skin: '#f1c27d',
};

/** Standard ball with two crossing seams. */
export function seamBall(r: number, body: string, seam: string, spin: SpinStyle = 'tumble', extra: ModelPart[] = []): ModelSpec {
  return {
    spin,
    parts: [sphere(r, body), ring(r * 0.99, r * 0.07, seam), ringSide(r * 0.99, r * 0.07, seam), ...extra],
  };
}

/** Generic Tier-5 sci-fi cannon wrapped around a sport motif. */
export function cyberCannon(glowA: string, glowB: string, motif: ModelPart[] = []): ModelSpec {
  return {
    parts: [
      box(0.6, 0.45, 0.75, C.black, [0, 0, 0.15]),
      cylZ(0.14, 0.16, 1.0, C.gun, [0.16, 0.05, -0.55]),
      cylZ(0.14, 0.16, 1.0, C.gun, [-0.16, 0.05, -0.55]),
      ring(0.15, 0.04, glowA, [0.16, 0.05, -1.06], glow),
      ring(0.15, 0.04, glowB, [-0.16, 0.05, -1.06], glow),
      box(0.4, 0.07, 0.45, glowA, [0, 0.26, 0.15], glow),
      ...motif,
    ],
  };
}

/** Damage per second each tier targets, shared by every sport so level HP balance holds everywhere. */
export const TIER_DPS = [3, 8, 20, 42, 96] as const;

export interface TierDraft {
  equipmentName: string;
  projectileName: string;
  equipment: ModelSpec;
  projectile: ModelSpec;
  trail: TrailStyle;
  trailColor?: string;
}

/**
 * Builds 5 tiers from drafts + this sport's feel (fire rates and speeds).
 * Damage is derived so DPS matches TIER_DPS; Tier 5 always gets AoE splash.
 */
export function makeTiers(
  drafts: [TierDraft, TierDraft, TierDraft, TierDraft, TierDraft],
  rates: [number, number, number, number, number],
  speeds: [number, number, number, number, number],
): SportTiers {
  let prev = 0;
  const out = drafts.map((d, i): TierConfig => {
    const damage = Math.max(prev, Math.max(1, Math.round(TIER_DPS[i] / rates[i])));
    prev = damage;
    return { ...d, fireRate: rates[i], damage, projectileSpeed: speeds[i], ...(i === 4 ? { aoeRadius: 2.5 } : {}) };
  });
  return out as SportTiers;
}

type SportTiers = [TierConfig, TierConfig, TierConfig, TierConfig, TierConfig];
