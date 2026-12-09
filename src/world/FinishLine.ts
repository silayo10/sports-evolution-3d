import * as THREE from 'three';
import { ToonMaterials } from '../render/ToonMaterials';
import { addOutline } from '../render/Outline';
import { TRACK_HALF_WIDTH } from './Track';
import { CanvasLabel } from '../render/CanvasLabel';

/** Checkered arch + floor stripe at the end of the level. */
export class FinishLine {
  readonly root = new THREE.Group();

  constructor(z: number, accent: string, title?: string) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 32;
    const ctx = c.getContext('2d')!;
    for (let x = 0; x < 16; x++) {
      for (let y = 0; y < 2; y++) {
        ctx.fillStyle = (x + y) % 2 ? '#111' : '#fff';
        ctx.fillRect(x * 16, y * 16, 16, 16);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const w = TRACK_HALF_WIDTH * 2;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, 1), new THREE.MeshBasicMaterial({ map: tex }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.02;
    const banner = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.9, 0.2), [
      ToonMaterials.get(accent), ToonMaterials.get(accent), ToonMaterials.get(accent),
      ToonMaterials.get(accent), new THREE.MeshBasicMaterial({ map: tex }), ToonMaterials.get(accent),
    ]);
    banner.position.y = 4.2;
    addOutline(banner, 0.05);
    this.root.add(floor, banner);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 4.6, 12), ToonMaterials.get('#f2f2f2'));
      post.position.set(s * (TRACK_HALF_WIDTH + 0.3), 2.3, 0);
      addOutline(post, 0.05);
      this.root.add(post);
    }
    if (title) {
      const label = new CanvasLabel(7, 1.1, { px: 64 });
      label.set(title);
      label.mesh.position.set(0, 5.25, 0.12);
      this.root.add(label.mesh);
    }
    this.root.position.z = z;
  }
}
