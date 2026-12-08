import * as THREE from 'three';
import type { ArenaTheme, TierConfig } from '../config/types';
import { buildModel } from '../render/ModelBuilder';
import { ToonMaterials } from '../render/ToonMaterials';
import { addOutline } from '../render/Outline';
import { TRACK_HALF_WIDTH } from '../world/Track';

const LIMIT = TRACK_HALF_WIDTH - 0.6;

/** Stylized athlete rig that runs forward and holds the current tier's launcher. */
export class Player {
  readonly root = new THREE.Group();
  /** Where projectiles spawn (child of the launcher mount). */
  readonly muzzle = new THREE.Object3D();
  private readonly body = new THREE.Group();
  private readonly legs: THREE.Mesh[] = [];
  private readonly mount = new THREE.Group();
  private launcher: THREE.Group | null = null;
  private runT = 0;
  private recoil = 0;
  private vx = 0;

  constructor(theme: ArenaTheme) {
    const part = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z = 0, outline = 0.03) => {
      const m = new THREE.Mesh(geo, ToonMaterials.get(color));
      m.position.set(x, y, z);
      addOutline(m, outline);
      return m;
    };
    for (const side of [-1, 1]) {
      const leg = part(new THREE.CapsuleGeometry(0.13, 0.45, 4, 10), '#f2f2f2', side * 0.17, 0.45);
      leg.geometry.translate(0, -0.3, 0); // pivot at hip
      leg.position.y = 0.75;
      this.legs.push(leg);
      this.body.add(leg);
    }
    this.body.add(part(new THREE.CapsuleGeometry(0.33, 0.45, 6, 14), theme.accent, 0, 1.15));
    this.body.add(part(new THREE.BoxGeometry(0.95, 0.22, 0.5), theme.accent, 0, 1.45));
    this.body.add(part(new THREE.SphereGeometry(0.27, 16, 12), '#f1c27d', 0, 1.82));
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 6, 20), ToonMaterials.get(theme.accent2));
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.9;
    this.body.add(band);
    this.body.add(part(new THREE.CapsuleGeometry(0.1, 0.4, 4, 8), theme.accent, -0.45, 1.15));

    this.mount.position.set(0.42, 1.2, -0.25);
    this.body.add(this.mount);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    this.root.add(shadow, this.body);
  }

  /** Swap the held equipment to a tier's launcher model. */
  setTier(tier: TierConfig): void {
    if (this.launcher) this.mount.remove(this.launcher);
    this.launcher = buildModel(tier.equipment);
    // Measure bounds while unparented so they are in the launcher's local space.
    this.launcher.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.launcher);
    this.mount.add(this.launcher);
    // muzzle sits just past the front-most point of the launcher
    this.muzzle.position.set(0, 0.05, box.min.z - 0.2);
    this.mount.add(this.muzzle);
  }

  /** Kick the launcher back + squash it for shot feedback. */
  kick(): void {
    this.recoil = 1;
  }

  get position(): THREE.Vector3 {
    return this.root.position;
  }

  update(dt: number, targetX: number, forwardSpeed: number): void {
    const p = this.root.position;
    const clamped = Math.max(-LIMIT, Math.min(LIMIT, targetX));
    const prevX = p.x;
    p.x += (clamped - p.x) * Math.min(1, dt * 14);
    this.vx = dt > 0 ? (p.x - prevX) / dt : 0;
    p.z -= forwardSpeed * dt;

    // Run cycle
    this.runT += dt * forwardSpeed * 1.1;
    const s = Math.sin(this.runT);
    this.legs[0].rotation.x = s * 0.8;
    this.legs[1].rotation.x = -s * 0.8;
    this.body.position.y = Math.abs(Math.cos(this.runT)) * 0.08;
    this.body.rotation.z += (-this.vx * 0.04 - this.body.rotation.z) * Math.min(1, dt * 10);
    this.body.rotation.x = -0.12;

    // Recoil: push back + squash, spring forward
    this.recoil = Math.max(0, this.recoil - dt * 10);
    if (this.launcher) {
      const r = this.recoil;
      this.launcher.position.z = r * 0.18;
      this.launcher.scale.set(1 + r * 0.15, 1 + r * 0.15, 1 - r * 0.2);
    }
  }
}
