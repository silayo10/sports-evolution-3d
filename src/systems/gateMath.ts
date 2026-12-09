/**
 * Pure gate rules — no Three.js here so they are unit-testable.
 *
 *  add  (signed)  balls per throw ± value       shoot it: +1 per 3 hits, max +5 (red gates can flip blue)
 *  mul            balls per throw × value       projectiles passing through SPLIT into `value` copies
 *  div            balls per throw ÷ value       absorbs projectiles
 *  power (signed) damage ± value %              shoot it: +5% per 6 hits, max +25
 *  rate (signed)  fire rate ± value shots/sec   shoot it: +1 per 12 hits, max +2
 *  xp             evolution XP + value          shoot it: +1 per 2 hits, max +10
 *  tech           +1 evolution tier             shoot it down (hp) to trigger remotely
 */
export type GateOp = 'add' | 'mul' | 'div' | 'rate' | 'power' | 'xp' | 'tech';
export type GateSide = 'left' | 'right' | 'center';

export interface GateDef {
  op: GateOp;
  value: number;
  side: GateSide;
  /** Tech gates: projectile hits needed to trigger remotely. */
  hp?: number;
}

export type GateTone = 'good' | 'bad' | 'rate' | 'power' | 'xp' | 'tech';

/** Cap on balls per throw (more than the fan shows folds into damage). */
export const MAX_COUNT = 60;
export const MAX_GATE_VALUE = 99;
export const MAX_FIRE_RATE = 14;

export const TONE_COLORS: Record<GateTone, string> = {
  good: '#2f9bff',
  bad: '#ff3b3b',
  rate: '#2fd46b',
  power: '#ff8a1f',
  xp: '#ffc21a',
  tech: '#a24bff',
};

export function applyCount(count: number, op: GateOp, value: number): number {
  let next = count;
  if (op === 'add') next = count + value;
  else if (op === 'mul') next = count * value;
  else if (op === 'div') next = Math.floor(count / value);
  return Math.max(1, Math.min(MAX_COUNT, next));
}

export function isGood(op: GateOp, value: number): boolean {
  if (op === 'div') return false;
  if (op === 'add' || op === 'rate' || op === 'power') return value >= 0;
  return true;
}

export function toneOf(op: GateOp, value: number): GateTone {
  if (!isGood(op, value)) return 'bad';
  if (op === 'rate') return 'rate';
  if (op === 'power') return 'power';
  if (op === 'xp') return 'xp';
  if (op === 'tech') return 'tech';
  return 'good';
}

/** Projectile hits needed to grow this gate's value by 1 (0 = not growable). */
export function hitsPerStep(op: GateOp): number {
  if (op === 'add') return 3;
  if (op === 'xp') return 2;
  if (op === 'rate') return 12;
  if (op === 'power') return 6;
  return 0;
}

/** How much one growth step adds to the gate's value. */
export function stepSize(op: GateOp): number {
  return op === 'power' ? 5 : 1;
}

/** How far shooting can grow a gate above its starting value. */
export const GROWTH_CAP: Partial<Record<GateOp, number>> = { add: 5, xp: 10, rate: 2, power: 25 };

/** Highest value a gate that started at `start` can be shot up to. */
export function maxGateValue(op: GateOp, start: number): number {
  return Math.min(MAX_GATE_VALUE, start + (GROWTH_CAP[op] ?? 0));
}

/** Does a projectile hitting this gate stop (true) or fly through (false)? */
export function absorbsProjectiles(op: GateOp): boolean {
  return op !== 'mul';
}

export function splitsProjectiles(op: GateOp): boolean {
  return op === 'mul';
}

export function gateLabel(op: GateOp, value: number): { main: string; sub: string } {
  const signed = value >= 0 ? `+${value}` : `−${Math.abs(value)}`;
  switch (op) {
    case 'add': return { main: signed, sub: 'BALLS' };
    case 'mul': return { main: `×${value}`, sub: 'BALLS' };
    case 'div': return { main: `÷${value}`, sub: 'BALLS' };
    case 'rate': return { main: signed, sub: 'FIRE RATE' };
    case 'power': return { main: `${signed}%`, sub: 'POWER' };
    case 'xp': return { main: `+${value}`, sub: 'XP' };
    case 'tech': return { main: '+1', sub: 'TECH' };
  }
}

/** Fire rate after gate bonuses, clamped to a sane range. */
export function effectiveFireRate(base: number, bonus: number): number {
  return Math.max(1, Math.min(MAX_FIRE_RATE, base + bonus));
}
