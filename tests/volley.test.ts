import { describe, expect, it } from 'vitest';
import { COLUMN_X, volleyOffsets } from '../src/systems/volleyPattern';
import { readTestMode, TEST_KEY } from '../src/meta/testMode';
import { BLOCK_HALF_WIDTH } from '../src/systems/smashZone';

describe('volley pile', () => {
  it('has one offset per ball and stays inside one lane', () => {
    for (let k = 1; k <= 7; k++) {
      const o = volleyOffsets(k);
      expect(o.length).toBe(k);
      for (const [x] of o) expect(Math.abs(x)).toBeLessThanOrEqual(COLUMN_X);
      expect(COLUMN_X).toBeLessThan(BLOCK_HALF_WIDTH);
    }
  });
  it('grows upward, centred on the hand', () => {
    const o = volleyOffsets(7);
    const ys = o.map(([, y]) => y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(1.2); // a tall pile, not a wide fan
    expect(Math.max(...ys) + Math.min(...ys)).toBeCloseTo(0);
    expect(new Set(o.map((p) => p.join())).size).toBe(7); // no two balls in the same spot
  });
});

describe('test mode switch', () => {
  const store = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  };
  it('turns on with ?test, is remembered, and turns off with ?test=0', () => {
    const s = store();
    expect(readTestMode('', s)).toBe(false);
    expect(readTestMode('?test', s)).toBe(true);
    expect(s.getItem(TEST_KEY)).toBe('1');
    expect(readTestMode('', s)).toBe(true);
    expect(readTestMode('?test=0', s)).toBe(false);
    expect(readTestMode('', s)).toBe(false);
  });
});
