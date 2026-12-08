import { describe, expect, it } from 'vitest';
import { fmt } from '../src/ui/format';
import { bossCoins, obstacleCoins, runnerCollisionLoss, totalCoins } from '../src/systems/economy';
import { BAND_LEN, RAMP_HEIGHT, heightAt, multiplierAt, rampStart } from '../src/systems/ramp';
import { UPGRADES, upgradeCost, incomeMultiplier } from '../src/meta/Upgrades';
import { SAVE_KEY, freshSave, loadSave, tryBuy, writeSave } from '../src/meta/SaveData';
import { LEVEL_1, levelFor } from '../src/config/levels';

const memStore = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

describe('format', () => {
  it('compacts numbers', () => {
    expect(fmt(950)).toBe('950');
    expect(fmt(1234)).toBe('1.2K');
    expect(fmt(45_600)).toBe('46K');
    expect(fmt(2_500_000)).toBe('2.5M');
  });
});

describe('economy', () => {
  it('obstacle coins grow with HP but slowly', () => {
    expect(obstacleCoins(4)).toBeGreaterThanOrEqual(1);
    expect(obstacleCoins(3000)).toBeGreaterThan(obstacleCoins(100));
    expect(obstacleCoins(3000)).toBeLessThan(60);
  });
  it('boss pays the ramp multiplier only on knockout', () => {
    expect(bossCoins(60, 5, true, 1)).toBe(300);
    expect(bossCoins(60, 10, false, 0.5)).toBe(15);
  });
  it('income multiplies the total', () => {
    expect(totalCoins(100, 300, 1.5)).toBe(600);
  });
  it('runner collisions never wipe the squad', () => {
    expect(runnerCollisionLoss(1, 100, 100)).toBe(0);
    expect(runnerCollisionLoss(20, 100, 100)).toBe(8);
    expect(runnerCollisionLoss(20, 1, 100)).toBe(2);
  });
});

describe('ramp', () => {
  const L = 400;
  it('multipliers step through the bands', () => {
    const s = rampStart(L);
    expect(multiplierAt(s - 1, L)).toBe(1);
    expect(multiplierAt(s + 1, L)).toBe(2);
    expect(multiplierAt(s + BAND_LEN + 1, L)).toBe(3);
    expect(multiplierAt(s + BAND_LEN * 3 + 1, L)).toBe(10);
    expect(multiplierAt(s + 999, L)).toBe(10);
  });
  it('height rises then plateaus', () => {
    expect(heightAt(0, L)).toBe(0);
    expect(heightAt(rampStart(L) + 999, L)).toBeCloseTo(RAMP_HEIGHT);
  });
});

describe('upgrades + save', () => {
  it('costs rise and cap', () => {
    for (const u of UPGRADES) {
      expect(u.cost(1)).toBeGreaterThan(u.cost(0));
      expect(upgradeCost(u.id, u.max)).toBeNull();
    }
    expect(incomeMultiplier(4)).toBe(2);
  });
  it('buys only when affordable', () => {
    const s = freshSave();
    expect(tryBuy(s, 'fireRate')).toBe(false);
    s.coins = 1000;
    expect(tryBuy(s, 'fireRate')).toBe(true);
    expect(s.upgrades.fireRate).toBe(1);
    expect(s.coins).toBe(950);
  });
  it('round-trips and sanitizes storage', () => {
    const store = memStore();
    const s = freshSave();
    s.coins = 123;
    s.upgrades.squad = 3;
    writeSave(s, store);
    expect(loadSave(store)).toEqual(s);
    store.setItem(SAVE_KEY, JSON.stringify({ coins: -5, level: 'x', upgrades: { startTier: 99 } }));
    const bad = loadSave(store);
    expect(bad.coins).toBe(0);
    expect(bad.sports.football.level).toBe(0);
    expect(bad.upgrades.startTier).toBe(4);
    store.setItem(SAVE_KEY, '{not json');
    expect(loadSave(store)).toEqual(freshSave());
    expect(loadSave(null)).toEqual(freshSave());
  });
});

describe('level generation', () => {
  it('is deterministic and scales HP', () => {
    expect(levelFor(3)).toEqual(levelFor(3));
    expect(levelFor(2).bossHp).toBeGreaterThan(levelFor(1).bossHp);
    expect(levelFor(1).bossHp).toBeGreaterThan(LEVEL_1.bossHp);
  });
  it('obstacle rows never share a distance with gate rows', () => {
    for (const l of [0, 1, 4].map(levelFor)) {
      for (const o of l.obstacles) {
        for (const r of l.rows) expect(Math.abs(o.at - r.at)).toBeGreaterThanOrEqual(8);
        expect(o.at).toBeLessThan(l.length);
      }
    }
  });
});
