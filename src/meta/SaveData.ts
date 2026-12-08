import { UPGRADES, upgradeCost, type UpgradeId } from './Upgrades';
import type { StatKey } from '../config/cosmetics';

export interface SportProgress {
  /** Index into that sport's level sequence (0 = Level 1). */
  level: number;
}

export interface DailyState {
  /** YYYY-MM-DD the challenge belongs to. */
  date: string;
  progress: number;
  claimed: boolean;
}

/**
 * Persistent player progress (localStorage).
 * v2: per-sport levels, cosmetics, lifetime stats, daily challenge. v1 saves migrate on load.
 */
export interface SaveState {
  v: 2;
  coins: number;
  /** Selected sport id. */
  sport: string;
  sports: Record<string, SportProgress>;
  /** Upgrades are shared by every sport. */
  upgrades: Record<UpgradeId, number>;
  skins: { owned: string[]; equipped: string };
  trails: { owned: string[]; equipped: string };
  stats: Record<StatKey, number>;
  daily: DailyState;
  settings: { sound: boolean; haptics: boolean };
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

export const STAT_KEYS: StatKey[] = ['knockouts', 'x10Knockouts', 'maxTier', 'bestSquad', 'maxLevel', 'dailiesDone', 'sportsWon'];

export function freshSave(): SaveState {
  return {
    v: 2,
    coins: 0,
    sport: 'football',
    sports: {},
    upgrades: { startTier: 0, fireRate: 0, squad: 0, income: 0 },
    skins: { owned: ['classic'], equipped: 'classic' },
    trails: { owned: ['tier'], equipped: 'tier' },
    stats: { knockouts: 0, x10Knockouts: 0, maxTier: 1, bestSquad: 1, maxLevel: 0, dailiesDone: 0, sportsWon: 0 },
    daily: { date: '', progress: 0, claimed: false },
    settings: { sound: true, haptics: true },
  };
}

const int = (x: unknown, lo: number, hi: number): number =>
  typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.min(hi, Math.floor(x))) : lo;
const ID = /^[a-z0-9-]{1,40}$/;
const ids = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string' && ID.test(v)) : []);

/** Current level index for a sport. */
export function sportLevel(s: SaveState, sportId: string): number {
  return s.sports[sportId]?.level ?? 0;
}

/** Loads and sanitizes the save; any corruption falls back to defaults field by field. */
export function loadSave(storage: KV | null = defaultStorage()): SaveState {
  const s = freshSave();
  if (!storage) return s;
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = JSON.parse(storage.getItem(SAVE_KEY) ?? 'null') as any;
    if (!raw || typeof raw !== 'object') return s;
    s.coins = int(raw.coins, 0, 1e12);
    for (const u of UPGRADES) s.upgrades[u.id] = int(raw.upgrades?.[u.id], 0, u.max);
    if (raw.v === 1 || raw.v === undefined) {
      // v1 had a single global level, which was always Football.
      s.sports.football = { level: int(raw.level, 0, 9999) };
      return s;
    }
    if (typeof raw.sport === 'string' && ID.test(raw.sport)) s.sport = raw.sport;
    if (raw.sports && typeof raw.sports === 'object') {
      for (const [id, p] of Object.entries(raw.sports as Record<string, { level?: unknown }>)) {
        if (ID.test(id)) s.sports[id] = { level: int(p?.level, 0, 9999) };
      }
    }
    for (const k of ['skins', 'trails'] as const) {
      const owned = new Set([...s[k].owned, ...ids(raw[k]?.owned)]);
      s[k].owned = [...owned];
      const eq = raw[k]?.equipped;
      if (typeof eq === 'string' && owned.has(eq)) s[k].equipped = eq;
    }
    for (const k of STAT_KEYS) s.stats[k] = Math.max(s.stats[k], int(raw.stats?.[k], 0, 1e9));
    for (const k of ['sound', 'haptics'] as const) {
      if (typeof raw.settings?.[k] === 'boolean') s.settings[k] = raw.settings[k];
    }
    if (raw.daily && typeof raw.daily.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.daily.date)) {
      s.daily = { date: raw.daily.date, progress: int(raw.daily.progress, 0, 1e9), claimed: raw.daily.claimed === true };
    }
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
