import { worldHpScale } from '../systems/smashZone';
/** Pure upgrade definitions: costs, caps and effects. Tuned with src/sim/progression.ts. */
export type UpgradeId = 'power' | 'fireRate' | 'multishot' | 'income' | 'startTier';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  max: number;
  /** Cost to go from `level` to `level + 1`. */
  cost(level: number): number;
  /** Short effect label at a level, e.g. "+30%". */
  effect(level: number): string;
}

const START_TIER_COSTS = [2500, 9000, 30000, 90000];
export const POWER_COST = 20;
/** Power: ×1.10 damage per level for ×1.15 cost — the long-game sink the per-world coin table is tuned against. */
export const POWER_STEP = 1.1;
export const POWER_COST_GROWTH = 1.15;
const fmtMult = (m: number) => (m < 10 ? m.toFixed(2) : m < 1000 ? m.toFixed(0) : `${(m / 1000).toFixed(1)}K`);
const exp = (base: number, growth: number) => (l: number) => Math.round(base * Math.pow(growth, l));

export const UPGRADES: UpgradeDef[] = [
  // Power is the long-game stat: multiplicative effect, cost growing a bit slower than world difficulty.
  { id: 'power', name: 'Power', max: 999, cost: exp(POWER_COST, POWER_COST_GROWTH), effect: (l) => `×${fmtMult(powerMultiplier(l))}` },
  { id: 'fireRate', name: 'Fire Rate', max: 20, cost: exp(40, 1.3), effect: (l) => `+${fireRateBonus(l).toFixed(2)}/s` },
  { id: 'multishot', name: 'Multishot', max: 6, cost: exp(150, 2.2), effect: (l) => `${startingBalls(l)} ball${l ? 's' : ''}` },
  { id: 'income', name: 'Income', max: 20, cost: exp(100, 1.4), effect: (l) => `×${incomeMultiplier(l).toFixed(1)}` },
  { id: 'startTier', name: 'Starting Tier', max: 4, cost: (l) => START_TIER_COSTS[l], effect: (l) => `Tier ${l + 1}` },
];

export function getUpgrade(id: UpgradeId): UpgradeDef {
  return UPGRADES.find((u) => u.id === id)!;
}

/**
 * Price and payout scale of a world (0-based). Every world has its own wallet, so this is purely the "bigger numbers
 * every world" feel: upgrade prices and coin payouts both grow ×WORLD_HP_SCALE per world, like block HP.
 */
export function worldPriceScale(world: number): number {
  return worldHpScale(world);
}

/** Cost of the next level in a world (default World 1); null when maxed. */
export function upgradeCost(id: UpgradeId, level: number, world = 0): number | null {
  const u = getUpgrade(id);
  return level >= u.max ? null : u.cost(level) * worldPriceScale(world);
}

export const powerMultiplier = (level: number): number => Math.pow(POWER_STEP, level);
export const fireRateBonus = (level: number): number => level * 0.25;
export const startingBalls = (level: number): number => 1 + level;
export const incomeMultiplier = (level: number): number => 1 + level * 0.1;
