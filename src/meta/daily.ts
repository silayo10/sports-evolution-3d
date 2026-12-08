import { mulberry32 } from '../config/levels';

/** What a finished run reports to the daily challenge. */
export interface RunReport {
  sportId: string;
  knockout: boolean;
  multiplier: number;
  obstaclesShot: number;
  maxTier: number;
  squad: number;
  coins: number;
}

export type DailyKind = 'obstacles' | 'squad' | 'tier' | 'knockouts' | 'multiplier' | 'coins' | 'sport';

export interface DailyChallenge {
  kind: DailyKind;
  target: number;
  reward: number;
  /** For kind 'sport'. */
  sportId?: string;
  text: string;
}

const TEMPLATES: { kind: DailyKind; targets: number[]; reward: number; text: (n: number, sport: string) => string }[] = [
  { kind: 'obstacles', targets: [10, 14, 18], reward: 150, text: (n) => `Shoot down ${n} obstacles in one run` },
  { kind: 'squad', targets: [50, 90, 140], reward: 150, text: (n) => `Finish a run with a squad of ${n}+` },
  { kind: 'tier', targets: [3, 4, 5], reward: 150, text: (n) => `Reach Tier ${n} in a run` },
  { kind: 'knockouts', targets: [1, 2, 3], reward: 200, text: (n) => `Knock out ${n} boss${n > 1 ? 'es' : ''} today` },
  { kind: 'multiplier', targets: [3, 5, 10], reward: 200, text: (n) => `Knock out a boss on the ×${n} band or higher` },
  { kind: 'coins', targets: [150, 300, 500], reward: 150, text: (n) => `Earn ${n} coins in one run` },
  { kind: 'sport', targets: [1], reward: 250, text: (_n, sport) => `Knock out a boss in ${sport}` },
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

/** The same challenge for everyone on a given date. `sports` = [id, name] pairs. */
export function dailyFor(date: string, sports: [string, string][]): DailyChallenge {
  const rnd = mulberry32(hash(date));
  const t = TEMPLATES[Math.floor(rnd() * TEMPLATES.length)];
  const idx = Math.floor(rnd() * t.targets.length);
  const target = t.targets[idx];
  const [sportId, sportName] = sports[Math.floor(rnd() * sports.length)] ?? ['', ''];
  return {
    kind: t.kind,
    target,
    reward: t.reward + idx * 75,
    sportId: t.kind === 'sport' ? sportId : undefined,
    text: t.text(target, sportName),
  };
}

/** New progress value after a run. Cumulative kinds add up; single-run kinds keep the best. */
export function progressAfterRun(c: DailyChallenge, progress: number, r: RunReport): number {
  switch (c.kind) {
    case 'obstacles': return Math.max(progress, r.obstaclesShot);
    case 'squad': return Math.max(progress, r.squad);
    case 'tier': return Math.max(progress, r.maxTier);
    case 'coins': return Math.max(progress, r.coins);
    case 'knockouts': return progress + (r.knockout ? 1 : 0);
    case 'multiplier': return r.knockout && r.multiplier >= c.target ? c.target : progress;
    case 'sport': return r.knockout && r.sportId === c.sportId ? 1 : progress;
  }
}
