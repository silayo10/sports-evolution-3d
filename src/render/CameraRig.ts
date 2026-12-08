import * as THREE from 'three';

/** Third-person chase camera with lagged lateral follow and decaying shake. */
export class CameraRig {
  private shake = 0;
  private readonly offset = new THREE.Vector3(0, 6.5, 8.5);
  private readonly lookAhead = new THREE.Vector3(0, 0.5, -10);
  private lateral = 0;
  private zoom = 0;
  private zoomTarget = 0;

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  /** Add trauma 0..1; shake magnitude decays over time. */
  addShake(amount: number): void {
    this.shake = Math.min(1, this.shake + amount);
  }

  /** 0 = tight on the runner, 1 = pulled back for a full squad. */
  setZoom(z: number): void {
    this.zoomTarget = Math.max(0, Math.min(1, z));
  }

  update(dt: number, target: THREE.Vector3): void {
    this.zoom += (this.zoomTarget - this.zoom) * Math.min(1, dt * 2);
    // Follow only part of the player's lateral motion so the track stays framed.
    this.lateral += (target.x * 0.55 - this.lateral) * Math.min(1, dt * 6);
    this.camera.position.set(
      this.lateral + this.offset.x,
      target.y + this.offset.y + this.zoom * 2.5,
      target.z + this.offset.z + this.zoom * 3.5,
    );
    this.camera.lookAt(this.lateral * 0.8 + this.lookAhead.x, target.y + this.lookAhead.y, target.z + this.lookAhead.z);
    if (this.shake > 0) {
      const s = this.shake * this.shake * 0.35;
      this.camera.position.x += (Math.random() * 2 - 1) * s;
      this.camera.position.y += (Math.random() * 2 - 1) * s;
      this.shake = Math.max(0, this.shake - dt * 2.5);
    }
  }
}
