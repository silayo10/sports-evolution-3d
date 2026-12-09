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
/** Collision depth of every block (models are scaled to fit). */
export const BLOCK_HALF_DEPTH = 0.6;

export const ZONE_START = RUNWAY_LEN;
export const ZONE_END = RUNWAY_LEN + ZONE_LEN;
export const BOSS_AT = ZONE_END + BOSS_GAP;
export const PORTAL_AT = BOSS_AT + PORTAL_GAP;

/** Runner speeds (m/s). The run starts slow on purpose. */
export const RUNWAY_SPEED = 7;
/** The hero never stops in the zone: running into a live block (or the boss) ends the run. */
export const ZONE_SPEED = 6;
export const PORTAL_SPEED = 10;

/** The hero plants at the end of the zone; the boss then marches in and reaches them after this many seconds. */
export const BOSS_APPROACH = 10;
/** Rows in the hero's lane smashed by the rewarded `revive` ad (the one they hit + the next ones). */
export const REVIVE_ROWS = 3;
/** Where the hero stops in front of a block: block centre + half depth + this gap (m). */
export const BLOCK_STOP_GAP = 0.6;
/** Distance at which the hero first touches zone row `row` (what they must break before getting there). */
export function rowContact(row: number): number {
  return rowAt(row) - BLOCK_HALF_DEPTH - BLOCK_STOP_GAP;
}

/** Seconds from passing the last runway gate (`from`) until the hero reaches distance `d`. */
export function arrivalTime(from: number, d: number): number {
  const runway = Math.max(0, Math.min(d, ZONE_START) - from) / RUNWAY_SPEED;
  return runway + Math.max(0, d - ZONE_START) / ZONE_SPEED;
}

export const BASE_ROW_HP = 750;
export const ROW_GROWTH = 1.12;
/**
 * Difficulty per world: ×8 HP. A player strong enough to beat world k's boss opens world k+1 around 20–35% depth
 * (in-world spread is 1.12^29 ≈ 27×), so every world starts with a few satisfying rows before the wall.
 */
export const WORLD_HP_SCALE = 8;

export function worldHpScale(world: number): number {
  return Math.pow(WORLD_HP_SCALE, world);
}

/**
 * Hero damage multiplier for a world. Upgrades start over in every world, so a fresh hero's throws scale with the
 * world exactly as block HP does: every world opens like World 1 (with bigger numbers) and is a fresh climb.
 */
export function worldDamageScale(world: number): number {
  return worldHpScale(world);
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
