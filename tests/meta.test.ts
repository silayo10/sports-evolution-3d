import { describe, expect, it } from 'vitest';
import { fmt } from '../src/ui/format';
import { blockCoins, bossCoins, totalCoins, worldCoinScale, WORLD_COIN_TABLE } from '../src/systems/economy';
import { UPGRADES, upgradeCost, incomeMultiplier, powerMultiplier, POWER_COST_GROWTH, POWER_STEP } from '../src/meta/Upgrades';
import {
  SAVE_KEY, freshSave, isWorldUnlocked, legacyUpgradeRefund, loadSave, tryBuy, worldProgress, writeSave,
} from '../src/meta/SaveData';
import { applySkin, buyOrEquip, isUnlocked, unlockedIds } from '../src/meta/cosmetics';
import { BALL_SKINS } from '../src/config/cosmetics';
import { dailyFor, progressAfterRun, todayKey, type RunReport } from '../src/meta/daily';
import { SPORTS } from '../src/config/sportsConfig';

const memStore = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const ORDER = SPORTS.map((s) => s.id);

describe('format', () => {
  it('compacts numbers up to very large values', () => {
    expect(fmt(950)).toBe('950');
    expect(fmt(1234)).toBe('1.2K');
    expect(fmt(45_600)).toBe('46K');
    expect(fmt(2_500_000)).toBe('2.5M');
    expect(fmt(7.1e9)).toBe('7.1B');
    expect(fmt(3e15)).toBe('3.0Qa');
  });
});

describe('economy', () => {
  it('deeper rows and later worlds pay more', () => {
    expect(blockCoins(0, 20)).toBeGreaterThan(blockCoins(0, 0));
    expect(blockCoins(0, 0)).toBeGreaterThan(blockCoins(0, -1));
    expect(blockCoins(3, 0)).toBeGreaterThan(blockCoins(2, 0));
    expect(bossCoins(0)).toBeGreaterThan(blockCoins(0, 29));
  });
  it('coin table covers every world and keeps growing past it', () => {
    expect(WORLD_COIN_TABLE.length).toBe(SPORTS.length);
    expect(worldCoinScale(SPORTS.length)).toBeGreaterThan(worldCoinScale(SPORTS.length - 1));
  });
  it('income multiplies the total', () => {
    expect(totalCoins(400, 1.5)).toBe(600);
  });
});

describe('upgrades', () => {
  it('costs rise and cap', () => {
    for (const u of UPGRADES) {
      expect(u.cost(1)).toBeGreaterThan(u.cost(0));
      expect(upgradeCost(u.id, u.max)).toBeNull();
    }
    expect(incomeMultiplier(5)).toBeCloseTo(1.5);
  });
  it('power is the multiplicative long-game stat', () => {
    expect(powerMultiplier(10)).toBeCloseTo(Math.pow(POWER_STEP, 10));
    expect(POWER_COST_GROWTH).toBeGreaterThan(POWER_STEP); // each level costs relatively more than it gives
  });
  it('buys only when affordable', () => {
    const s = freshSave();
    expect(tryBuy(s, 'power')).toBe(false);
    s.coins = 1000;
    expect(tryBuy(s, 'power')).toBe(true);
    expect(s.upgrades.power).toBe(1);
    expect(s.coins).toBe(1000 - UPGRADES[0].cost(0));
  });
});

