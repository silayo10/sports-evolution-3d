/** Pure upgrade definitions: costs, caps and effects. */
export type UpgradeId = 'startTier' | 'fireRate' | 'squad' | 'income';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  max: number;
  /** Cost to go from `level` to `level + 1`. */
  cost(level: number): number;
  /** Short effect label at a level, e.g. "+1.5/s". */
  effect(level: number): string;
}

const START_TIER_COSTS = [300, 800, 1800, 4000];

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'startTier', name: 'Starting Tier', max: 4,
    cost: (l) => START_TIER_COSTS[l],
    effect: (l) => `Tier ${l + 1}`,
  },
  {
    id: 'fireRate', name: 'Fire Rate', max: 12,
    cost: (l) => Math.round(50 * Math.pow(1.45, l)),
    effect: (l) => `+${fireRateBonus(l)}/s`,
  },
  {
    id: 'squad', name: 'Starting Squad', max: 15,
    cost: (l) => Math.round(70 * Math.pow(1.5, l)),
    effect: (l) => `${startingSquad(l)} start`,
  },
  {
    id: 'income', name: 'Income', max: 12,
    cost: (l) => Math.round(100 * Math.pow(1.6, l)),
    effect: (l) => `×${incomeMultiplier(l).toFixed(2)}`,
  },
];

export function getUpgrade(id: UpgradeId): UpgradeDef {
  return UPGRADES.find((u) => u.id === id)!;
}

/** null when maxed. */
export function upgradeCost(id: UpgradeId, level: number): number | null {
  const u = getUpgrade(id);
  return level >= u.max ? null : u.cost(level);
}

export const fireRateBonus = (level: number): number => level * 0.5;
export const startingSquad = (level: number): number => 1 + level;
export const incomeMultiplier = (level: number): number => 1 + level * 0.25;
