/**
 * Pure coin / gem rules. Rewards are set per WORLD from a calibrated table, never from block HP:
 * tying coins to HP creates a feedback loop (more damage → more HP broken → more coins → more damage)
 * that either runs away or stalls. The table is tuned by `calibrateCoinTable()` in src/sim/progression.ts.
 */

/**
 * Coin multiplier per world (index = world). Calibrated so a no-ads player needs ~12 runs for World 1,
 * +2 runs per world after that. Re-run the calibration (see CLAUDE.md) after changing upgrades or boards.
 */
export const WORLD_COIN_TABLE: number[] = [0.9014,3.89,14.23,41.43,561.7,11230,170000,4564000,82020000,1487000000,30390000000];
const COIN_TAIL = 20;

export function worldCoinScale(world: number): number {
  const t = WORLD_COIN_TABLE;
  if (world < t.length) return t[world];
  return t[t.length - 1] * Math.pow(COIN_TAIL, world - t.length + 1);
}

/** Coins for breaking a block. `row` −1 = runway warm-up block. Deeper rows pay more. */
export function blockCoins(world: number, row: number, scale = worldCoinScale(world)): number {
  const depthBonus = row < 0 ? 0.5 : 1 + row * 0.12;
  return Math.max(1, Math.round(4 * depthBonus * scale));
}

/** Gems from a gem block (more in later worlds). */
export function blockGems(world: number): number {
  return 1 + Math.floor(world / 2);
}

/** Knockout bounty for a world's boss, paid with the world-clear. */
export function bossCoins(world: number, scale = worldCoinScale(world)): number {
  return blockCoins(world, 29, scale) * 12;
}

export function bossGems(world: number): number {
  return 10 + world * 5;
}

export function totalCoins(earned: number, incomeMultiplier: number): number {
  return Math.round(earned * incomeMultiplier);
}
