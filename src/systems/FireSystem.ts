import * as THREE from 'three';
import type { TierConfig } from '../config/types';
import type { Player } from '../entities/Player';
import type { ProjectilePool } from '../entities/Projectile';

const RANGE = 70;
const tmp = new THREE.Vector3();

/** Auto-fires the current tier's projectile at its fire rate. */
export class FireSystem {
  private cooldown = 0;
  shotsFired = 0;

  constructor(
    private readonly player: Player,
    private pool: ProjectilePool,
    private tier: TierConfig,
  ) {}

  setTier(tier: TierConfig, pool: ProjectilePool): void {
    this.tier = tier;
    this.pool = pool;
  }

  update(dt: number, forwardSpeed: number): void {
    this.cooldown -= dt;
    const interval = 1 / this.tier.fireRate;
    while (this.cooldown <= 0) {
      this.cooldown += interval;
      this.fire(forwardSpeed);
    }
  }

  private fire(forwardSpeed: number): void {
    const p = this.pool.acquire();
    if (!p) return;
    this.player.muzzle.getWorldPosition(tmp);
    p.obj.position.copy(tmp);
    const speed = forwardSpeed + this.tier.projectileSpeed;
    p.vel.set((Math.random() - 0.5) * 0.6, 0, -speed);
    p.life = RANGE / this.tier.projectileSpeed;
    p.damage = this.tier.damage;
    this.player.kick();
    this.shotsFired++;
  }
}
