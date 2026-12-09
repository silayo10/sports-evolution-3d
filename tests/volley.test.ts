import { describe, expect, it } from 'vitest';
import { CLUSTER_X, volleyOffsets } from '../src/systems/volleyPattern';
import { readTestMode, TEST_KEY } from '../src/meta/testMode';
import { BLOCK_HALF_WIDTH } from '../src/systems/smashZone';

describe('volley bunch', () => {
  const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  it('has one offset per ball and stays inside one lane', () => {
    for (let k = 1; k <= 7; k++) {
      for (let s = 1; s < 20; s++) {
        const o = volleyOffsets(k, seeded(s));
        expect(o.length).toBe(k);
        for (const [x] of o) expect(Math.abs(x)).toBeLessThanOrEqual(CLUSTER_X);
      }
    }
    expect(CLUSTER_X).toBeLessThan(BLOCK_HALF_WIDTH);
  });
  it('is an organic bunch, taller than wide, not a grid', () => {
    const o = volleyOffsets(7, seeded(3));
    const xs = o.map(([x]) => x);
    const ys = o.map(([, y]) => y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(Math.max(...xs) - Math.min(...xs));
    expect(new Set(xs.map((x) => x.toFixed(2))).size).toBeGreaterThan(4); // no shared columns
    expect(new Set(ys.map((y) => y.toFixed(2))).size).toBe(7); // no shared rows
  });
  it('changes from throw to throw', () => {
    expect(volleyOffsets(5, seeded(1))).not.toEqual(volleyOffsets(5, seeded(2)));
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

describe('graphics auto quality', () => {
  it('steps down one level at a time below the FPS floor, never up, never below 0', async () => {
    const { nextGfx, MIN_FPS } = await import('../src/render/Quality');
    expect(nextGfx(2, MIN_FPS - 5)).toBe(1);
    expect(nextGfx(1, MIN_FPS - 5)).toBe(0);
    expect(nextGfx(0, 5)).toBe(0);
    expect(nextGfx(1, 60)).toBe(1);
  });
});

describe('per-world music', () => {
  it('is deterministic, differs between worlds, and stays in key', async () => {
    const { songFor, triad } = await import('../src/services/song');
    expect(songFor(4)).toEqual(songFor(4));
    expect(songFor(0)).not.toEqual(songFor(1));
    for (let w = 0; w < 11; w++) {
      const s = songFor(w);
      expect(s.bpm).toBeGreaterThanOrEqual(100);
      expect(s.bpm).toBeLessThanOrEqual(130);
      expect(s.bass.length).toBe(16);
      expect(s.lead.length).toBe(32);
      for (const d of s.chords) for (const m of triad(s, d)) expect(s.scale).toContain((((m - s.root) % 12) + 12) % 12);
    }
  });
});
