import type { SportConfig } from './types';
import { football } from './sports/football';

export type { SportConfig, TierConfig, ModelSpec, ModelPart, ArenaTheme } from './types';

/**
 * Registry of every sport. Add a new sport by creating `sports/<id>.ts`
 * and appending it here — the selector and all systems pick it up automatically.
 * (Phase 4 adds the other 10 sports.)
 */
export const SPORTS: SportConfig[] = [football];

export function getSport(id: string): SportConfig {
  const s = SPORTS.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown sport: ${id}`);
  return s;
}

export const DEFAULT_SPORT_ID = 'football';
