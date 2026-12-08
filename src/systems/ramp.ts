/** Pure geometry of the end-of-level bonus ramp. Distances are metres from the start line. */
export const RAMP_BANDS = [2, 3, 5, 10] as const;
export const BAND_LEN = 12;
export const RAMP_GAP = 4;
export const RAMP_SLOPE = 0.07;
export const RAMP_LEN = RAMP_BANDS.length * BAND_LEN;
export const RAMP_HEIGHT = RAMP_LEN * RAMP_SLOPE;
/** Gap between the top of the ramp and the boss's front face. */
export const BOSS_GAP = 6;

export function rampStart(levelLength: number): number {
  return levelLength + RAMP_GAP;
}

export function rampEnd(levelLength: number): number {
  return rampStart(levelLength) + RAMP_LEN;
}

export function bossDistance(levelLength: number): number {
  return rampEnd(levelLength) + BOSS_GAP;
}

/** Damage/coin multiplier at a distance (1 before the ramp). */
export function multiplierAt(dist: number, levelLength: number): number {
  const d = dist - rampStart(levelLength);
  if (d < 0) return 1;
  return RAMP_BANDS[Math.min(RAMP_BANDS.length - 1, Math.floor(d / BAND_LEN))];
}

/** Floor height at a distance (rises along the ramp, flat on the boss platform). */
export function heightAt(dist: number, levelLength: number): number {
  const d = Math.max(0, Math.min(RAMP_LEN, dist - rampStart(levelLength)));
  return d * RAMP_SLOPE;
}