describe('save v3', () => {
  it('round-trips and rejects junk', () => {
    const st = memStore();
    const s = freshSave();
    s.coins = 1.5e15;
    s.gems = 42;
    s.world = 'baseball';
    s.worlds.football = { bestDepth: 1, cleared: true, runs: 12 };
    s.worlds.baseball = { bestDepth: 0.37, cleared: false, runs: 3 };
    s.upgrades.power = 17;
    writeSave(s, st);
    expect(loadSave(st)).toEqual(s);
    st.setItem(SAVE_KEY, JSON.stringify({ v: 3, gems: -4, world: '<x>', worlds: { football: { bestDepth: 7, cleared: 'yes' } } }));
    const bad = loadSave(st);
    expect(bad.gems).toBe(0);
    expect(bad.world).toBe('football');
    expect(bad.worlds.football).toEqual({ bestDepth: 1, cleared: false, runs: 0 });
    st.setItem(SAVE_KEY, '{not json');
    expect(loadSave(st)).toEqual(freshSave());
    expect(loadSave(null)).toEqual(freshSave());
  });
  it('refunds the retired Shot Clock upgrade once and keeps the rest', () => {
    const st = memStore();
    st.setItem(SAVE_KEY, JSON.stringify({ v: 3, coins: 100, upgrades: { power: 4, shotClock: 2 } }));
    const s = loadSave(st);
    expect(s.coins).toBe(100 + 60 + 84);
    expect(s.upgrades.power).toBe(4);
    expect('shotClock' in s.upgrades).toBe(false);
    writeSave(s, st);
    expect(loadSave(st).coins).toBe(s.coins);
  });
  it('migrates v2: refunds old upgrades, keeps cosmetics + settings, resets worlds', () => {
    const st = memStore();
    st.setItem(SAVE_KEY, JSON.stringify({
      v: 2, coins: 500, sport: 'golf', sports: { football: { level: 3 } },
      upgrades: { startTier: 1, fireRate: 2, squad: 1, income: 0 },
      skins: { owned: ['classic', 'gold-rush'], equipped: 'gold-rush' }, trails: { owned: ['tier'], equipped: 'tier' },
      stats: { knockouts: 4, maxTier: 5, dailiesDone: 2 }, settings: { sound: false, haptics: true },
    }));
    const s = loadSave(st);
    expect(s.v).toBe(3);
    expect(s.coins).toBe(500 + 300 + 50 + Math.round(50 * 1.45) + 70);
    expect(s.skins.equipped).toBe('gold-rush');
    expect(s.settings.sound).toBe(false);
    expect(s.stats.knockouts).toBe(4);
    expect(s.worlds).toEqual({});
    expect(s.world).toBe('football');
    expect(s.upgrades.power).toBe(0);
  });
  it('refund helper handles missing data', () => {
    expect(legacyUpgradeRefund(undefined)).toBe(0);
    expect(legacyUpgradeRefund({ startTier: 2 })).toBe(1100);
  });
  it('worlds unlock strictly in order', () => {
    const s = freshSave();
    expect(isWorldUnlocked(s, ORDER, ORDER[0])).toBe(true);
    expect(isWorldUnlocked(s, ORDER, ORDER[1])).toBe(false);
    s.worlds[ORDER[0]] = { bestDepth: 1, cleared: true, runs: 9 };
    expect(isWorldUnlocked(s, ORDER, ORDER[1])).toBe(true);
    expect(isWorldUnlocked(s, ORDER, ORDER[2])).toBe(false);
    expect(isWorldUnlocked(s, ORDER, 'not-a-sport')).toBe(false);
    expect(worldProgress(s, ORDER[5])).toEqual({ bestDepth: 0, cleared: false, runs: 0 });
  });
});

describe('cosmetics (gems)', () => {
  it('buys gem items, refuses when short, re-equips free', () => {
    const s = freshSave();
    expect(buyOrEquip(s, 'skins', 'gold-rush')).toBe(false);
    s.gems = 40;
    expect(buyOrEquip(s, 'skins', 'gold-rush')).toBe(true);
    expect(s.gems).toBe(10);
    expect(buyOrEquip(s, 'skins', 'classic')).toBe(true);
    expect(buyOrEquip(s, 'skins', 'gold-rush')).toBe(true);
    expect(s.gems).toBe(10);
  });
  it('achievement items unlock from stats only', () => {
    const s = freshSave();
    s.gems = 9999;
    expect(buyOrEquip(s, 'skins', 'diamond')).toBe(false);
    s.stats.worldsCleared = 3;
    expect(isUnlocked(s, 'skins', 'diamond')).toBe(true);
    expect(unlockedIds(s, 'skins')).toContain('diamond');
  });
  it('applySkin recolors body + decals', () => {
    const spec = SPORTS[0].tiers[0].projectile;
    const out = applySkin(spec, BALL_SKINS.find((x) => x.id === 'gold-rush'));
    expect(out.parts[0].color).toBe('#ffd23f');
    expect(applySkin(spec, BALL_SKINS[0])).toBe(spec);
  });
});

