/** Cumulative XP needed to reach each tier (index 0 = Tier 1). */
export const TIER_XP = [0, 20, 50, 95, 155] as const;
export const MAX_TIER = TIER_XP.length - 1;

export function tierForXp(xp: number): number {
  let t = 0;
  for (let i = 0; i < TIER_XP.length; i++) if (xp >= TIER_XP[i]) t = i;
  return t;
}

/** Fill fraction of the gauge toward the next tier (1 when maxed). */
export function tierProgress(xp: number): { tier: number; frac: number } {
  const tier = tierForXp(xp);
  if (tier >= MAX_TIER) return { tier, frac: 1 };
  const lo = TIER_XP[tier];
  const hi = TIER_XP[tier + 1];
  return { tier, frac: (xp - lo) / (hi - lo) };
}

/** XP a "+1 Tech" gate grants: exactly enough to reach the next tier (0 if maxed). */
export function xpToNextTier(xp: number): number {
  const tier = tierForXp(xp);
  return tier >= MAX_TIER ? 0 : TIER_XP[tier + 1] - xp;
}
