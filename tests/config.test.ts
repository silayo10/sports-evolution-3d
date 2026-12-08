import { describe, expect, it } from 'vitest';
import { SPORTS } from '../src/config/sportsConfig';
import { validateSport } from '../src/config/validate';
import { football } from '../src/config/sports/football';

describe('sports config', () => {
  it.each(SPORTS.map((s) => [s.id, s] as const))('%s passes schema validation', (_id, sport) => {
    expect(validateSport(sport)).toEqual([]);
  });

  it('sport ids are unique', () => {
    const ids = SPORTS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('catches a broken config', () => {
    const broken = structuredClone(football);
    broken.tiers[2].damage = 0;
    broken.tiers[0].projectile.parts[0].size = [1, 2];
    broken.arena.turf = 'green';
    const errors = validateSport(broken);
    expect(errors.some((e) => e.includes('stats must be > 0'))).toBe(true);
    expect(errors.some((e) => e.includes('sphere needs 1'))).toBe(true);
    expect(errors.some((e) => e.includes('arena.turf'))).toBe(true);
  });
});
