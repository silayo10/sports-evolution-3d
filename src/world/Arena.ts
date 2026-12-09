import * as THREE from 'three';
import type { ArenaTheme } from '../config/types';

/** Sky, fog and lights for a sport's arena. Light rig follows the player. */
export class Arena {
  readonly sun: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;

  constructor(scene: THREE.Scene, theme: ArenaTheme) {
    scene.background = new THREE.Color(theme.sky);
    scene.fog = new THREE.Fog(theme.sky, 60, 175);
    this.hemi = new THREE.HemisphereLight(theme.sky, theme.turf, 1.3);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.2);
    this.sun.position.set(-4, 10, 6);
    // Shadow map follows the hero: a tight box around them keeps it sharp and cheap (enabled by graphics level).
    const sc = this.sun.shadow.camera;
    sc.left = -10;
    sc.right = 10;
    sc.top = 18;
    sc.bottom = -12;
    sc.near = 1;
    sc.far = 40;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.03;
    scene.add(this.sun, this.sun.target);
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.hemi, this.sun, this.sun.target);
    this.hemi.dispose();
    this.sun.dispose();
  }

  update(playerZ: number): void {
    this.sun.position.set(-4, 10, playerZ + 6);
    this.sun.target.position.set(0, 0, playerZ);
  }
}
