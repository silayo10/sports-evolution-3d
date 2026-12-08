import { describe, expect, it } from 'vitest';
import { SAVE_KEY, freshSave, loadSave, sportLevel, writeSave } from '../src/meta/SaveData';
import { applySkin, buyOrEquip, isUnlocked, unlockedIds } from '../src/meta/cosmetics';
import { BALL_SKINS } from '../src/config/cosmetics';
import { dailyFor, progressAfterRun, todayKey, type RunReport } from '../src/meta/daily';
import { SPORTS } from '../src/config/sportsConfig';
import { TIER_DPS } from '../src/config/sports/parts';

const memStore = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('save v2', () => {
  it('migrates a v1 save into per-sport progress', () => {
    const st = memStore();
    st.setItem(SAVE_KEY, JSON.stringify({ v: 1, coins: 500, level: 3, upgrades: { fireRate: 2 } }));
    const s = loadSave(st);
    expect(s.v).toBe(2);
    expect(s.coins).toBe(500);
    expect(sportLevel(s, 'football')).toBe(3);
    expect(sportLevel(s, 'golf')).toBe(0);
    expect(s.upgrades.fireRate).toBe(2);
  });
  it('round-trips and rejects junk', () => {
    const st = memStore();
    const s = freshSave();
    s.sport = 'tennis';
    s.sports.tennis = { level: 2 };
    s.skins.owned.push('gold-rush');
    s.skins.equipped = 'gold-rush';
    s.stats.knockouts = 4;
    writeSave(s, st);
    expect(loadSave(st)).toEqual(s);
    st.setItem(SAVE_KEY, JSON.stringify({ v: 2, sport: '<script>', skins: { owned: ['ok', 5, '../x'], equipped: 'nope' }, stats: { maxTier: -3 } }));
    const bad = loadSave(st);
    expect(bad.sport).toBe('football');
    expect(bad.skins.owned).toEqual(['classic', 'ok']);
    expect(bad.skins.equipped).toBe('classic');
    expect(bad.stats.maxTier).toBe(1);
  });
});

describe('cosmetics', () => {
  it('buys coin items, refuses when broke, equips owned', () => {
    const s = freshSave();
    expect(buyOrEquip(s, 'skins', 'gold-rush')).toBe(false);
    s.coins = 700;
    expect(buyOrEquip(s, 'skins', 'gold-rush')).toBe(true);
    expect(s.coins).toBe(100);
    expect(s.skins.equipped).toBe('gold-rush');
    expect(buyOrEquip(s, 'skins', 'classic')).toBe(true);
    expect(buyOrEquip(s, 'skins', 'gold-rush')).toBe(true);
    expect(s.coins).toBe(100); // already owned: free re-equip
  });
  it('achievement items unlock from stats, never for coins', () => {
    const s = freshSave();
    s.coins = 99999;
    expect(buyOrEquip(s, 'skins', 'diamond')).toBe(false);
    s.stats.x10Knockouts = 1;
    expect(isUnlocked(s, 'skins', 'diamond')).toBe(true);
    expect(unlockedIds(s, 'skins')).toContain('diamond');
    expect(buyOrEquip(s, 'skins', 'diamond')).toBe(true);
    expect(s.coins).toBe(99999);
  });
  it('applySkin recolors body + decals, keeps glowing parts and shape', () => {
    const spec = SPORTS[0].tiers[0].projectile;
    const gold = BALL_SKINS.find((x) => x.id === 'gold-rush')!;
    const out = applySkin(spec, gold);
    expect(out.parts.length).toBe(spec.parts.length);
    expect(out.parts[0].color).toBe('#ffd23f');
    expect(out.parts[1].color).toBe('#ffffff');
    expect(applySkin(spec, BALL_SKINS[0])).toBe(spec);
  });
});

describe('daily challenge', () => {
  const sports = SPORTS.map((s) => [s.id, s.name] as [string, string]);
  const run = (o: Partial<RunReport> = {}): RunReport => ({
    sportId: 'football', knockout: false, multiplier: 1, obstaclesShot: 0, maxTier: 1, squad: 1, coins: 0, ...o,
  });
  it('is deterministic per date and varies across dates', () => {
    expect(dailyFor('2026-12-08', sports)).toEqual(dailyFor('2026-12-08', sports));
    const texts = new Set(Array.from({ length: 30 }, (_, d) => dailyFor(`2026-01-${String(d + 1).padStart(2, '0')}`, sports).text));
    expect(texts.size).toBeGreaterThan(5);
  });
  it('tracks single-run best vs cumulative', () => {
    expect(progressAfterRun({ kind: 'obstacles', target: 14, reward: 1, text: '' }, 9, run({ obstaclesShot: 7 }))).toBe(9);
    expect(progressAfterRun({ kind: 'knockouts', target: 2, reward: 1, text: '' }, 1, run({ knockout: true }))).toBe(2);
    expect(progressAfterRun({ kind: 'multiplier', target: 5, reward: 1, text: '' }, 0, run({ knockout: true, multiplier: 3 }))).toBe(0);
    expect(progressAfterRun({ kind: 'sport', target: 1, sportId: 'golf', reward: 1, text: '' }, 0, run({ knockout: true, sportId: 'golf' }))).toBe(1);
  });
  it('formats local dates', () => {
    expect(todayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('sport balance', () => {
  it('every sport hits the shared DPS curve within rounding', () => {
    for (const s of SPORTS) {
      s.tiers.forEach((t, i) => {
        const dps = t.damage * t.fireRate;
        expect(dps / TIER_DPS[i], `${s.id} tier ${i + 1}`).toBeGreaterThan(0.6);
        expect(dps / TIER_DPS[i], `${s.id} tier ${i + 1}`).toBeLessThan(1.5);
      });
    }
  });
  it('has all 11 sports with unique icons', () => {
    expect(SPORTS.length).toBe(11);
    expect(new Set(SPORTS.map((s) => s.icon)).size).toBe(11);
  });
});
