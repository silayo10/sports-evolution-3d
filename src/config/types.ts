/**
 * Data schema for every sport. Systems read ONLY these types —
 * never hard-code a sport name in gameplay code.
 */

export type PartShape = 'sphere' | 'capsule' | 'cone' | 'box' | 'cylinder' | 'torus';

/**
 * One primitive of a procedural model. `size` meaning depends on shape:
 *  sphere [radius] · capsule [radius, length] · cone [radius, height]
 *  box [w, h, d] · cylinder [radiusTop, radiusBottom, height] · torus [radius, tube]
 * Models face -Z (the direction of travel). Angles are radians.
 */
export interface ModelPart {
  shape: PartShape;
  size: number[];
  color: string;
  offset?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  /** Glows (self-lit) — use for energy/plasma/fire parts. */
  emissive?: boolean;
  /** Skip the outline hull for tiny details. */
  noOutline?: boolean;
}

/** spiral = roll around Z (footballs), tumble = backspin, wobble = floaty, flat = spin around Y (pucks). */
export type SpinStyle = 'none' | 'spiral' | 'tumble' | 'wobble' | 'flat';

export interface ModelSpec {
  parts: ModelPart[];
  /** Outline hull thickness in model units. Default 0.03. */
  outline?: number;
  spin?: SpinStyle;
}

export type TrailStyle = 'none' | 'wind' | 'spark' | 'fire' | 'plasma';

/** Synthesized launch/impact sound family (see AudioService). */
export type HitSound = 'thud' | 'crack' | 'bounce' | 'pock' | 'clack';
export const HIT_SOUNDS: HitSound[] = ['thud', 'crack', 'bounce', 'pock', 'clack'];

export interface TierConfig {
  /** Display name, e.g. "Nerf Foam Football". */
  projectileName: string;
  /** Display name, e.g. "Backyard Foam Launcher". */
  equipmentName: string;
  equipment: ModelSpec;
  projectile: ModelSpec;
  /** Shots per second. */
  fireRate: number;
  damage: number;
  /** Units per second, relative to the runner. */
  projectileSpeed: number;
  trail: TrailStyle;
  trailColor?: string;
  /** Area-of-effect radius on hit (0 / undefined = single target). */
  aoeRadius?: number;
}

export interface ArenaTheme {
  /** Track surface base + alternating stripe color. */
  turf: string;
  turfAlt: string;
  lines: string;
  walls: string;
  stands: string;
  sky: string;
  /** Team / jersey / highlight color. */
  accent: string;
  /** Second highlight color. */
  accent2: string;
}

export interface ObstacleConfig {
  id: string;
  name: string;
  hp: number;
  model: ModelSpec;
}

export interface BossConfig {
  name: string;
  hp: number;
  model: ModelSpec;
}

export interface SportConfig {
  id: string;
  name: string;
  /** Emoji shown in the Sport Selector. */
  icon: string;
  /** Launch/impact sound family: bat crack, kick thud, ball bounce, racket pock, stick clack. */
  sound: HitSound;
  /** Surface kind label for the selector UI. */
  surface: 'turf' | 'court' | 'ice' | 'clay' | 'pitch' | 'sand' | 'grass';
  arena: ArenaTheme;
  /**
   * Exactly 5 tiers, index 0 = Tier 1.
   * Convention: projectile part 0 is the ball's main body (ball skins recolor it).
   */
  tiers: [TierConfig, TierConfig, TierConfig, TierConfig, TierConfig];
  /** Three obstacles: index 0 light, 1 small, 2 heavy/wide (level layouts reference these kinds). */
  obstacles: ObstacleConfig[];
  boss: BossConfig;
}
