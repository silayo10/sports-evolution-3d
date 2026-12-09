import * as THREE from 'three';
import type { ModelSpec, SpinStyle } from '../config/types';
import { InstancedModel } from '../render/InstancedModel';
import { GlowSprites } from '../render/Glow';

/** World scale for projectiles so they read clearly on a phone screen. */
const PROJECTILE_SCALE = 1.5;
/** Lobbed balls never sink below this (m). */
const ARC_FLOOR = 0.3;
/** Positions remembered for ribbon trails (newest first). */
export const TRAIL_LEN = 8;

export class Projectile {
  readonly pos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  readonly rot = new THREE.Euler();
  prevZ = 0;
  life = 0;
  age = 0;
  damage = 0;
  /**
   * Lob (0 = straight): apex height above the straight line from launch (z0, y0) to the landing point
   * `arcLen` metres ahead at height `y1`. Past the landing point the ball keeps falling (a miss drops).
   */
  arc = 0;
  arcLen = 1;
  z0 = 0;
  y0 = 0;
  y1 = 0;
  /** Height offset of this ball within its volley pile (kept on top of the lob). */
  yOff = 0;
  /** Trail history ring buffer. */
  readonly hist = new Float32Array(TRAIL_LEN * 3);
  histHead = 0;
  histCount = 0;

  resetTrail(): void {
    this.histCount = 0;
    this.pushHist();
  }

  pushHist(): void {
    this.histHead = (this.histHead + TRAIL_LEN - 1) % TRAIL_LEN;
    const o = this.histHead * 3;
    this.hist[o] = this.pos.x;
    this.hist[o + 1] = this.pos.y;
    this.hist[o + 2] = this.pos.z;
    this.histCount = Math.min(TRAIL_LEN, this.histCount + 1);
  }

  /** j = 0 is newest. Clamps to the oldest recorded point. */
  histAt(j: number, out: THREE.Vector3): THREE.Vector3 {
    const k = Math.min(j, this.histCount - 1);
    const o = ((this.histHead + k) % TRAIL_LEN) * 3;
    return out.set(this.hist[o], this.hist[o + 1], this.hist[o + 2]);
  }
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3(PROJECTILE_SCALE, PROJECTILE_SCALE, PROJECTILE_SCALE);

/** Fixed-capacity, allocation-free projectile pool drawn with one InstancedModel. */
export class ProjectilePool {
  /** Live projectiles. Swap-removed on release, so iterate backwards when releasing. */
  readonly active: Projectile[] = [];
  private readonly free: Projectile[] = [];
  private readonly model: InstancedModel;
  private readonly spin: SpinStyle;

  private readonly glow: GlowSprites | null;

  /** `glow` = halo color for energy-tier balls (null = none). */
  constructor(scene: THREE.Scene, spec: ModelSpec, readonly capacity = 400, glow: string | null = null) {
    this.model = new InstancedModel(scene, spec, capacity, PROJECTILE_SCALE);
    this.glow = glow ? new GlowSprites(scene, glow, 2.2, capacity) : null;
    this.spin = spec.spin ?? 'none';
    for (let i = 0; i < capacity; i++) this.free.push(new Projectile());
  }

  acquire(): Projectile | null {
    const p = this.free.pop();
    if (!p) return null;
    p.age = 0;
    p.arc = 0;
    p.yOff = 0;
    p.rot.set(0, 0, 0);
    this.active.push(p);
    return p;
  }

  release(p: Projectile): void {
    const i = this.active.indexOf(p);
    if (i < 0) return;
    this.releaseAt(i);
  }

  releaseAt(i: number): void {
    const p = this.active[i];
    const last = this.active.pop()!;
    if (i < this.active.length) this.active[i] = last;
    this.free.push(p);
  }

  clear(): void {
    while (this.active.length) this.releaseAt(this.active.length - 1);
    this.model.commit(0);
  }

  dispose(): void {
    this.model.dispose();
    this.glow?.dispose();
  }

  update(dt: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const p = this.active[i];
      if (p.age > 0) p.prevZ = p.pos.z; // a new ball keeps the sweep start its thrower gave it
      p.age += dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.releaseAt(i);
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);
      if (p.arc > 0) {
        const u = (p.z0 - p.pos.z) / p.arcLen;
        p.pos.y = Math.max(ARC_FLOOR, p.y0 + (p.y1 - p.y0) * u + p.arc * 4 * u * (1 - u) + p.yOff);
      }
      if (dt > 0) p.pushHist();
      switch (this.spin) {
        case 'spiral': p.rot.z += dt * 22; break;
        case 'wobble': p.rot.z += dt * 9; p.rot.x = Math.sin(p.age * 14) * 0.3; break;
        case 'tumble': p.rot.x -= dt * 14; break;
        case 'flat': p.rot.y += dt * 20; break;
        case 'none': break;
      }
    }
  }

  /** Write instance matrices — call once per frame after all gameplay changes. */
  sync(): void {
    const n = this.active.length;
    for (let i = 0; i < n; i++) {
      const p = this.active[i];
      tmpM.compose(p.pos, tmpQ.setFromEuler(p.rot), tmpS);
      this.model.setMatrixAt(i, tmpM);
      this.glow?.setAt(i, p.pos);
    }
    this.model.commit(n);
    this.glow?.commit(n);
  }
}
