/**
 * Pure, seeded per-world song generator (no Web Audio here, unit-tested). Every world gets its own tempo, key, mode,
 * 4-bar chord progression, bass rhythm, lead melody and drum groove — same song on every device.
 */
import { mulberry32 } from '../config/random';

export interface Song {
  bpm: number;
  /** MIDI note of the key's root (bass register). */
  root: number;
  /** Scale degrees in semitones from the root (one octave). */
  scale: number[];
  /** Chord root per bar, as a scale-degree index (4 bars, looped). */
  chords: number[];
  /** 16 steps per bar: bass hits (1 = root, 2 = octave up, 0 = rest). */
  bass: number[];
  /** 32 steps (2 bars): lead scale-degree offsets from the chord root, null = rest. */
  lead: (number | null)[];
  /** 16 steps: kick / snare / hat patterns. */
  kick: boolean[];
  snare: boolean[];
  hat: boolean[];
}

const MAJOR_PENTA = [0, 2, 4, 7, 9];
const MINOR_PENTA = [0, 3, 5, 7, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const PROGRESSIONS = [[0, 4, 5, 3], [0, 3, 4, 4], [0, 5, 3, 4], [5, 3, 0, 4], [0, 0, 3, 4]];

export function songFor(world: number): Song {
  const rnd = mulberry32(world * 7919 + 31);
  const pick = <T>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)];
  const scale = pick([MAJOR, MAJOR, DORIAN, MAJOR]);
  const bass = Array.from({ length: 16 }, (_, i) => (i % 4 === 0 ? 1 : i % 4 === 2 && rnd() < 0.7 ? (rnd() < 0.4 ? 2 : 1) : 0));
  const penta = scale === DORIAN ? MINOR_PENTA : MAJOR_PENTA;
  // lead: a hooky 2-bar phrase from the pentatonic, mostly 8th notes, stepwise with the odd leap
  const lead: (number | null)[] = [];
  let deg = 2;
  for (let i = 0; i < 32; i++) {
    if (i % 2 === 1 && rnd() < 0.75) { lead.push(null); continue; }
    if (rnd() < 0.22) { lead.push(null); continue; }
    deg = Math.max(0, Math.min(7, deg + pick([-1, -1, 1, 1, 2, -2, 0])));
    lead.push(penta[deg % 5] + 12 * Math.floor(deg / 5));
  }
  const kick = Array.from({ length: 16 }, (_, i) => i % 8 === 0 || (i === 10 && rnd() < 0.6) || (i === 6 && rnd() < 0.3));
  const snare = Array.from({ length: 16 }, (_, i) => i === 4 || i === 12 || (i === 15 && rnd() < 0.35));
  const hat = Array.from({ length: 16 }, (_, i) => i % 2 === 0 || rnd() < 0.25);
  return {
    bpm: 108 + Math.floor(rnd() * 5) * 5,
    root: 40 + Math.floor(rnd() * 8),
    scale,
    chords: pick(PROGRESSIONS),
    bass, lead, kick, snare, hat,
  };
}

/** MIDI → Hz. */
export const midiHz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

/** Triad (MIDI notes) built on scale degree `d` of the song. */
export function triad(song: Song, d: number): number[] {
  const n = song.scale.length;
  return [0, 2, 4].map((k) => {
    const i = d + k;
    return song.root + 12 + song.scale[i % n] + 12 * Math.floor(i / n);
  });
}
