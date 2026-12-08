import type { SportConfig } from './types';
import { football } from './sports/football';
import { baseball } from './sports/baseball';
import { basketball } from './sports/basketball';
import { golf } from './sports/golf';
import { soccer } from './sports/soccer';
import { tennis } from './sports/tennis';
import { iceHockey } from './sports/iceHockey';
import { lacrosse } from './sports/lacrosse';
import { rugby } from './sports/rugby';
import { fieldHockey } from './sports/fieldHockey';
import { volleyball } from './sports/volleyball';

export type { SportConfig, TierConfig, ModelSpec, ModelPart, ArenaTheme } from './types';

/**
 * Registry of every sport. Add a new sport by creating `sports/<id>.ts`
 * and appending it here — the selector and all systems pick it up automatically.
 */
export const SPORTS: SportConfig[] = [
  football, baseball, basketball, golf, soccer, tennis,
  iceHockey, lacrosse, rugby, fieldHockey, volleyball,
];

export function getSport(id: string): SportConfig {
  const s = SPORTS.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown sport: ${id}`);
  return s;
}

export const DEFAULT_SPORT_ID = 'football';
