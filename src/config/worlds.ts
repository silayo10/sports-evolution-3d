import type { GateDef } from '../systems/gateMath';
import { mulberry32 } from './random';
import {
  BOSS_AT, LANES, PORTAL_AT, RUNWAY_LEN, ZONE_ROWS, ZONE_START, bossHp, isGemRow, rowAt, rowHp, worldHpScale,
} from '../systems/smashZone';

export interface GateRowDef {
  at: number;
  gates: GateDef[];
}

export interface BlockDef {
  /** Index into the sport's 3 obstacles (0 light, 1 small, 2 heavy). */
  kind: number;
  x: number;
  hp: number;
  /** Drops a gem when broken. */
  gem: boolean;
}

export interface BlockRowDef {
  at: number;
  /** Zone row index, or -1 for runway warm-up rows. */
  row: number;
  blocks: BlockDef[];
}

/** Everything placed on one world's board. Sport-agnostic; the sport supplies the models. */
export interface BoardDef {
  world: number;
  gateRows: GateRowDef[];
  blockRows: BlockRowDef[];
  bossHp: number;
  bossAt: number;
  portalAt: number;
}

/** Runway rhythm: gate rows every 25 m, warm-up blocks ~13 m after each (gates absorb shots, so that's the window). */
const GATE_TEMPLATE: GateDef[][] = [
  [{ op: 'add', value: 1, side: 'left' }, { op: 'add', value: -1, side: 'right' }],
  [{ op: 'xp', value: 10, side: 'left' }, { op: 'power', value: 25, side: 'right' }],
  [{ op: 'mul', value: 2, side: 'left' }, { op: 'rate', value: -1, side: 'right' }],
  [{ op: 'tech', value: 1, side: 'center', hp: 15 }],
  [{ op: 'power', value: 50, side: 'left' }, { op: 'add', value: 2, side: 'right' }],
  [{ op: 'xp', value: 20, side: 'left' }, { op: 'mul', value: 2, side: 'right' }],
  [{ op: 'rate', value: 1, side: 'left' }, { op: 'add', value: -2, side: 'right' }],
];
const GATE_AT = [25, 50, 75, 100, 125, 150, 172];
const WARMUP_AT = [12, 38, 63, 88, 113, 138, 162];

/** Board for world index `world` (0 = first sport). Deterministic: same board on every device. */
export function boardFor(world: number): BoardDef {
  const scale = worldHpScale(world);
  const rnd = mulberry32(world * 104729 + 7);

  const gateRows = GATE_TEMPLATE.map((gates, i): GateRowDef => {
    const swap = gates.length === 2 && rnd() < 0.5;
    return {
      at: GATE_AT[i],
      gates: gates.map((g) => ({
        ...g,
        side: swap ? (g.side === 'left' ? 'right' : 'left') : g.side,
        hp: g.hp ? Math.round(g.hp * (1 + world * 0.5)) : undefined,
      })),
    };
  });

  const blockRows: BlockRowDef[] = WARMUP_AT.map((at, i) => {
    // 1–2 small blocks you can dodge or shoot for coins; the first one teaches "shoot to break".
    const n = i === 0 ? 1 : 1 + Math.floor(rnd() * 2);
    const lanes = i === 0 ? [1, 2] : shuffle([0, 1, 2, 3], rnd).slice(0, n);
    const hp = Math.max(1, Math.round((3 + i * 4) * Math.sqrt(scale)));
    return {
      at, row: -1,
      blocks: lanes.map((l) => ({ kind: i % 2, x: i === 0 ? 0 : LANES[l], hp, gem: false })).slice(0, i === 0 ? 1 : n),
    };
  });

  for (let row = 0; row < ZONE_ROWS; row++) {
    const weak = Math.floor(rnd() * LANES.length);
    const gap = row > 2 && rnd() < 0.08 ? Math.floor(rnd() * LANES.length) : -1;
    const gemLane = isGemRow(row) ? Math.floor(rnd() * LANES.length) : -1;
    const base = rowHp(world, row);
    const blocks: BlockDef[] = [];
    LANES.forEach((x, lane) => {
      if (lane === gap) return;
      const k = lane === weak ? 0.65 : 0.85 + rnd() * 0.45;
      blocks.push({
        kind: Math.min(2, Math.floor(rnd() * 3 * (0.5 + row / ZONE_ROWS))),
        x,
        hp: Math.max(1, Math.round(base * k)),
        gem: lane === gemLane,
      });
    });
    blockRows.push({ at: rowAt(row), row, blocks });
  }

  return { world, gateRows, blockRows, bossHp: bossHp(world), bossAt: BOSS_AT, portalAt: PORTAL_AT };
}

function shuffle<T>(a: T[], rnd: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const BOARD_LENGTH = PORTAL_AT;
export { RUNWAY_LEN, ZONE_START };
