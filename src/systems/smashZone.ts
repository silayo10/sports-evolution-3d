/**
 * Pure geometry + difficulty of a world board (no Three.js):
 *
 *   start ── runway (gates, warm-up blocks) ── zone start ── 30 rows of blocks ── boss ── portal
 *
 * Distances are metres from the start line (world z = −distance).
 */
export const RUNWAY_LEN = 180;
export const ZONE_ROWS = 30;
export const ROW_GAP = 2.4;
/** First row sits this far past the checkered zone line. */
export const ZONE_LEAD = 4;
export const ZONE_LEN = ZONE_LEAD + ZONE_ROWS * ROW_GAP;
export const BOSS_GAP = 7;
export const PORTAL_GAP = 9;

/** Lane centres; blocks are lane-wide so a row is a wall you must break (or find a gap in). */
export const LANES = [-3, -1, 1, 3] as const;
export const BLOCK_HALF_WIDTH = 1;

export const ZONE_START = RUNWAY_LEN;
export const ZONE_END = RUNWAY_LEN + ZONE_LEN;
export const BOSS_AT = ZONE_END + BOSS_GAP;
export const PORTAL_AT = BOSS_AT + PORTAL_GAP;

/** Runner speeds (m/s). The run starts slow on purpose. */
export const RUNWAY_SPEED = 7;
export const ZONE_SPEED = 8;
export const PORTAL_SPEED = 10;

/** Shot clock (s) before upgrades, and the overtime granted on reaching the boss. */
export const BASE_SHOT_CLOCK = 12;
export const BOSS_OVERTIME = 10;
/** Extra seconds from the rewarded `extra_time` ad. */
export const AD_EXTRA_TIME = 6;

export const BASE_ROW_HP = 290;
export const ROW_GROWTH = 1.12;
/**
 * Difficulty per world: ×30 HP. A player strong enough to beat world k's boss opens world k+1 around 25–40% depth
 * (in-world spread is 1.12^29 ≈ 27×), so every world starts with a few satisfying rows before the wall.
 */
export const WORLD_HP_SCALE = 30;

export function worldHpScale(world: number): number {
  return Math.pow(WORLD_HP_SCALE, world);
}

export function rowAt(row: number): number {
  return ZONE_START + ZONE_LEAD + row * ROW_GAP;
}

/** Nominal HP of a zone row in a world (0-based world index). */
export function rowHp(world: number, row: number): number {
  const scale = worldHpScale(world);
  return BASE_ROW_HP * Math.pow(ROW_GROWTH, row) * scale;
}

/** Boss HP: about ten seconds of the damage it takes to break the last row quickly. */
export function bossHp(world: number): number {
  return Math.round(rowHp(world, ZONE_ROWS - 1) * 10);
}

/** 0..1 progress through the smash zone (1 = reached the boss). */
export function depthFraction(distance: number): number {
  return Math.max(0, Math.min(1, (distance - ZONE_START) / ZONE_LEN));
}

/** Gem-carrying rows start 40% of the way in. */
export function isGemRow(row: number): boolean {
  return row >= Math.floor(ZONE_ROWS * 0.4);
}
