/** Pure coin rules. */

/** Coins dropped by an obstacle destroyed by projectiles. */
export function obstacleCoins(maxHp: number): number {
  return Math.max(1, Math.round(2 + Math.pow(maxHp, 0.4)));
}

/** Boss payout: full × band multiplier on knockout, half the damage share otherwise. */
export function bossCoins(base: number, multiplier: number, knockout: boolean, damageFrac: number): number {
  if (knockout) return Math.round(base * multiplier);
  return Math.round(base * Math.max(0, Math.min(1, damageFrac)) * 0.5);
}

export function totalCoins(obstacles: number, boss: number, incomeMultiplier: number): number {
  return Math.round((obstacles + boss) * incomeMultiplier);
}

/** Squad members lost when the runner smashes into a live obstacle: up to 35% of the squad + 1. */
export function runnerCollisionLoss(count: number, hp: number, maxHp: number): number {
  const frac = Math.max(0, Math.min(1, hp / maxHp));
  return Math.min(count - 1, Math.ceil(count * 0.35 * frac) + 1);
}
