import { describe, expect, it } from 'vitest';
import { boardFor } from '../src/config/worlds';
import { SPORTS } from '../src/config/sportsConfig';
import { TARGET_RUNS, freshLevels, simulateCampaign, simulateRun } from '../src/sim/progression';
import { WORLD_COIN_TABLE } from '../src/systems/economy';
import {
  HIT_LOSS, LANES, RUNWAY_SPEED, SLAM_LOSS, ZONE_ROWS, ZONE_SPEED, arrivalTime, ballsAfterHit, bossHp, depthFraction, rowAt, rowContact, rowHp, ZONE_START, ZONE_LEN,
} from '../src/systems/smashZone';

/**
 * Locks in "slow" progression. If this fails after a balance change, re-run calibrateCoinTable()
 * (see CLAUDE.md) and paste the new WORLD_COIN_TABLE — don't just widen these ranges.
 */
describe('progression pacing (simulator)', () => {
  const noAds = simulateCampaign(SPORTS.length, 1);
  const ads = simulateCampaign(SPORTS.length, 2);

  it('has a calibrated coin scale for every world', () => {
    expect(WORLD_COIN_TABLE.length).toBe(SPORTS.length);
  });

  it.each(noAds.map((w) => [w.world + 1, w] as const))('World %i takes about the target number of runs', (_n, w) => {
    expect(w.runs).toBeGreaterThanOrEqual(TARGET_RUNS(w.world) - 2);
    expect(w.runs).toBeLessThanOrEqual(TARGET_RUNS(w.world) + 3);
  });

  it('worlds open around a quarter to half depth, never at the boss', () => {
    for (const w of noAds) {
      expect(w.depths[0]).toBeGreaterThanOrEqual(15);
      expect(w.depths[0]).toBeLessThanOrEqual(60);
    }
  });

  it('a fresh player reaches roughly a third of World 1', () => {
    const r = simulateRun(boardFor(0), freshLevels());
    expect(r.depth).toBeGreaterThan(0.2);
    expect(r.depth).toBeLessThan(0.45);
    expect(r.cleared).toBe(false);
  });

  it('watching 2× coin ads cuts the grind roughly in half', () => {
    const total = (xs: typeof noAds) => xs.reduce((a, w) => a + w.runs, 0);
    const ratio = total(ads) / total(noAds);
    expect(ratio).toBeGreaterThan(0.4);
    expect(ratio).toBeLessThan(0.7);
  });
});

describe('boards', () => {
  it('are deterministic and get harder every world', () => {
    expect(boardFor(2)).toEqual(boardFor(2));
    for (let w = 1; w < SPORTS.length; w++) {
      expect(rowHp(w, 0)).toBeGreaterThan(rowHp(w - 1, 0));
      expect(bossHp(w)).toBeGreaterThan(bossHp(w - 1));
    }
  });
  it('has a full zone with lane-aligned blocks and gems deep in', () => {
    const b = boardFor(0);
    const zone = b.blockRows.filter((r) => r.row >= 0);
    expect(zone.length).toBe(ZONE_ROWS);
    for (const r of zone) for (const blk of r.blocks) expect(LANES).toContain(blk.x as (typeof LANES)[number]);
    expect(zone.slice(0, 10).some((r) => r.blocks.some((x) => x.gem))).toBe(false);
    expect(zone.slice(-10).some((r) => r.blocks.some((x) => x.gem))).toBe(true);
  });
  it('depth fraction maps the zone to 0..1', () => {
    expect(depthFraction(ZONE_START - 5)).toBe(0);
    expect(depthFraction(ZONE_START + ZONE_LEN / 2)).toBeCloseTo(0.5);
    expect(depthFraction(ZONE_START + ZONE_LEN + 50)).toBe(1);
  });
});

describe('no-stop smash zone', () => {
  it('times the run: runway speed up to the zone, zone speed inside it', () => {
    expect(arrivalTime(170, 180)).toBeCloseTo(10 / RUNWAY_SPEED);
    expect(arrivalTime(170, 192)).toBeCloseTo(10 / RUNWAY_SPEED + 12 / ZONE_SPEED);
  });
  it('touches a row just before its blocks', () => {
    expect(rowContact(0)).toBeLessThan(rowAt(0));
    expect(rowContact(1) - rowContact(0)).toBeCloseTo(rowAt(1) - rowAt(0));
  });
  it('every world is a fresh climb: a fresh hero crashes early, a strong one reaches and beats the boss', () => {
    for (let w = 0; w < SPORTS.length; w++) {
      const fresh = simulateRun(boardFor(w), freshLevels());
      expect(fresh.cleared).toBe(false);
      expect(fresh.depth).toBeGreaterThan(0.15);
      expect(fresh.depth).toBeLessThan(0.45);
    }
    const strong = simulateRun(boardFor(0), { ...freshLevels(), power: 60 });
    expect(strong.depth).toBe(1);
    expect(strong.cleared).toBe(true);
  });
});

describe('balls are life', () => {
  it('a hit knocks off half the stack (at least one)', () => {
    expect(ballsAfterHit(10, HIT_LOSS, true)).toBe(5);
    expect(ballsAfterHit(3, HIT_LOSS, true)).toBe(1);
    expect(ballsAfterHit(2, HIT_LOSS, true)).toBe(1);
    expect(ballsAfterHit(40, SLAM_LOSS, true)).toBe(30);
    expect(ballsAfterHit(2, SLAM_LOSS, true)).toBe(1);
  });
  it('the last ball is a knockout in the zone, never on the runway', () => {
    expect(ballsAfterHit(1, HIT_LOSS, true)).toBe(0);
    expect(ballsAfterHit(1, HIT_LOSS, false)).toBe(1);
    expect(ballsAfterHit(5, HIT_LOSS, false)).toBe(2);
  });
});
