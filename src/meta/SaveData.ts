import { UPGRADES, upgradeCost, type UpgradeId } from './Upgrades';

/** Persistent player progress (localStorage). Bump `v` and migrate if the shape changes. */
export interface SaveState {
  v: 1;
  coins: number;
  /** Index into the level sequence (0 = Level 1). */
  level: number;
  upgrades: Record<UpgradeId, number>;
}

export const SAVE_KEY = 'sports-evolution-3d:save';

type KV = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KV | null {
  try {
    return window.localStorage;
  } catch {
    return null; // private mode / disabled storage: play without saving
  }
}

export function freshSave(): SaveState {
  return { v: 1, coins: 0, level: 0, upgrades: { startTier: 0, fireRate: 0, squad: 0, income: 0 } };
}

const int = (x: unknown, lo: number, hi: number): number =>
  typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.min(hi, Math.floor(x))) : lo;

/** Loads and sanitizes the save; any corruption falls back to defaults field by field. */
export function loadSave(storage: KV | null = defaultStorage()): SaveState {
  const s = freshSave();
  if (!storage) return s;
  try {
    const raw = JSON.parse(storage.getItem(SAVE_KEY) ?? 'null') as Partial<SaveState> | null;
    if (!raw || typeof raw !== 'object') return s;
    s.coins = int(raw.coins, 0, 1e12);
    s.level = int(raw.level, 0, 9999);
    for (const u of UPGRADES) s.upgrades[u.id] = int(raw.upgrades?.[u.id], 0, u.max);
  } catch {
    /* keep defaults */
  }
  return s;
}

export function writeSave(state: SaveState, storage: KV | null = defaultStorage()): void {
  try {
    storage?.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* quota / disabled: ignore */
  }
}

/** Spend coins on an upgrade. Returns false if maxed or unaffordable. Mutates `state`. */
export function tryBuy(state: SaveState, id: UpgradeId): boolean {
  const cost = upgradeCost(id, state.upgrades[id]);
  if (cost === null || state.coins < cost) return false;
  state.coins -= cost;
  state.upgrades[id]++;
  return true;
}
