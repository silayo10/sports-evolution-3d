/** Sport-agnostic ball skins and trail styles. Pure data. */

export type StatKey = 'knockouts' | 'x10Knockouts' | 'maxTier' | 'bestSquad' | 'maxLevel' | 'dailiesDone' | 'sportsWon';

export type Unlock =
  | { kind: 'free' }
  | { kind: 'coins'; cost: number }
  | { kind: 'achievement'; stat: StatKey; target: number; label: string };

export interface BallSkin {
  id: string;
  name: string;
  unlock: Unlock;
  /** Recolor of the ball's main body (projectile part 0). Omit = keep tier colors. */
  body?: string;
  /** Recolor of the small decal parts (seams, stripes). */
  accent?: string;
  /** Make the body glow. */
  glow?: boolean;
}

export interface TrailSkin {
  id: string;
  name: string;
  unlock: Unlock;
  /** Head → tail color ramp. Omit = use each tier's own trail. */
  colors?: string[];
  /** Ribbon half-width in world units. */
  width?: number;
}

export const BALL_SKINS: BallSkin[] = [
  { id: 'classic', name: 'Classic', unlock: { kind: 'free' } },
  { id: 'bubblegum', name: 'Bubblegum', body: '#ff8fd8', accent: '#ffffff', unlock: { kind: 'coins', cost: 300 } },
  { id: 'gold-rush', name: 'Gold Rush', body: '#ffd23f', accent: '#ffffff', unlock: { kind: 'coins', cost: 600 } },
  { id: 'midnight', name: 'Midnight', body: '#20232e', accent: '#00f0ff', unlock: { kind: 'coins', cost: 900 } },
  { id: 'toxic', name: 'Toxic', body: '#7cff4f', accent: '#20232e', glow: true,
    unlock: { kind: 'achievement', stat: 'maxTier', target: 5, label: 'Reach Tier 5' } },
  { id: 'lava', name: 'Lava', body: '#ff4d1f', accent: '#ffd23f', glow: true,
    unlock: { kind: 'achievement', stat: 'knockouts', target: 3, label: 'Knock out 3 bosses' } },
  { id: 'diamond', name: 'Diamond', body: '#bff4ff', accent: '#ffffff', glow: true,
    unlock: { kind: 'achievement', stat: 'x10Knockouts', target: 1, label: 'Knockout on the ×10 band' } },
];

export const TRAIL_SKINS: TrailSkin[] = [
  { id: 'tier', name: 'Tier Trail', unlock: { kind: 'free' } },
  { id: 'frost', name: 'Frost', colors: ['#ffffff', '#bff4ff', '#4dabf7'], width: 0.3,
    unlock: { kind: 'coins', cost: 400 } },
  { id: 'rainbow', name: 'Rainbow', colors: ['#ffffff', '#ff3b3b', '#ffd23f', '#2fd46b', '#2f9bff', '#a24bff'], width: 0.32,
    unlock: { kind: 'coins', cost: 800 } },
  { id: 'toxic-smoke', name: 'Toxic Smoke', colors: ['#f4ff9e', '#7cff4f', '#1f7a1f'], width: 0.4,
    unlock: { kind: 'achievement', stat: 'bestSquad', target: 150, label: 'Finish with a squad of 150' } },
  { id: 'comet', name: 'Golden Comet', colors: ['#ffffff', '#ffd23f', '#ff8a1f'], width: 0.45,
    unlock: { kind: 'achievement', stat: 'maxLevel', target: 5, label: 'Clear Level 5 in any sport' } },
  { id: 'neon', name: 'Neon Pulse', colors: ['#ffffff', '#ff2bd6', '#00f0ff'], width: 0.3,
    unlock: { kind: 'achievement', stat: 'dailiesDone', target: 3, label: 'Complete 3 Daily Challenges' } },
];
