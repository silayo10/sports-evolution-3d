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
  /** Faceted low-segment geometry (scenery): ~4× fewer triangles than gameplay models. */
  lowPoly?: boolean;
  spin?: SpinStyle;
}

export type TrailStyle = 'none' | 'wind' | 'spark' | 'fire' | 'plasma';

/** Synthesized launch/impact sound family (see AudioService). */
export type HitSound = 'thud' | 'crack' | 'bounce' | 'pock' | 'clack';
export const HIT_SOUNDS: HitSound[] = ['thud', 'crack', 'bounce', 'pock', 'clack'];

export interface TierConfig {
  /** Display name, e.g. "Nerf Foam Football". */
  projectileName: string;
  /** Display name, e.g. "Wooden Bat". */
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

/** Bones of the shared athlete skeleton that gear can attach to. */
export type GearBone =
  | 'Head' | 'neck_01' | 'spine_03' | 'spine_01' | 'pelvis'
  | 'upperarm_l' | 'upperarm_r' | 'lowerarm_l' | 'lowerarm_r' | 'hand_l' | 'hand_r'
  | 'thigh_l' | 'thigh_r' | 'calf_l' | 'calf_r' | 'foot_l' | 'foot_r';

/** A rigid gear piece (helmet, pads, glove…) riding a bone. Offsets are from the bone's rest position, in athlete
 * space (Y up, front = −Z, metres at 1:1 athlete scale). */
export interface GearPiece {
  bone: GearBone;
  parts: ModelPart[];
}

export type HairId = 'buzzed' | 'simpleparted' | 'long' | 'buns' | 'buzzedfemale';

/** How the hero launches: maps to an animation clip (or the procedural kick). */
/** 'shot' (basketball jump shot) and 'kick' are procedural; the rest map to animation clips. */
export type ThrowStyle = 'overhand' | 'swing' | 'swingLow' | 'overhead' | 'push' | 'jab' | 'kick' | 'shot';

/** Sport-specific athlete: body, build, uniform cut, gear and throwing motion. Jersey colors come from the store. */
export interface KitConfig {
  body: 'm' | 'f';
  /** Body scale: width (x/z) and height (y). Linemen are wide, tennis players lean. */
  build: { width: number; height: number };
  hair: HairId;
  /** Hair tint (the free pack's hair textures are grayscale). */
  hairColor: string;
  skin: 'light' | 'dark';
  /** Hide hair under a helmet / cap. */
  hideHair?: boolean;
  shorts: 'short' | 'long' | 'pants';
  /** Default jersey pattern for this sport's Home Kit. */
  pattern: JerseyPattern;
  socks: string;
  shoes: string;
  gear: GearPiece[];
  throwStyle: ThrowStyle;
  /**
   * What the hero holds: 'equipment' (default) shows the tier's equipment model as a launcher/bat/stick;
   * 'ball' throws by hand — the current ball sits in the throwing hand and leaves it at the throw's release
   * frame (the tier's `equipment` model is not drawn; `equipmentName` still names the tier).
   */
  hold?: 'equipment' | 'ball';
  /**
   * Hand that holds the ball (hold: 'ball'). 'left' = the ball is held up in front with the left hand and struck by
   * the right arm's throw (volleyball serve/spike). Default 'right'.
   */
  holdHand?: 'right' | 'left';
  /** Apex (m) of a lob the ball flies in, landing on the block it's aimed at (basketball shot). 0/absent = straight. */
  arc?: number;
}

export type JerseyPattern = 'solid' | 'hoops' | 'stripes' | 'pinstripes' | 'sash' | 'yoke' | 'halves' | 'gradient';
export const JERSEY_PATTERNS: JerseyPattern[] = ['solid', 'hoops', 'stripes', 'pinstripes', 'sash', 'yoke', 'halves', 'gradient'];

/** A prop scattered along the track sides (instanced). x is distance from the track centre line, on either side. */
export interface ScenicProp {
  model: ModelSpec;
  /** Average spacing in metres along the track (per side). */
  every: number;
  /** Distance range from the track centre line. */
  xMin: number;
  xMax: number;
  /** Uniform scale range. */
  scale?: [number, number];
  side?: 'both' | 'left' | 'right';
  /** Random yaw (off = faces the track). */
  yaw?: boolean;
}

/** The world around the track: ground, sky, track edge, props and backdrop. All instanced and seeded. */
export interface SceneryConfig {
  ground: string;
  /** Flat patches scattered on the ground (dirt, ice, sand, darker grass). */
  patch: string;
  /** Sky gradient: zenith colour (the horizon is the arena sky/fog colour). */
  skyTop: string;
  /** Repeating segment along both track edges (rails, fences, hedges…), front = −Z, centred on its own origin. */
  edge: { segment: ModelSpec; spacing: number; x: number };
  /** Colour of the track bed's sides (the track is a raised strip). */
  bed: string;
  props: ScenicProp[];
  /** Optional water plane on one or both sides (beach, frozen lake edges…). */
  water?: { side: 'left' | 'right' | 'both'; color: string; from: number };
}

export interface SportConfig {
  id: string;
  name: string;
  /** Emoji shown in the Sport Selector. */
  icon: string;
  /** Launch/impact sound family: bat crack, kick thud, ball bounce, racket pock, stick clack. */
  sound: HitSound;
  /** The sport's athlete (rigged character): body, uniform cut, gear, throw motion. */
  kit: KitConfig;
  /** The themed world around the track. */
  scenery: SceneryConfig;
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
