import * as THREE from 'three';
import type { ArenaTheme } from '../config/types';
import { ToonMaterials } from '../render/ToonMaterials';

export const TRACK_HALF_WIDTH = 4;
const CHUNK_LEN = 30;
const CHUNK_COUNT = 6;
const STRIPE_LEN = 5;
/** The playing strip sits this high above the world's ground. */
export const TRACK_RISE = 0.28;

/**
 * Endless playing strip made of recycled chunks: alternating turf stripes, lines, and coloured bed sides.
 * It is a raised strip sitting in the sport's themed world (see world/Scenery.ts). The player runs toward −Z;
 * a chunk that falls behind the camera is moved to the front of the line.
 */
export class Track {
  readonly group = new THREE.Group();
  private readonly chunks: THREE.Group[] = [];
  private frontZ = 0;

  constructor(private readonly theme: ArenaTheme, private readonly bed: string) {
    for (let i = 0; i < CHUNK_COUNT; i++) {
      const c = this.buildChunk();
      this.chunks.push(c);
      this.group.add(c);
    }
    this.reset();
  }

  /** Free GPU buffers (materials are shared via ToonMaterials and stay cached). */
  dispose(scene: THREE.Scene): void {
    scene.remove(this.group);
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
  }

  /** Put chunks back at the start line (new run). One chunk sits behind the line for the menu showcase camera. */
  reset(): void {
    this.chunks.forEach((c, i) => (c.position.z = -(i - 1) * CHUNK_LEN));
    this.frontZ = -(CHUNK_COUNT - 2) * CHUNK_LEN;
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
    const depth = TRACK_RISE + 0.3; // extends below the ground plane

    // Alternating turf stripes + yard lines
    const stripeGeo = new THREE.BoxGeometry(w, depth, STRIPE_LEN);
    const lineGeo = new THREE.BoxGeometry(w, 0.02, 0.12);
    const hashGeo = new THREE.BoxGeometry(0.08, 0.02, 0.5);
    for (let i = 0; i < CHUNK_LEN / STRIPE_LEN; i++) {
      const z = -i * STRIPE_LEN - STRIPE_LEN / 2;
      const stripe = new THREE.Mesh(stripeGeo, ToonMaterials.get(i % 2 ? t.turfAlt : t.turf));
      stripe.receiveShadow = true;
      stripe.position.set(0, -depth / 2, z);
      g.add(stripe);
      const line = new THREE.Mesh(lineGeo, ToonMaterials.get(t.lines));
      line.receiveShadow = true;
      line.position.set(0, 0.01, -i * STRIPE_LEN);
      g.add(line);
      for (const hx of [-1.4, 1.4]) {
        const hash = new THREE.Mesh(hashGeo, ToonMaterials.get(t.lines));
        hash.position.set(hx, 0.01, z);
        g.add(hash);
      }
    }
    // Bed sides + a crisp edge line so the strip reads as a raised field
    const sideGeo = new THREE.BoxGeometry(0.14, depth + 0.02, CHUNK_LEN);
    const edgeGeo = new THREE.BoxGeometry(0.16, 0.03, CHUNK_LEN);
    for (const side of [-1, 1]) {
      const bedSide = new THREE.Mesh(sideGeo, ToonMaterials.get(this.bed));
      bedSide.position.set(side * (TRACK_HALF_WIDTH + 0.07), -depth / 2, -CHUNK_LEN / 2);
      const edge = new THREE.Mesh(edgeGeo, ToonMaterials.get(t.lines));
      edge.position.set(side * (TRACK_HALF_WIDTH - 0.08), 0.015, -CHUNK_LEN / 2);
      g.add(bedSide, edge);
    }
    return g;
  }
}
