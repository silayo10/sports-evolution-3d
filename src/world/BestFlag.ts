import * as THREE from 'three';
import { ToonMaterials } from '../render/ToonMaterials';
import { addOutline } from '../render/Outline';
import { CanvasLabel } from '../render/CanvasLabel';
import { TRACK_HALF_WIDTH } from './Track';

/** Flag on the track edge marking the player's best depth in this world. */
export class BestFlag {
  readonly root = new THREE.Group();
  private readonly label = new CanvasLabel(2.2, 0.8, { pill: '#ff477e' });

  constructor() {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.4, 8), ToonMaterials.get('#f2f2f2'));
    pole.position.y = 1.7;
    addOutline(pole, 0.03);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.65, 0.05), ToonMaterials.get('#ff477e'));
    flag.position.set(0.5, 3.0, 0);
    addOutline(flag, 0.03);
    this.label.mesh.position.set(0, 3.95, 0.1);
    this.root.add(pole, flag, this.label.mesh);
    this.root.position.x = TRACK_HALF_WIDTH + 0.6;
    this.root.visible = false;
  }

  /** Place at a distance along the board; hidden when there is no record yet. */
  set(distance: number, pct: number): void {
    this.root.visible = pct > 0;
    this.root.position.z = -distance;
    this.label.set(`BEST ${pct}%`);
  }
}
