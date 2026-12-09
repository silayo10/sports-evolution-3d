import * as THREE from 'three';

/** Third-person chase camera with lagged lateral follow and decaying shake. */
export class CameraRig {
  private shake = 0;
  private readonly offset = new THREE.Vector3(0, 6.5, 8.5);
  private readonly lookAhead = new THREE.Vector3(0, 0.5, -10);
  private lateral = 0;
  private zoom = 0;
  private zoomTarget = 0;
  private show = 0;
  private showTarget = 0;
  private readonly chasePos = new THREE.Vector3();
  private readonly chaseLook = new THREE.Vector3();
  private readonly showPos = new THREE.Vector3();
  private readonly showLook = new THREE.Vector3();
  /** Cinematic focus (boss intro): swing to look at `focusAt` from `focusFrom`. */
  private focus = 0;
  private focusTarget = 0;
  private readonly focusFrom = new THREE.Vector3();
  private readonly focusAt = new THREE.Vector3();
  private readonly tmpLook = new THREE.Vector3();

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  /** Add trauma 0..1; shake magnitude decays over time. */
  addShake(amount: number): void {
    this.shake = Math.min(1, this.shake + amount);
  }

  /** 0 = tight on the runner, 1 = pulled back for a full squad. */
  setZoom(z: number): void {
    this.zoomTarget = Math.max(0, Math.min(1, z));
  }

  /** Store "showcase": swing around to a front three-quarter view of the athlete. */
  setShowcase(on: boolean): void {
    this.showTarget = on ? 1 : 0;
  }

  /** Cinematic shot: camera at `from` looking at `at` (null = back to the chase camera). */
  setFocus(from: THREE.Vector3 | null, at?: THREE.Vector3): void {
    this.focusTarget = from ? 1 : 0;
    if (from && at) {
      this.focusFrom.copy(from);
      this.focusAt.copy(at);
    }
  }

  update(dt: number, target: THREE.Vector3): void {
    this.focus += (this.focusTarget - this.focus) * Math.min(1, dt * 5);
    this.zoom += (this.zoomTarget - this.zoom) * Math.min(1, dt * 2);
    this.show += (this.showTarget - this.show) * Math.min(1, dt * 4);
    // Follow only part of the player's lateral motion so the track stays framed.
    this.lateral += (target.x * 0.55 - this.lateral) * Math.min(1, dt * 6);
    this.chasePos.set(
      this.lateral + this.offset.x,
      target.y + this.offset.y + this.zoom * 2.5,
      target.z + this.offset.z + this.zoom * 3.5,
    );
    this.chaseLook.set(this.lateral * 0.8 + this.lookAhead.x, target.y + this.lookAhead.y, target.z + this.lookAhead.z);
    // in front of the athlete (they face −Z), slightly to their left, looking low so they sit in the upper half
    this.showPos.set(target.x + 1.8, target.y + 1.75, target.z - 5.0);
    this.showLook.set(target.x + 0.15, target.y + 0.2, target.z);
    const k = this.show * this.show * (3 - 2 * this.show);
    this.camera.position.lerpVectors(this.chasePos, this.showPos, k);
    this.tmpLook.copy(this.chaseLook).lerp(this.showLook, k);
    if (this.focus > 0.001) {
      const f = this.focus * this.focus * (3 - 2 * this.focus);
      this.camera.position.lerp(this.focusFrom, f);
      this.tmpLook.lerp(this.focusAt, f);
    }
    this.camera.lookAt(this.tmpLook);
    if (this.shake > 0) {
      const s = this.shake * this.shake * 0.35;
      this.camera.position.x += (Math.random() * 2 - 1) * s;
      this.camera.position.y += (Math.random() * 2 - 1) * s;
      this.shake = Math.max(0, this.shake - dt * 2.5);
    }
  }
}
