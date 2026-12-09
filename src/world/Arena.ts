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
    scene.add(this.sun, this.sun.target);
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.hemi, this.sun, this.sun.target);
    this.hemi.dispose();
    this.sun.dispose();
  }

  update(playerZ: number): void {
    this.sun.position.z = playerZ + 6;
    this.sun.target.position.set(0, 0, playerZ);
  }
}
