import * as THREE from 'three';

/** Third-person chase camera with lagged lateral follow and decaying shake. */
export class CameraRig {
  private shake = 0;
  private readonly offset = new THREE.Vector3(0, 6.5, 8.5);
  private readonly lookAhead = new THREE.Vector3(0, 0.5, -10);
  private lateral = 0;

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  /** Add trauma 0..1; shake magnitude decays over time. */
  addShake(amount: number): void {
    this.shake = Math.min(1, this.shake + amount);
  }

  update(dt: number, target: THREE.Vector3): void {
    // Follow only part of the player's lateral motion so the track stays framed.
    this.lateral += (target.x * 0.55 - this.lateral) * Math.min(1, dt * 6);
    this.camera.position.set(this.lateral + this.offset.x, target.y + this.offset.y, target.z + this.offset.z);
    this.camera.lookAt(this.lateral * 0.8 + this.lookAhead.x, target.y + this.lookAhead.y, target.z + this.lookAhead.z);
    if (this.shake > 0) {
      const s = this.shake * this.shake * 0.35;
      this.camera.position.x += (Math.random() * 2 - 1) * s;
      this.camera.position.y += (Math.random() * 2 - 1) * s;
      this.shake = Math.max(0, this.shake - dt * 2.5);
    }
  }
}
