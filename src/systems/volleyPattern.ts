/**
 * Where each ball of a multishot volley starts relative to the hand (pure, no Three.js).
 * Balls stack in a tight two-column pile that grows UPWARD instead of fanning sideways, so a volley stays inside
 * one lane (lanes are 2 m wide): |x| ≤ COLUMN_X keeps every ball on the hero's block.
 */
export const COLUMN_X = 0.3;
export const ROW_Y = 0.45;
/** How fast the pile opens up in flight (m/s per metre of offset): a gentle bloom, never a fan. */
export const BLOOM = 0.35;

/** Offsets [x, y] (m) for a volley of k balls (k ≥ 1). Centred vertically on the launch point. */
export function volleyOffsets(k: number): [number, number][] {
  const out: [number, number][] = [];
  if (k <= 1) return [[0, 0]];
  const rows = Math.floor(k / 2);
  for (let r = 0; r < rows; r++) {
    out.push([-COLUMN_X, r * ROW_Y], [COLUMN_X, r * ROW_Y]);
  }
  if (k % 2) out.push([0, rows * ROW_Y]); // odd ball caps the pile
  const top = out[out.length - 1][1];
  const mid = top / 2;
  for (const o of out) o[1] -= mid;
  return out;
}
