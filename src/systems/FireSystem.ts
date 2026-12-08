import * as THREE from 'three';
import type { TierConfig } from '../config/types';
import type { Player } from '../entities/Player';
import type { ProjectilePool } from '../entities/Projectile';
import type { Squad } from '../entities/Squad';

const RANGE = 70;
/** Max projectiles per volley; extra squad members fold into per-projectile damage. */
export const MAX_VOLLEY = 6;
const tmp = new THREE.Vector3();

/** Auto-fires a volley from the leader + squad at the effective fire rate. */
export class FireSystem {
  private cooldown = 0;
  private cursor = 0;
  shotsFired = 0;

  constructor(
    private readonly player: Player,
    private readonly squad: Squad,
    private pool: ProjectilePool,
    private tier: TierConfig,
  ) {}

  setTier(tier: TierConfig, pool: ProjectilePool): void {
    this.tier = tier;
    this.pool = pool;
  }

  update(dt: number, forwardSpeed: number, fireRate: number, count: number): void {
    this.cooldown -= dt;
    while (this.cooldown <= 0) {
      this.cooldown += 1 / fireRate;
      this.volley(forwardSpeed, count);
    }
  }

  private volley(forwardSpeed: number, count: number): void {
    const shooters = 1 + this.squad.followerCount;
    const k = Math.min(shooters, MAX_VOLLEY);
    const damage = (this.tier.damage * count) / k;
    for (let j = 0; j < k; j++) {
      const idx = (this.cursor + j) % shooters;
      if (idx === 0) {
        this.player.muzzle.getWorldPosition(tmp);
        this.player.kick();
      } else {
        this.squad.muzzleOf(idx - 1, tmp);
      }
      this.spawn(tmp, forwardSpeed, damage);
    }
    this.cursor = (this.cursor + k) % shooters;
  }

  private spawn(at: THREE.Vector3, forwardSpeed: number, damage: number): void {
    const p = this.pool.acquire();
    if (!p) return;
    p.pos.copy(at);
    p.prevZ = at.z;
    p.vel.set((Math.random() - 0.5) * 0.6, 0, -(forwardSpeed + this.tier.projectileSpeed));
    p.life = RANGE / this.tier.projectileSpeed;
    p.damage = damage;
    p.resetTrail();
    this.shotsFired++;
  }
}
