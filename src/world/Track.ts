import * as THREE from 'three';
import type { ArenaTheme } from '../config/types';
import { ToonMaterials } from '../render/ToonMaterials';
import { addOutline } from '../render/Outline';

export const TRACK_HALF_WIDTH = 4;
const CHUNK_LEN = 30;
const CHUNK_COUNT = 5;
const STRIPE_LEN = 5;

/**
 * Endless stadium track made of recycled chunks. The player runs toward -Z;
 * a chunk that falls behind the camera is moved to the front of the line.
 */
export class Track {
  readonly group = new THREE.Group();
  private readonly chunks: THREE.Group[] = [];
  private frontZ = 0;

  constructor(private readonly theme: ArenaTheme) {
    for (let i = 0; i < CHUNK_COUNT; i++) {
      const c = this.buildChunk();
      c.position.z = -i * CHUNK_LEN;
      this.chunks.push(c);
      this.group.add(c);
    }
    this.frontZ = -(CHUNK_COUNT - 1) * CHUNK_LEN;
  }

  /** Free GPU buffers (materials are shared via ToonMaterials and stay cached). */
  dispose(scene: THREE.Scene): void {
    scene.remove(this.group);
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
  }

  /** Put chunks back at the start line (new run). */
  reset(): void {
    this.chunks.forEach((c, i) => (c.position.z = -i * CHUNK_LEN));
    this.frontZ = -(CHUNK_COUNT - 1) * CHUNK_LEN;
  }

  update(playerZ: number): void {
    for (const c of this.chunks) {
      // chunk spans [z - CHUNK_LEN, z]; recycle once fully behind the camera
      if (c.position.z - CHUNK_LEN > playerZ + 15) {
        this.frontZ -= CHUNK_LEN;
        c.position.z = this.frontZ;
      }
    }
  }

  private buildChunk(): THREE.Group {
    const t = this.theme;
    const g = new THREE.Group();
    const w = TRACK_HALF_WIDTH * 2;

    // Alternating turf stripes + yard lines
    const stripeGeo = new THREE.BoxGeometry(w, 0.2, STRIPE_LEN);
    const lineGeo = new THREE.BoxGeometry(w, 0.02, 0.12);
    const hashGeo = new THREE.BoxGeometry(0.08, 0.02, 0.5);
    for (let i = 0; i < CHUNK_LEN / STRIPE_LEN; i++) {
      const z = -i * STRIPE_LEN - STRIPE_LEN / 2;
      const stripe = new THREE.Mesh(stripeGeo, ToonMaterials.get(i % 2 ? t.turfAlt : t.turf));
      stripe.position.set(0, -0.1, z);
      g.add(stripe);
      const line = new THREE.Mesh(lineGeo, ToonMaterials.get(t.lines));
      line.position.set(0, 0.01, -i * STRIPE_LEN);
      g.add(line);
      for (const hx of [-1.4, 1.4]) {
        const hash = new THREE.Mesh(hashGeo, ToonMaterials.get(t.lines));
        hash.position.set(hx, 0.01, z);
        g.add(hash);
      }
    }

    // Side walls with accent cap
    const wallGeo = new THREE.BoxGeometry(0.5, 0.9, CHUNK_LEN);
    const capGeo = new THREE.BoxGeometry(0.55, 0.15, CHUNK_LEN);
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(wallGeo, ToonMaterials.get(t.walls));
      wall.position.set(side * (TRACK_HALF_WIDTH + 0.25), 0.45, -CHUNK_LEN / 2);
      addOutline(wall, 0.04);
      g.add(wall);
      const cap = new THREE.Mesh(capGeo, ToonMaterials.get(t.accent));
      cap.position.set(side * (TRACK_HALF_WIDTH + 0.25), 0.95, -CHUNK_LEN / 2);
      g.add(cap);

      // Stepped stands
      for (let step = 0; step < 3; step++) {
        const stand = new THREE.Mesh(
          new THREE.BoxGeometry(2, 0.8 + step * 1.2, CHUNK_LEN),
          ToonMaterials.get(t.stands),
        );
        stand.position.set(side * (TRACK_HALF_WIDTH + 1.8 + step * 2), (0.8 + step * 1.2) / 2, -CHUNK_LEN / 2);
        g.add(stand);
      }
      g.add(this.buildCrowd(side));
    }
    return g;
  }

  /** One instanced mesh of colorful fans per side per chunk. */
  private buildCrowd(side: number): THREE.InstancedMesh {
    const perRow = 14;
    const rows = 3;
    const geo = new THREE.BoxGeometry(0.45, 0.6, 0.45);
    const mesh = new THREE.InstancedMesh(geo, ToonMaterials.get('#ffffff'), perRow * rows);
    const palette = [this.theme.accent, this.theme.accent2, '#ffffff', '#4dabf7', '#f1c27d'].map((c) => new THREE.Color(c));
    const m = new THREE.Matrix4();
    let n = 0;
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < perRow; i++) {
        const x = side * (TRACK_HALF_WIDTH + 1.8 + r * 2);
        const y = 0.8 + r * 1.2 + 0.3;
        const z = -(i + 0.5) * (CHUNK_LEN / perRow) + (Math.random() - 0.5) * 0.6;
        m.makeTranslation(x + (Math.random() - 0.5) * 0.8, y, z);
        mesh.setMatrixAt(n, m);
        mesh.setColorAt(n, palette[Math.floor(Math.random() * palette.length)]);
        n++;
      }
    }
    return mesh;
  }
}
