import type { GateDef } from '../systems/gateMath';

export interface GateRowDef {
  /** Distance from start in metres (world z = -at). */
  at: number;
  gates: GateDef[];
}

/** Sport-agnostic level layout. Phase 3 adds obstacle rows + boss arena. */
export interface LevelDef {
  id: string;
  /** Finish line distance in metres. */
  length: number;
  rows: GateRowDef[];
}

export const LEVELS: LevelDef[] = [
  {
    id: 'level-1',
    length: 430,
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
  },
];
