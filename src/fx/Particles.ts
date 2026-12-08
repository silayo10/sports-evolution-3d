import * as THREE from 'three';

export interface BurstOptions {
  count?: number;
  speed?: number;
  size?: number;
  life?: number;
  gravity?: number;
  /** Extra upward velocity. */
  up?: number;
  /** Flatten into a horizontal ring. */
  ring?: boolean;
}

/**
 * One InstancedMesh of chunky cubes for every burst in the game (one draw call).
 * Struct-of-arrays storage, swap-remove on death, zero allocations per frame.
 */
export class Particles {
  private readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private readonly p: Float32Array; // x y z
  private readonly v: Float32Array; // vx vy vz
  private readonly c: Float32Array; // r g b
  private readonly a: Float32Array; // life maxLife size gravity spin
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly s = new THREE.Vector3();
  private readonly t = new THREE.Vector3();
  private readonly col = new THREE.Color();

  constructor(scene: THREE.Scene, private readonly capacity = 900) {
    this.mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      capacity,
    );
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, this.col.set(0xffffff)); // allocate instanceColor
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.p = new Float32Array(capacity * 3);
    this.v = new Float32Array(capacity * 3);
    this.c = new Float32Array(capacity * 3);
    this.a = new Float32Array(capacity * 5);
  }

  burst(at: THREE.Vector3, color: string | THREE.Color, o: BurstOptions = {}): void {
    const count = o.count ?? 20;
    const speed = o.speed ?? 6;
    this.col.set(color);
    for (let k = 0; k < count && this.n < this.capacity; k++) {
      const i = this.n++;
      let dx: number, dy: number, dz: number;
      if (o.ring) {
        const ang = (k / count) * Math.PI * 2;
        dx = Math.cos(ang); dy = 0.15; dz = Math.sin(ang);
      } else {
        dx = Math.random() * 2 - 1; dy = Math.random() * 2 - 1; dz = Math.random() * 2 - 1;
        const len = Math.hypot(dx, dy, dz) || 1;
        dx /= len; dy /= len; dz /= len;
      }
      const sp = speed * (o.ring ? 1 : 0.4 + Math.random() * 0.6);
      this.p.set([at.x, at.y, at.z], i * 3);
      this.v.set([dx * sp, dy * sp + (o.up ?? 2), dz * sp], i * 3);
      // slight color jitter so bursts don't look flat
      const j = 0.85 + Math.random() * 0.3;
      this.c.set([this.col.r * j, this.col.g * j, this.col.b * j], i * 3);
      const life = (o.life ?? 0.6) * (0.7 + Math.random() * 0.6);
      this.a.set([life, life, (o.size ?? 0.22) * (0.6 + Math.random() * 0.8), o.gravity ?? 14, (Math.random() - 0.5) * 20], i * 5);
    }
  }

  clear(): void {
    this.n = 0;
    this.mesh.count = 0;
  }

  update(dt: number): void {
    const { p, v, a, c } = this;
    for (let i = this.n - 1; i >= 0; i--) {
      a[i * 5] -= dt;
      if (a[i * 5] <= 0) {
        const last = --this.n;
        if (i !== last) {
          p.copyWithin(i * 3, last * 3, last * 3 + 3);
          v.copyWithin(i * 3, last * 3, last * 3 + 3);
          c.copyWithin(i * 3, last * 3, last * 3 + 3);
          a.copyWithin(i * 5, last * 5, last * 5 + 5);
        }
        continue;
      }
      v[i * 3 + 1] -= a[i * 5 + 3] * dt;
      const drag = 1 - Math.min(1, dt * 2.5);
      v[i * 3] *= drag;
      v[i * 3 + 2] *= drag;
      p[i * 3] += v[i * 3] * dt;
      p[i * 3 + 1] = Math.max(0.05, p[i * 3 + 1] + v[i * 3 + 1] * dt);
      p[i * 3 + 2] += v[i * 3 + 2] * dt;
    }
    for (let i = 0; i < this.n; i++) {
      const k = a[i * 5] / a[i * 5 + 1];
      const size = a[i * 5 + 2] * Math.min(1, k * 1.6);
      const rot = (1 - k) * a[i * 5 + 4];
      this.q.setFromEuler(this.e.set(rot, rot * 0.7, 0));
      this.m.compose(this.t.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), this.q, this.s.set(size, size, size));
      this.mesh.setMatrixAt(i, this.m);
      this.mesh.setColorAt(i, this.col.setRGB(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]));
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
