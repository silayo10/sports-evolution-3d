import * as THREE from 'three';
import type { TierConfig } from '../config/types';
import type { Player } from '../entities/Player';
import type { ProjectilePool } from '../entities/Projectile';

const RANGE = 70;
/** Lob length when nothing is in the lane, and the shortest lob (m). */
const DEFAULT_LOB = 18;
const MIN_LOB = 4;
/** Balls actually drawn per throw; extra balls fold into per-ball damage. Keep in sync with sim SIM_FAN. */
export const MAX_FAN = 7;
/** Sideways speed step between neighbouring balls in the fan (u/s). */
const FAN_SPREAD = 2.2;
const tmp = new THREE.Vector3();

/** The hero auto-throws a fan of `balls` at the effective fire rate. */
export class FireSystem {
  private cooldown = 0;
  shotsFired = 0;
  /** Called once per throw (sound + throw animation hook). */
  onVolley: (() => void) | null = null;
  /**
   * Hand throwers: seconds of wind-up before each release for a fire rate (0 = none). `onWindup(lead)` fires
   * that long before every volley, so the arm is coming over the top exactly when the balls leave.
   */
  windupLead: ((fireRate: number) => number) | null = null;
  onWindup: ((lead: number) => void) | null = null;
  /** Lob apex (m) for arcing throws (kit.arc); 0 = straight. */
  arc = 0;
  /** Arcing throws: distance ahead + height of what the ball will land on in lane x (null = nothing in range). */
  aimAt: ((x: number, z: number) => { dist: number; height: number } | null) | null = null;
  private wound = false;

  constructor(
    private readonly player: Player,
    private pool: ProjectilePool,
    private tier: TierConfig,
  ) {}

  setTier(tier: TierConfig, pool: ProjectilePool): void {
    this.tier = tier;
    this.pool = pool;
  }

  /** `power` multiplies damage (upgrades × power gates). */
  update(dt: number, forwardSpeed: number, fireRate: number, balls: number, power: number): void {
    this.cooldown -= dt;
    while (this.cooldown <= 0) {
      this.cooldown += 1 / fireRate;
      this.volley(forwardSpeed, balls, power);
      this.wound = false;
    }
    const lead = this.windupLead?.(fireRate) ?? 0;
    if (lead > 0 && !this.wound && this.cooldown <= lead) {
      this.wound = true;
      this.onWindup?.(this.cooldown);
    }
  }

  private volley(forwardSpeed: number, balls: number, power: number): void {
    const k = Math.max(1, Math.min(balls, MAX_FAN));
    const damage = (this.tier.damage * power * balls) / k;
    this.player.launchPoint(tmp, this.arc > 0);
    const aim = this.arc > 0 ? this.aimAt?.(this.player.position.x, tmp.z) ?? null : null;
    const arcLen = THREE.MathUtils.clamp(aim?.dist ?? DEFAULT_LOB, MIN_LOB, RANGE);
    const landY = aim ? aim.height : 0.6;
    this.player.kick();
    this.onVolley?.();
    const mid = (k - 1) / 2;
    for (let j = 0; j < k; j++) {
      const p = this.pool.acquire();
      if (!p) return;
      p.pos.copy(tmp);
      p.pos.x += (j - mid) * 0.12;
      p.prevZ = p.pos.z;
      const vz = forwardSpeed + this.tier.projectileSpeed;
      p.vel.set((j - mid) * FAN_SPREAD + (Math.random() - 0.5) * 0.4, 0, -vz);
      p.life = RANGE / this.tier.projectileSpeed;
      p.damage = damage;
      if (this.arc > 0) {
        // slight arc: higher for longer shots, never a rainbow
        p.arc = this.arc * THREE.MathUtils.clamp(arcLen / 14, 0.5, 1.4);
        p.arcLen = arcLen;
        p.z0 = p.pos.z;
        p.y0 = p.pos.y;
        p.y1 = landY;
      }
      p.resetTrail();
      this.shotsFired++;
    }
  }
}
