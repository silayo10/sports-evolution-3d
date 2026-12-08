import * as THREE from 'three';
import { ToonMaterials } from '../render/ToonMaterials';
import { addOutline } from '../render/Outline';
import { CanvasLabel } from '../render/CanvasLabel';
import { TRACK_HALF_WIDTH } from './Track';
import { BAND_LEN, BOSS_GAP, RAMP_BANDS, RAMP_HEIGHT, RAMP_SLOPE, rampStart } from '../systems/ramp';

export const BAND_COLORS: Record<number, string> = { 2: '#2f9bff', 3: '#2fd46b', 5: '#ff8a1f', 10: '#ffd23f' };
const THICK = 0.4;

/** Inclined multiplier bands (×2 → ×10) leading up to the boss platform. */
export class BonusRamp {
  readonly root = new THREE.Group();
  private readonly labels: CanvasLabel[] = [];

  constructor(levelLength: number) {
    const w = TRACK_HALF_WIDTH * 2;
    const angle = Math.atan(RAMP_SLOPE);
    const hyp = Math.hypot(BAND_LEN, BAND_LEN * RAMP_SLOPE);
    const start = rampStart(levelLength);
    RAMP_BANDS.forEach((mult, i) => {
      const d0 = start + i * BAND_LEN;
      const mid = d0 + BAND_LEN / 2;
      const band = new THREE.Mesh(new THREE.BoxGeometry(w, THICK, hyp), ToonMaterials.get(BAND_COLORS[mult]));
      band.rotation.x = angle;
      band.position.set(0, (mid - start) * RAMP_SLOPE - THICK / 2 + 0.02, -mid);
      addOutline(band, 0.05);
      const label = new CanvasLabel(5, 2.5, { px: 120 });
      label.set(`×${mult}`);
      label.mesh.rotation.x = -Math.PI / 2;
      label.mesh.position.y = THICK / 2 + 0.02;
      band.add(label.mesh);
      this.labels.push(label);
      // side pillars carry the multiplier too, so it reads from the chase camera
      for (const s of [-1, 1]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.2, 0.5), ToonMaterials.get(BAND_COLORS[mult]));
        pillar.position.set(s * (TRACK_HALF_WIDTH + 0.3), (d0 - start) * RAMP_SLOPE + 1.1, -d0);
        addOutline(pillar, 0.04);
        this.root.add(pillar);
      }
      this.root.add(band);
    });
    // Boss platform
    const platLen = BOSS_GAP + 10;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(w + 2, RAMP_HEIGHT, platLen), ToonMaterials.get('#4a5568'));
    plat.position.set(0, RAMP_HEIGHT / 2, -(start + RAMP_BANDS.length * BAND_LEN + platLen / 2));
    addOutline(plat, 0.05);
    this.root.add(plat);
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    for (const l of this.labels) l.dispose();
  }
}