describe('daily challenge', () => {
  const run = (o: Partial<RunReport> = {}): RunReport => ({
    sportId: 'football', cleared: false, depth: 0, blocks: 0, maxTier: 1, balls: 1, gems: 0, ...o,
  });
  it('is deterministic per date, varies across dates, rewards gems', () => {
    expect(dailyFor('2026-12-08')).toEqual(dailyFor('2026-12-08'));
    const days = Array.from({ length: 30 }, (_, d) => dailyFor(`2026-01-${String(d + 1).padStart(2, '0')}`));
    expect(new Set(days.map((d) => d.text)).size).toBeGreaterThan(5);
    for (const d of days) expect(d.reward).toBeGreaterThan(0);
  });
  it('tracks single-run best vs cumulative', () => {
    const c = (kind: Parameters<typeof progressAfterRun>[0]['kind'], target: number) => ({ kind, target, reward: 1, text: '' });
    expect(progressAfterRun(c('blocks', 20), 12, run({ blocks: 7 }))).toBe(12);
    expect(progressAfterRun(c('depth', 40), 10, run({ depth: 0.456 }))).toBe(45);
    expect(progressAfterRun(c('runs', 3), 1, run())).toBe(2);
    expect(progressAfterRun(c('gems', 6), 2, run({ gems: 3 }))).toBe(5);
  });
  it('formats local dates', () => {
    expect(todayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('sports', () => {
  it('has all 11 with unique icons', () => {
    expect(SPORTS.length).toBe(11);
    expect(new Set(SPORTS.map((s) => s.icon)).size).toBe(11);
  });
});

describe('jerseys', () => {
  it('home and away are owned from the start and wear the sport colors', async () => {
    const { JERSEYS, resolveJersey } = await import('../src/config/jerseys');
    const s = freshSave();
    expect(s.jerseys).toEqual({ owned: ['home', 'away'], equipped: 'home' });
    const fb = SPORTS[0];
    const home = resolveJersey(JERSEYS[0], fb);
    expect(home.primary).toBe(fb.arena.accent);
    expect(home.pattern).toBe(fb.kit.pattern);
    const away = resolveJersey(JERSEYS[1], fb);
    expect(away.primary).toBe('#ffffff');
    expect(away.trim).toBe(fb.arena.accent);
  });
  it('buys gem jerseys, unlocks achievement jerseys from stats, persists', async () => {
    const s = freshSave();
    expect(buyOrEquip(s, 'jerseys', 'retro-hoops')).toBe(false);
    s.gems = 25;
    expect(buyOrEquip(s, 'jerseys', 'retro-hoops')).toBe(true);
    expect(s.gems).toBe(5);
    expect(s.jerseys.equipped).toBe('retro-hoops');
    expect(isUnlocked(s, 'jerseys', 'champion')).toBe(false);
    s.stats.knockouts = 3;
    expect(isUnlocked(s, 'jerseys', 'champion')).toBe(true);
    const m = new Map<string, string>();
    const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    writeSave(s, st);
    expect(loadSave(st).jerseys).toEqual(s.jerseys);
  });
  it('every jersey id is unique and every catalog color is valid', async () => {
    const { JERSEYS } = await import('../src/config/jerseys');
    expect(new Set(JERSEYS.map((j) => j.id)).size).toBe(JERSEYS.length);
    for (const j of JERSEYS) for (const c of Object.values(j.colors ?? {})) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
