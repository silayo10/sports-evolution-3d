import { describe, expect, it } from 'vitest';
import { applyCount, effectiveFireRate, gateLabel, isGood, toneOf, MAX_COUNT, MAX_FIRE_RATE } from '../src/systems/gateMath';
import { tierForXp, tierProgress, xpToNextTier, TIER_XP, MAX_TIER } from '../src/systems/evolution';
import { levelFor } from '../src/config/levels';

describe('gate math', () => {
  it('adds, subtracts, multiplies, divides', () => {
    expect(applyCount(4, 'add', 5)).toBe(9);
    expect(applyCount(4, 'add', -2)).toBe(2);
    expect(applyCount(4, 'mul', 3)).toBe(12);
    expect(applyCount(7, 'div', 2)).toBe(3);
  });
  it('never drops below 1 or above the cap', () => {
    expect(applyCount(2, 'add', -10)).toBe(1);
    expect(applyCount(1, 'div', 2)).toBe(1);
    expect(applyCount(600, 'mul', 3)).toBe(MAX_COUNT);
  });
  it('non-count gates leave the count alone', () => {
    expect(applyCount(5, 'rate', 2)).toBe(5);
    expect(applyCount(5, 'xp', 10)).toBe(5);
  });
  it('classifies good / bad', () => {
    expect(isGood('add', -1)).toBe(false);
    expect(isGood('add', 0)).toBe(true);
    expect(isGood('div', 2)).toBe(false);
    expect(toneOf('rate', 2)).toBe('rate');
    expect(toneOf('rate', -1)).toBe('bad');
  });
  it('labels', () => {
    expect(gateLabel('add', -3).main).toBe('−3');
    expect(gateLabel('mul', 2).main).toBe('×2');
    expect(gateLabel('rate', 2)).toEqual({ main: '+2', sub: 'FIRE RATE' });
  });
  it('clamps fire rate', () => {
    expect(effectiveFireRate(3, -10)).toBe(1);
    expect(effectiveFireRate(8, 30)).toBe(MAX_FIRE_RATE);
  });
});

describe('evolution', () => {
  it('maps xp to tiers', () => {
    expect(tierForXp(0)).toBe(0);
    expect(tierForXp(TIER_XP[1] - 1)).toBe(0);
    expect(tierForXp(TIER_XP[1])).toBe(1);
    expect(tierForXp(9999)).toBe(MAX_TIER);
  });
  it('reports gauge progress', () => {
    expect(tierProgress(TIER_XP[1] / 2).frac).toBeCloseTo(0.5);
    expect(tierProgress(9999)).toEqual({ tier: MAX_TIER, frac: 1 });
  });
  it('tech grants exactly one tier', () => {
    const xp = 7;
    expect(tierForXp(xp + xpToNextTier(xp))).toBe(1);
    expect(xpToNextTier(9999)).toBe(0);
  });
});

describe('levels', () => {
  const LEVELS = [0, 1, 2, 5].map(levelFor);
  it.each(LEVELS.map((l) => [l.id, l] as const))('%s rows are in order and inside the track', (_id, level) => {
    let last = 0;
    for (const row of level.rows) {
      expect(row.at).toBeGreaterThan(last);
      expect(row.at).toBeLessThan(level.length);
      last = row.at;
      const sides = row.gates.map((g) => g.side);
      expect(new Set(sides).size).toBe(sides.length);
      if (sides.includes('center')) expect(sides.length).toBe(1);
    }
  });
});

describe('gate growth caps', () => {
  it('limits how far shooting can grow a gate', async () => {
    const { maxGateValue } = await import('../src/systems/gateMath');
    expect(maxGateValue('add', -6)).toBe(-1);
    expect(maxGateValue('add', 3)).toBe(8);
    expect(maxGateValue('rate', 2)).toBe(4);
    expect(maxGateValue('mul', 2)).toBe(2);
  });
});
