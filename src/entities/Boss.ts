import * as THREE from 'three';
import type { BossConfig } from '../config/types';
import { buildModel } from '../render/ModelBuilder';

const TARGET_WIDTH = 9; // wider than the track: it should feel giant
const MAX_HEIGHT = 4.6; // but tall single-character bosses must stay in frame
const GRAVITY = 18;

interface Debris {
  obj: THREE.Object3D;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
}

/** Giant end-of-level boss: idle breathing, hit wobble, low-HP shake, exploding death. */
export class Boss {
  readonly root = new THREE.Group();
  private readonly model: THREE.Group;
  readonly maxHp: number;
  hp: number;
  /** Current centre z (the boss marches toward the hero during the fight). */
  z: number;
  readonly startZ: number;
  readonly baseY: number;
  readonly halfWidth: number;
  readonly halfDepth: number;
  readonly height: number;
  readonly colors: string[];
  alive = true;
  private t = 0;
  private wobble = 0;
  private debris: Debris[] = [];
  /** Slam wind-up progress 0..1 (−1 = idle) and the squash after it lands (−1 = idle). */
  private windT = -1;
  private windTime = 0.45;
  private slamT = -1;

  constructor(cfg: BossConfig, z: number, baseY: number, hp: number) {
    this.hp = this.maxHp = hp;
    this.z = this.startZ = z;
    this.baseY = baseY;
    this.colors = [...new Set(cfg.model.parts.map((p) => p.color))];
    this.model = buildModel(cfg.model);
    // Boss specs are authored like everything else (front = -Z); the boss faces the runner (+Z).
    this.model.rotation.y = Math.PI;
    this.model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.model);
    const scale = Math.min(TARGET_WIDTH / (box.max.x - box.min.x), MAX_HEIGHT / box.max.y);
    this.model.scale.setScalar(scale);
    this.halfWidth = ((box.max.x - box.min.x) * scale) / 2;
    this.halfDepth = ((box.max.z - box.min.z) * scale) / 2;
    this.height = box.max.y * scale;
    this.root.add(this.model);
    this.root.position.set(0, baseY, z);
  }

  /** World point at the center of the boss's front face. */
  get aimPoint(): THREE.Vector3 {
    return new THREE.Vector3(0, this.baseY + this.height * 0.55, this.z + this.halfDepth);
  }

  get frontZ(): number {
    return this.z + this.halfDepth;
  }

  /** Stomp `dz` metres toward the hero (+Z). */
  march(dz: number): void {
    this.z += dz;
    this.root.position.z = this.z;
  }

  /** Staggered by a swat: undo `share` of the distance marched so far. */
  pushBack(share: number): void {
    this.z = this.startZ + (this.z - this.startZ) * (1 - share);
    this.root.position.z = this.z;
    this.wobble = 1;
  }

  /** Telegraph a ground slam: rear back over `time` seconds (Game lands the slam when it's done). */
  windup(time: number): void {
    this.windT = 0;
    this.windTime = time;
  }

  /** The slam lands: squash down hard, then recover. */
  slam(): void {
    this.windT = -1;
    this.slamT = 0;
  }

  /** Returns true when this hit is the killing blow. */
  hit(amount: number): boolean {
    if (!this.alive) return false;
    this.hp -= amount;
    this.wobble = Math.min(1, this.wobble + 0.08);
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this.explode();
      return true;
    }
    return false;
  }

  private explode(): void {
    for (const child of [...this.model.children]) {
      const dir = child.position.clone().setY(0).normalize();
      this.debris.push({
        obj: child,
        vel: new THREE.Vector3(dir.x * 8 + (Math.random() - 0.5) * 6, 8 + Math.random() * 8, -4 - Math.random() * 8),
        spin: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10),
      });
    }
  }

  update(dt: number): void {
    this.t += dt;
    if (this.alive) {
      const breathe = Math.sin(this.t * 3) * 0.03;
      const w = Math.sin(this.t * 40) * this.wobble;
      let lean = 0;
      let rear = 0;
      if (this.windT >= 0) {
        this.windT = Math.min(1, this.windT + dt / this.windTime);
        rear = this.windT;
        lean = -0.16 * this.windT; // rears back (front is +Z after the 180° turn)
      } else if (this.slamT >= 0) {
        this.slamT += dt / 0.3;
        const k = Math.max(0, 1 - this.slamT);
        rear = -0.9 * k; // squashed flat into the ground, springing back
        lean = 0.12 * k;
        if (this.slamT >= 1) this.slamT = -1;
      }
      this.root.rotation.x = lean;
      this.root.scale.set(1 + w * 0.04 - rear * 0.04, 1 + breathe - w * 0.05 + rear * 0.12, 1);
      // nervous shake when low
      const low = 1 - this.hp / this.maxHp;
      this.root.position.x = low > 0.7 ? (Math.random() - 0.5) * 0.15 * low : 0;
      this.wobble = Math.max(0, this.wobble - dt * 3);
      return;
    }
    for (const d of this.debris) {
      d.vel.y -= GRAVITY * dt;
      d.obj.position.addScaledVector(d.vel, dt / this.model.scale.x);
      d.obj.rotation.x += d.spin.x * dt;
      d.obj.rotation.y += d.spin.y * dt;
      d.obj.rotation.z += d.spin.z * dt;
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
  }
}
