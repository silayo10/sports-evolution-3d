import type { ArenaTheme, ModelPart, ModelSpec, TierConfig } from '../config/types';

/** Where the launcher sits relative to the athlete's feet. Shared by Player and Squad. */
export const MOUNT: [number, number, number] = [0.42, 1.2, -0.25];

/** Static athlete body (no leg animation) used for instanced squad members. */
export function athleteParts(theme: ArenaTheme): ModelPart[] {
  return [
    { shape: 'capsule', size: [0.13, 0.45], color: '#f2f2f2', offset: [-0.17, 0.45, 0] },
    { shape: 'capsule', size: [0.13, 0.45], color: '#f2f2f2', offset: [0.17, 0.45, 0] },
    { shape: 'capsule', size: [0.33, 0.45], color: theme.accent, offset: [0, 1.15, 0] },
    { shape: 'box', size: [0.95, 0.22, 0.5], color: theme.accent, offset: [0, 1.45, 0] },
    { shape: 'sphere', size: [0.27], color: '#f1c27d', offset: [0, 1.82, 0] },
    { shape: 'torus', size: [0.26, 0.05], color: theme.accent2, offset: [0, 1.9, 0], rotation: [Math.PI / 2, 0, 0], noOutline: true },
    { shape: 'capsule', size: [0.1, 0.4], color: theme.accent, offset: [-0.45, 1.15, 0] },
  ];
}

/** Athlete + the tier's equipment as one spec (for instancing). */
export function squadMemberSpec(theme: ArenaTheme, tier: TierConfig): ModelSpec {
  const equipment = tier.equipment.parts.map((p): ModelPart => {
    const o = p.offset ?? [0, 0, 0];
    return { ...p, offset: [o[0] + MOUNT[0], o[1] + MOUNT[1], o[2] + MOUNT[2]] };
  });
  return { parts: [...athleteParts(theme), ...equipment], outline: 0.035 };
}
