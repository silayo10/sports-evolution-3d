import type * as THREE from 'three';
import type { LevelDef } from '../config/levels';
import type { SportConfig } from '../config/types';
import { Obstacle } from '../entities/Obstacle';
import type { Projectile, ProjectilePool } from '../entities/Projectile';

export interface ObstacleHooks {
  onHit(o: Obstacle, p: Projectile, killed: boolean): void;
  /** Splash damage from an AoE projectile. */
  onSplash(o: Obstacle, killed: boolean): void;
  onRunnerHit(o: Obstacle): void;
}

const AOE_SPLASH = 0.5;
const VIEW_AHEAD = 90;

/** Owns the level's barriers: projectile hits (with AoE splash) and runner collisions. */
export class ObstacleSystem {
  private items: Obstacle[] = [];

  constructor(
    private readonly scene: THREE.Scene,
    private readonly hooks: ObstacleHooks,
  ) {}

  load(level: LevelDef, sport: SportConfig): void {
    this.clear();
    for (const row of level.obstacles) {
      for (const it of row.items) {
        const cfg = sport.obstacles[it.kind % sport.obstacles.length];
        const o = new Obstacle(cfg, it.x, -row.at, it.hp);
        this.items.push(o);
        this.scene.add(o.root);
      }
    }
  }

  clear(): void {
    for (const o of this.items) o.dispose(this.scene);
    this.items = [];
  }

  update(dt: number, pool: ProjectilePool, runnerX: number, runnerZ: number, prevRunnerZ: number, aoe: number): void {
    const near = this.items.filter((o) => o.alive && o.z < runnerZ + 2 && o.z > runnerZ - VIEW_AHEAD);
    for (const o of near) o.update(dt);
    if (!near.length) return;

    for (const o of near) {
      if (!o.alive) continue;
      if (prevRunnerZ > o.z && runnerZ <= o.z && Math.abs(runnerX - o.x) < o.halfWidth + 0.45) {
        this.hooks.onRunnerHit(o);
      }
    }

    for (let i = pool.active.length - 1; i >= 0; i--) {
      const p = pool.active[i];
      if (!p) continue;
      for (const o of near) {
        if (!o.alive) continue;
        const front = o.z + o.halfDepth;
        if (!(p.prevZ > front && p.pos.z <= front)) continue;
        if (Math.abs(p.pos.x - o.x) > o.halfWidth + 0.15 || p.pos.y > o.height + 0.6) continue;
        const killed = o.damage(p.damage);
        this.hooks.onHit(o, p, killed);
        if (aoe > 0) {
          for (const n of near) {
            if (n === o || !n.alive) continue;
            if (Math.hypot(n.x - p.pos.x, n.z - p.pos.z) <= aoe) {
              this.hooks.onSplash(n, n.damage(p.damage * AOE_SPLASH));
            }
          }
        }
        pool.release(p);
        break;
      }
    }
  }

  get destroyedCount(): number {
    return this.items.filter((o) => o.shotDown).length;
  }

  get total(): number {
    return this.items.length;
  }
}
