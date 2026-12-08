import * as THREE from 'three';
import type { TrailStyle } from '../config/types';
import { TRAIL_LEN, type Projectile } from '../entities/Projectile';

const STYLE: Record<Exclude<TrailStyle, 'none'>, { width: number; colors: string[] }> = {
  wind: { width: 0.14, colors: ['#ffffff', '#bff4ff'] },
  spark: { width: 0.1, colors: ['#ffffff', '#fff3a0'] },
  fire: { width: 0.38, colors: ['#fff3a0', '#ff8a1f', '#ff2d00'] },
  plasma: { width: 0.3, colors: ['#ffffff', '#ff2bd6', '#00f0ff'] },
};

/**
 * Ribbon streaks behind every live projectile, all in one additive mesh.
 * Head is bright, tail fades to black (= invisible with additive blending).
 */
export class Trails {
  private readonly mesh: THREE.Mesh;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly geo = new THREE.BufferGeometry();
  private readonly ramp: THREE.Color[] = [];
  private width = 0;
  private style: TrailStyle = 'none';
  private readonly a = new THREE.Vector3();
  private readonly tc = new THREE.Color();

  constructor(scene: THREE.Scene, private readonly capacity = 400) {
    const verts = capacity * TRAIL_LEN * 2;
    this.pos = new Float32Array(verts * 3);
    this.col = new Float32Array(verts * 3);
    const idx: number[] = [];
    for (let p = 0; p < capacity; p++) {
      const base = p * TRAIL_LEN * 2;
      for (let j = 0; j < TRAIL_LEN - 1; j++) {
        const v = base + j * 2;
        idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
    this.geo.setIndex(idx);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(
      this.geo,
      new THREE.MeshBasicMaterial({
        vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide,
      }),
    );
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  setStyle(style: TrailStyle, tint?: string): void {
    if (style === 'none') {
      this.style = 'none';
      this.ramp.length = 0;
      return;
    }
    const s = STYLE[style];
    const colors = tint && style !== 'fire' ? [s.colors[0], tint, ...s.colors.slice(2)] : s.colors;
    this.setRamp(colors, s.width, style === 'fire');
  }

  /** Custom head→tail color ramp (cosmetic trails). `flicker` jitters the width like flames. */
  setRamp(colors: string[], width: number, flicker = false): void {
    this.style = flicker ? 'fire' : 'plasma';
    this.width = width;
    this.ramp.length = 0;
    for (const c of colors) this.ramp.push(new THREE.Color(c));
    if (this.ramp.length === 1) this.ramp.push(this.ramp[0].clone());
  }

  private rampAt(t: number, out: THREE.Color): THREE.Color {
    const n = this.ramp.length - 1;
    const x = Math.min(n, t * n);
    const i = Math.min(n - 1, Math.floor(x));
    return out.copy(this.ramp[i]).lerp(this.ramp[i + 1], x - i);
  }

  update(projectiles: Projectile[]): void {
    if (this.style === 'none') {
      this.geo.setDrawRange(0, 0);
      return;
    }
    const n = Math.min(projectiles.length, this.capacity);
    for (let p = 0; p < n; p++) {
      const pr = projectiles[p];
      for (let j = 0; j < TRAIL_LEN; j++) {
        pr.histAt(j, this.a);
        const t = j / (TRAIL_LEN - 1);
        // ribbon lies flat (width along X) — reads well from the chase camera
        const w = this.width * (1 - t * 0.8) * (this.style === 'fire' ? 0.8 + Math.random() * 0.4 : 1);
        const v = (p * TRAIL_LEN + j) * 2;
        this.pos[v * 3] = this.a.x - w; this.pos[v * 3 + 1] = this.a.y; this.pos[v * 3 + 2] = this.a.z;
        this.pos[v * 3 + 3] = this.a.x + w; this.pos[v * 3 + 4] = this.a.y; this.pos[v * 3 + 5] = this.a.z;
        this.rampAt(t, this.tc).multiplyScalar((1 - t) * (1 - t));
        this.col.set([this.tc.r, this.tc.g, this.tc.b, this.tc.r, this.tc.g, this.tc.b], v * 3);
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.geo.setDrawRange(0, n * (TRAIL_LEN - 1) * 6);
  }

  clear(): void {
    this.geo.setDrawRange(0, 0);
  }
}
