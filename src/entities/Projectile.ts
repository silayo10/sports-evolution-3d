import * as THREE from 'three';
import type { ModelSpec, SpinStyle } from '../config/types';
import { buildModel } from '../render/ModelBuilder';

/** World scale for projectiles so they read clearly on a phone screen. */
const PROJECTILE_SCALE = 1.5;

export class Projectile {
  readonly obj: THREE.Group;
  readonly vel = new THREE.Vector3();
  life = 0;
  age = 0;
  damage = 0;
  active = false;

  constructor(spec: ModelSpec, readonly spin: SpinStyle) {
    this.obj = buildModel(spec);
    this.obj.scale.setScalar(PROJECTILE_SCALE);
    this.obj.visible = false;
  }

  update(dt: number): void {
    this.age += dt;
    this.life -= dt;
    this.obj.position.addScaledVector(this.vel, dt);
    const r = this.obj.rotation;
    switch (this.spin) {
      case 'spiral': r.z += dt * 22; break;
      case 'wobble': r.z += dt * 9; r.x = Math.sin(this.age * 14) * 0.3; break;
      case 'tumble': r.x -= dt * 14; break;
      case 'none': break;
    }
  }
}

/** Fixed-size object pool — no allocations during play. */
export class ProjectilePool {
  readonly items: Projectile[] = [];

  constructor(private readonly scene: THREE.Scene, spec: ModelSpec, size = 80) {
    for (let i = 0; i < size; i++) {
      const p = new Projectile(spec, spec.spin ?? 'none');
      this.items.push(p);
      scene.add(p.obj);
    }
  }

  acquire(): Projectile | null {
    const p = this.items.find((x) => !x.active);
    if (!p) return null;
    p.active = true;
    p.age = 0;
    p.obj.rotation.set(0, 0, 0);
    p.obj.visible = true;
    return p;
  }

  release(p: Projectile): void {
    p.active = false;
    p.obj.visible = false;
  }

  /** Remove all meshes (used when the tier changes). */
  dispose(): void {
    for (const p of this.items) this.scene.remove(p.obj);
    this.items.length = 0;
  }

  update(dt: number): void {
    for (const p of this.items) {
      if (!p.active) continue;
      p.update(dt);
      if (p.life <= 0) this.release(p);
    }
  }
}
