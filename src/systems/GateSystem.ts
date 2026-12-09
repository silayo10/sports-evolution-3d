import type * as THREE from 'three';
import type { GateRowDef } from '../config/worlds';
import { Gate } from '../entities/Gate';
import type { Projectile, ProjectilePool } from '../entities/Projectile';

/** Gameplay reactions, implemented by Game. */
export interface GateHooks {
  /** Runner crossed this gate. */
  onPass(gate: Gate): void;
  /** A projectile reached the gate plane inside it. Return true to absorb the projectile. */
  onShot(gate: Gate, p: Projectile): boolean;
}

interface Row {
  z: number;
  gates: Gate[];
  passed: boolean;
}

/** Owns the level's gates and handles projectile/runner crossings. */
export class GateSystem {
  private rows: Row[] = [];

  constructor(
    private readonly scene: THREE.Scene,
    private readonly hooks: GateHooks,
  ) {}

  load(gateRows: GateRowDef[]): void {
    this.clear();
    this.rows = gateRows.map((r) => {
      const gates = r.gates.map((g) => new Gate(g, -r.at));
      for (const g of gates) this.scene.add(g.root);
      return { z: -r.at, gates, passed: false };
    });
  }

  clear(): void {
    for (const r of this.rows) for (const g of r.gates) g.dispose(this.scene);
    this.rows = [];
  }

  update(dt: number, pool: ProjectilePool, playerX: number, playerZ: number, prevPlayerZ: number): void {
    for (const r of this.rows) for (const g of r.gates) g.update(dt);

    // Runner crossings: the gate under the runner wins; the rest of the row fades.
    for (const r of this.rows) {
      if (r.passed || !(prevPlayerZ > r.z && playerZ <= r.z)) continue;
      r.passed = true;
      let chosen: Gate | null = null;
      let best = Infinity;
      for (const g of r.gates) {
        if (g.consumed) continue;
        const d = playerX < g.x0 ? g.x0 - playerX : playerX > g.x1 ? playerX - g.x1 : 0;
        if (d < best && d < 0.35) { best = d; chosen = g; }
      }
      for (const g of r.gates) if (!g.consumed) g.dismiss();
      if (chosen) {
        chosen.pop();
        this.hooks.onPass(chosen);
      }
    }

    // Projectile crossings (backwards: hooks may release or spawn projectiles).
    for (let i = pool.active.length - 1; i >= 0; i--) {
      const p = pool.active[i];
      if (!p) continue;
      for (const r of this.rows) {
        if (r.passed || !(p.prevZ > r.z && p.pos.z <= r.z)) continue;
        let absorbed = false;
        for (const g of r.gates) {
          if (g.consumed || !g.contains(p.pos.x, p.pos.y)) continue;
          if (this.hooks.onShot(g, p)) absorbed = true;
          break;
        }
        if (absorbed) {
          pool.release(p);
          break;
        }
      }
    }
  }
}
