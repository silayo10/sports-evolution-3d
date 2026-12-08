import type { GateDef } from '../systems/gateMath';

export interface GateRowDef {
  /** Distance from start in metres (world z = -at). */
  at: number;
  gates: GateDef[];
}

export interface ObstacleDef {
  /** Index into the sport's `obstacles` list (wraps), so layouts stay sport-agnostic. */
  kind: number;
  x: number;
  hp: number;
}

export interface ObstacleRowDef {
  at: number;
  items: ObstacleDef[];
}

/** Sport-agnostic level layout. */
export interface LevelDef {
  id: string;
  /** Finish line distance in metres. Bonus ramp + boss follow it. */
  length: number;
  rows: GateRowDef[];
  obstacles: ObstacleRowDef[];
  bossHp: number;
  /** Boss payout before the ramp multiplier. */
  bossCoins: number;
}

const row = (at: number, kind: number, xs: number[], hp: number): ObstacleRowDef => ({
  at, items: xs.map((x) => ({ kind, x, hp })),
});
const PAIR = [-1.9, 1.9];
const TRIO = [-2.6, 0, 2.6];
const QUAD = [-3, -1, 1, 3];

/** Hand-made Level 1. Kinds for every sport: 0 = light, 1 = small, 2 = heavy/wide. */
export const LEVEL_1: LevelDef = {
  id: 'level-1',
  length: 430,
  bossHp: 150_000,
  bossCoins: 60,
  rows: [
    { at: 40, gates: [{ op: 'add', value: 3, side: 'left' }, { op: 'add', value: -2, side: 'right' }] },
    { at: 75, gates: [{ op: 'xp', value: 10, side: 'left' }, { op: 'mul', value: 2, side: 'right' }] },
    { at: 110, gates: [{ op: 'rate', value: 2, side: 'left' }, { op: 'add', value: -4, side: 'right' }] },
    { at: 145, gates: [{ op: 'tech', value: 1, side: 'center', hp: 20 }] },
    { at: 180, gates: [{ op: 'mul', value: 2, side: 'left' }, { op: 'div', value: 2, side: 'right' }] },
    { at: 215, gates: [{ op: 'xp', value: 15, side: 'left' }, { op: 'add', value: 5, side: 'right' }] },
    { at: 250, gates: [{ op: 'add', value: -6, side: 'left' }, { op: 'mul', value: 3, side: 'right' }] },
    { at: 285, gates: [{ op: 'rate', value: 2, side: 'left' }, { op: 'xp', value: 20, side: 'right' }] },
    { at: 320, gates: [{ op: 'tech', value: 1, side: 'left', hp: 30 }, { op: 'add', value: 8, side: 'right' }] },
    { at: 355, gates: [{ op: 'mul', value: 2, side: 'left' }, { op: 'add', value: -10, side: 'right' }] },
    { at: 390, gates: [{ op: 'xp', value: 25, side: 'left' }, { op: 'rate', value: 3, side: 'right' }] },
  ],
  obstacles: [
    row(22, 1, PAIR, 4),
    row(62, 0, TRIO, 10),
    row(97, 2, PAIR, 40),
    row(132, 0, TRIO, 70),
    row(167, 2, PAIR, 150),
    row(202, 1, QUAD, 120),
    row(237, 2, PAIR, 450),
    row(272, 0, TRIO, 500),
    row(307, 2, PAIR, 1200),
    row(342, 0, TRIO, 1500),
    row(377, 2, PAIR, 3000),
    row(413, 0, TRIO, 3200),
  ],
};

/** Small deterministic PRNG so generated levels are identical on every device. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const HP_GROWTH = 1.4;

/**
 * Level `index` (0-based). Level 1 is hand-made; later levels reuse its rhythm with
 * shuffled gate sides, nudged gate values, and HP scaled by HP_GROWTH per level.
 */
export function levelFor(index: number): LevelDef {
  if (index <= 0) return LEVEL_1;
  const rnd = mulberry32(index * 7919 + 17);
  const scale = Math.pow(HP_GROWTH, index);
  const rows = LEVEL_1.rows.map((r): GateRowDef => {
    const swap = r.gates.length === 2 && rnd() < 0.5;
    const gates = r.gates.map((g): GateDef => {
      let value = g.value;
      if (g.op === 'add' || g.op === 'xp') value += Math.round((rnd() - 0.5) * 4);
      if (g.op === 'add' && g.value < 0) value = Math.min(-1, value);
      if (g.op === 'add' && g.value > 0) value = Math.max(1, value);
      if (g.op === 'xp') value = Math.max(5, value);
      const side = swap ? (g.side === 'left' ? 'right' : 'left') : g.side;
      return { ...g, value, side, hp: g.hp ? Math.round(g.hp * (1 + index * 0.25)) : undefined };
    });
    return { at: r.at, gates };
  });
  const obstacles = LEVEL_1.obstacles.map((o) => ({
    at: o.at,
    items: o.items.map((it) => ({ ...it, kind: (it.kind + index) % 3, hp: Math.round(it.hp * scale) })),
  }));
  return {
    id: `level-${index + 1}`,
    length: LEVEL_1.length,
    rows,
    obstacles,
    bossHp: Math.round(LEVEL_1.bossHp * scale),
    bossCoins: Math.round(LEVEL_1.bossCoins * (1 + index * 0.5)),
  };
}
