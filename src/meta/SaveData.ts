import { UPGRADES, upgradeCost, type UpgradeId } from './Upgrades';
import type { StatKey } from '../config/cosmetics';

export interface WorldProgress {
  /** Best 0..1 depth reached in the smash zone (1 = reached the boss). */
  bestDepth: number;
  cleared: boolean;
  runs: number;
  /** This world's own wallet: coins earned here are spent here. */
  coins: number;
  /** This world's own upgrade levels: every world starts again from 0. */
  upgrades: Record<UpgradeId, number>;
}

export interface DailyState {
  /** YYYY-MM-DD the challenge belongs to. */
  date: string;
  progress: number;
  claimed: boolean;
}

/**
 * Persistent player progress (localStorage).
 * v4: worlds unlock in order (one per sport); each world has its OWN coins + upgrade levels (a fresh climb every
 * world); gems, cosmetics, stats and settings are shared.
 * v3 saves migrate: the shared coins + upgrades move into the selected world. v1/v2: upgrade spending is refunded
 * as coins in the first world; cosmetics and settings carry over.
 */
export interface SaveState {
  v: 4;
  gems: number;
  /** Selected world (sport id). */
  world: string;
  worlds: Record<string, WorldProgress>;
  skins: { owned: string[]; equipped: string };
  trails: { owned: string[]; equipped: string };
  jerseys: { owned: string[]; equipped: string };
  stats: Record<StatKey, number>;
  daily: DailyState;
  /** gfx: graphics level 0..2 (render/Quality.ts); auto-lowered on slow devices and remembered. */
  settings: { sound: boolean; haptics: boolean; gfx: number };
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

export const STAT_KEYS: StatKey[] = ['knockouts', 'worldsCleared', 'maxTier', 'bestBalls', 'blocksBroken', 'dailiesDone', 'runs'];

export function freshSave(): SaveState {
  return {
    v: 4,
    gems: 0,
    world: 'football',
    worlds: {},
    skins: { owned: ['classic'], equipped: 'classic' },
    trails: { owned: ['tier'], equipped: 'tier' },
    jerseys: { owned: ['home', 'away'], equipped: 'home' },
    stats: { knockouts: 0, worldsCleared: 0, maxTier: 1, bestBalls: 1, blocksBroken: 0, dailiesDone: 0, runs: 0 },
    daily: { date: '', progress: 0, claimed: false },
    settings: { sound: true, haptics: true, gfx: 2 },
  };
}

const num = (x: unknown, lo: number, hi: number): number =>
  typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : lo;
const int = (x: unknown, lo: number, hi: number): number => Math.floor(num(x, lo, hi));
const ID = /^[a-z0-9-]{1,40}$/;
const ids = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string' && ID.test(v)) : []);

/** Coins the player spent on v1/v2 upgrades (those upgrades no longer exist). */
export function legacyUpgradeRefund(up: Record<string, unknown> | undefined): number {
  if (!up) return 0;
  const sum = (n: number, cost: (l: number) => number) => {
    let t = 0;
    for (let l = 0; l < n; l++) t += cost(l);
    return t;
  };
  const START_TIER = [300, 800, 1800, 4000];
  return Math.round(
    sum(int(up.startTier, 0, 4), (l) => START_TIER[l])
    + sum(int(up.fireRate, 0, 12), (l) => 50 * Math.pow(1.45, l))
    + sum(int(up.squad, 0, 15), (l) => 70 * Math.pow(1.5, l))
    + sum(int(up.income, 0, 12), (l) => 100 * Math.pow(1.6, l)),
  );
}

/** Coins spent on the retired v3 Shot Clock upgrade (the shot clock was removed; the run ends on a crash). */
export function shotClockRefund(level: unknown): number {
  let t = 0;
  for (let l = 0; l < int(level, 0, 12); l++) t += Math.round(60 * Math.pow(1.4, l));
  return t;
}

export const freshUpgrades = (): Record<UpgradeId, number> =>
  Object.fromEntries(UPGRADES.map((u) => [u.id, 0])) as Record<UpgradeId, number>;

export const freshWorld = (): WorldProgress => ({ bestDepth: 0, cleared: false, runs: 0, coins: 0, upgrades: freshUpgrades() });

/** Read-only view of a world's progress (a fresh one if never played). */
export function worldProgress(s: SaveState, sportId: string): WorldProgress {
  return s.worlds[sportId] ?? freshWorld();
}

/** A world's progress record for writing (created on first use). */
export function worldEntry(s: SaveState, sportId: string): WorldProgress {
  return (s.worlds[sportId] ??= freshWorld());
}

/** Worlds unlock strictly in order: world i needs world i−1 cleared. */
export function isWorldUnlocked(s: SaveState, order: string[], sportId: string): boolean {
  const i = order.indexOf(sportId);
  if (i <= 0) return i === 0;
  return worldProgress(s, order[i - 1]).cleared;
}

/** Loads and sanitizes the save; any corruption falls back to defaults field by field. */
export function loadSave(storage: KV | null = defaultStorage()): SaveState {
  const s = freshSave();
  if (!storage) return s;
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = JSON.parse(storage.getItem(SAVE_KEY) ?? 'null') as any;
    if (!raw || typeof raw !== 'object') return s;
    for (const k of ['skins', 'trails', 'jerseys'] as const) {
      const owned = new Set([...s[k].owned, ...ids(raw[k]?.owned)]);
      s[k].owned = [...owned];
      const eq = raw[k]?.equipped;
      if (typeof eq === 'string' && owned.has(eq)) s[k].equipped = eq;
    }
    for (const k of ['sound', 'haptics'] as const) {
      if (typeof raw.settings?.[k] === 'boolean') s.settings[k] = raw.settings[k];
    }
    if (raw.settings?.gfx !== undefined) s.settings.gfx = int(raw.settings.gfx, 0, 2);
    if (raw.v !== 3 && raw.v !== 4) {
      // v1/v2: different game structure. Refund upgrades into World 1, keep cosmetics/settings and comparable stats.
      worldEntry(s, s.world).coins = num(raw.coins, 0, 1e300) + legacyUpgradeRefund(raw.upgrades);
      s.stats.knockouts = int(raw.stats?.knockouts, 0, 1e9);
      s.stats.maxTier = Math.max(1, int(raw.stats?.maxTier, 0, 5));
      s.stats.dailiesDone = int(raw.stats?.dailiesDone, 0, 1e9);
      return s;
    }
    s.gems = int(raw.gems, 0, 1e12);
    if (typeof raw.world === 'string' && ID.test(raw.world)) s.world = raw.world;
    const readUpgrades = (src: unknown): Record<UpgradeId, number> => {
      const up = freshUpgrades();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      for (const u of UPGRADES) up[u.id] = int((src as any)?.[u.id], 0, u.max);
      return up;
    };
    if (raw.worlds && typeof raw.worlds === 'object') {
      for (const [id, p] of Object.entries(raw.worlds as Record<string, Partial<WorldProgress>>)) {
        if (!ID.test(id)) continue;
        s.worlds[id] = {
          bestDepth: num(p?.bestDepth, 0, 1), cleared: p?.cleared === true, runs: int(p?.runs, 0, 1e9),
          coins: num(p?.coins, 0, 1e300), upgrades: readUpgrades(p?.upgrades),
        };
      }
    }
    if (raw.v === 3) {
      // v3 had one shared wallet + upgrade set: it moves into the world the player had selected (their frontier).
      // The retired Shot Clock upgrade is refunded there too.
      const w = worldEntry(s, s.world);
      w.coins = num(raw.coins, 0, 1e300) + shotClockRefund(raw.upgrades?.shotClock);
      w.upgrades = readUpgrades(raw.upgrades);
    }
    for (const k of STAT_KEYS) s.stats[k] = Math.max(s.stats[k], int(raw.stats?.[k], 0, 1e12));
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

/**
 * Spend a world's coins on that world's upgrade (`worldIndex` sets the price scale). Returns false if maxed or
 * unaffordable. Mutates `state`.
 */
export function tryBuy(state: SaveState, worldId: string, id: UpgradeId, worldIndex = 0): boolean {
  const w = worldEntry(state, worldId);
  const cost = upgradeCost(id, w.upgrades[id], worldIndex);
  if (cost === null || w.coins < cost) return false;
  w.coins -= cost;
  w.upgrades[id]++;
  return true;
}
