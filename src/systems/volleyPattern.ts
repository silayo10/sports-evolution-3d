/**
 * Where each ball of a multishot volley starts relative to the hand (pure, no Three.js).
 * A loose, organic bunch (not rows and columns): balls sit on a sunflower spiral inside an upright oval that
 * grows taller with more balls, spun to a random angle every throw, with a little jitter and a slight
 * front-to-back stagger. Balls may overlap a bit. |x| ≤ CLUSTER_X keeps the whole volley on the hero's lane block.
 */
export const CLUSTER_X = 0.45;
/** How fast the bunch opens up in flight (m/s per metre of offset): a gentle bloom, never a fan. */
export const BLOOM = 0.35;
const GOLDEN_ANGLE = 2.399963;
const JITTER = 0.14;
const STAGGER = 0.9;

/** Offsets [x, y, z] (m) for a volley of k balls (k ≥ 1); `rnd` returns 0..1. Centred on the launch point. */
export function volleyOffsets(k: number, rnd: () => number = Math.random): [number, number, number][] {
  const j = () => (rnd() - 0.5) * JITTER;
  if (k <= 1) return [[j() * 0.5, j() * 0.5, 0]];
  const halfW = CLUSTER_X - JITTER / 2;
  const halfH = 0.2 + 0.12 * k;
  const spin = rnd() * Math.PI * 2;
  const out: [number, number, number][] = [];
  for (let i = 0; i < k; i++) {
    const r = Math.sqrt((i + 0.5) / k);
    const a = spin + i * GOLDEN_ANGLE;
    const x = Math.max(-CLUSTER_X, Math.min(CLUSTER_X, Math.cos(a) * r * halfW + j()));
    out.push([x, Math.sin(a) * r * halfH + j(), (rnd() - 0.5) * STAGGER]);
  }
  return out;
}
