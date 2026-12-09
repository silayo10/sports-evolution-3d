import { mulberry32 } from '../config/random';

/** What a finished run reports to the daily challenge. */
export interface RunReport {
  sportId: string;
  cleared: boolean;
  /** 0..1 progress through the smash zone. */
  depth: number;
  blocks: number;
  maxTier: number;
  balls: number;
  gems: number;
}

export type DailyKind = 'blocks' | 'depth' | 'tier' | 'balls' | 'runs' | 'gems';

export interface DailyChallenge {
  kind: DailyKind;
  target: number;
  /** Rewards are gems: coin values differ by orders of magnitude between worlds. */
  reward: number;
  text: string;
}

const TEMPLATES: { kind: DailyKind; targets: number[]; reward: number; text: (n: number) => string }[] = [
  { kind: 'blocks', targets: [20, 35, 50], reward: 8, text: (n) => `Break ${n} blocks in one run` },
  { kind: 'depth', targets: [40, 60, 80], reward: 8, text: (n) => `Reach ${n}% of the Smash Zone` },
  { kind: 'tier', targets: [3, 4, 5], reward: 8, text: (n) => `Reach Tier ${n} in a run` },
  { kind: 'balls', targets: [8, 15, 25], reward: 8, text: (n) => `Throw ${n} balls at once` },
  { kind: 'runs', targets: [3, 5, 8], reward: 6, text: (n) => `Play ${n} runs today` },
  { kind: 'gems', targets: [3, 6, 10], reward: 10, text: (n) => `Collect ${n} gems today` },
];

/** Local calendar date as YYYY-MM-DD. */
export function todayKey(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The same challenge for everyone on a given date. */
export function dailyFor(date: string): DailyChallenge {
  const rnd = mulberry32(hash(date));
  const t = TEMPLATES[Math.floor(rnd() * TEMPLATES.length)];
  const idx = Math.floor(rnd() * t.targets.length);
  const target = t.targets[idx];
  return { kind: t.kind, target, reward: t.reward + idx * 4, text: t.text(target) };
}

/** New progress value after a run. Cumulative kinds add up; single-run kinds keep the best. */
export function progressAfterRun(c: DailyChallenge, progress: number, r: RunReport): number {
  switch (c.kind) {
    case 'blocks': return Math.max(progress, r.blocks);
    case 'depth': return Math.max(progress, Math.floor(r.depth * 100));
    case 'tier': return Math.max(progress, r.maxTier);
    case 'balls': return Math.max(progress, r.balls);
    case 'runs': return progress + 1;
    case 'gems': return progress + r.gems;
  }
}
