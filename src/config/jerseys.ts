import type { JerseyPattern, SportConfig } from './types';
import type { Unlock } from './cosmetics';

/** A jersey design. Without `colors` it wears the current sport's team colors; without `pattern`, the sport's default. */
export interface JerseyDef {
  id: string;
  name: string;
  pattern?: JerseyPattern;
  colors?: { primary: string; secondary: string; trim: string };
  /** Team-colored kits can swap to white with team trim (an away kit). */
  away?: boolean;
  number: string;
  unlock: Unlock;
}

export const JERSEYS: JerseyDef[] = [
  { id: 'home', name: 'Home Kit', number: '10', unlock: { kind: 'free' } },
  { id: 'away', name: 'Away Kit', away: true, number: '10', unlock: { kind: 'free' } },
  { id: 'retro-hoops', name: 'Retro Hoops', pattern: 'hoops', number: '7',
    colors: { primary: '#1b2a4a', secondary: '#ffd23f', trim: '#ffd23f' }, unlock: { kind: 'gems', cost: 20 } },
  { id: 'pinstripe', name: 'Pinstripe Legend', pattern: 'pinstripes', number: '3',
    colors: { primary: '#f6f1e3', secondary: '#1b2a4a', trim: '#1b2a4a' }, unlock: { kind: 'gems', cost: 25 } },
  { id: 'sash', name: 'Sash of Glory', pattern: 'sash', number: '9',
    colors: { primary: '#ffffff', secondary: '#d62828', trim: '#d62828' }, unlock: { kind: 'gems', cost: 30 } },
  { id: 'harlequin', name: 'Harlequin Halves', pattern: 'halves', number: '11',
    colors: { primary: '#2fd46b', secondary: '#7b2cbf', trim: '#ffffff' }, unlock: { kind: 'gems', cost: 35 } },
  { id: 'neon', name: 'Neon Night', pattern: 'stripes', number: '0',
    colors: { primary: '#20232e', secondary: '#ff2bd6', trim: '#00f0ff' }, unlock: { kind: 'gems', cost: 40 } },
  { id: 'sunset', name: 'Sunset Fade', pattern: 'gradient', number: '22',
    colors: { primary: '#ff8a1f', secondary: '#7b2cbf', trim: '#ffd23f' }, unlock: { kind: 'gems', cost: 50 } },
  { id: 'rookie', name: 'Rookie Stripes', pattern: 'stripes', number: '1',
    colors: { primary: '#2f9bff', secondary: '#ffffff', trim: '#1b2a4a' },
    unlock: { kind: 'achievement', stat: 'runs', target: 10, label: 'Play 10 runs' } },
  { id: 'champion', name: 'Champion Gold', pattern: 'yoke', number: '1',
    colors: { primary: '#20232e', secondary: '#ffd23f', trim: '#ffd23f' },
    unlock: { kind: 'achievement', stat: 'knockouts', target: 3, label: 'Knock out 3 bosses' } },
  { id: 'all-star', name: 'All-Star', pattern: 'sash', number: '23',
    colors: { primary: '#1f3a93', secondary: '#ffffff', trim: '#d62828' },
    unlock: { kind: 'achievement', stat: 'dailiesDone', target: 5, label: 'Complete 5 Daily Challenges' } },
  { id: 'legend', name: 'Legend', pattern: 'gradient', number: '99',
    colors: { primary: '#20232e', secondary: '#c9a227', trim: '#ffd23f' },
    unlock: { kind: 'achievement', stat: 'worldsCleared', target: 5, label: 'Clear 5 worlds' } },
];

export interface ResolvedJersey {
  pattern: JerseyPattern;
  primary: string;
  secondary: string;
  trim: string;
  /** Shorts color. */
  shorts: string;
  number: string;
}

/** Concrete colors/pattern for a jersey worn in a sport (team kits pick up the sport's colors). Pure. */
export function resolveJersey(j: JerseyDef, sport: Pick<SportConfig, 'arena' | 'kit'>): ResolvedJersey {
  const pattern = j.pattern ?? sport.kit.pattern;
  if (j.colors) return { pattern, ...j.colors, shorts: j.colors.primary, number: j.number };
  const team = sport.arena.accent;
  const alt = sport.arena.accent2;
  if (j.away) return { pattern, primary: '#ffffff', secondary: team, trim: team, shorts: '#ffffff', number: j.number };
  const second = alt.toLowerCase() === team.toLowerCase() ? '#ffffff' : alt;
  return { pattern, primary: team, secondary: second, trim: second, shorts: team, number: j.number };
}
