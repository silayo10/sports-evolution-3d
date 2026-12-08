import * as THREE from 'three';
import type { ObstacleConfig } from '../config/types';
import { buildModel } from '../render/ModelBuilder';
import { CanvasLabel } from '../render/CanvasLabel';
import { fmt } from '../ui/format';

/** Destructible barrier with a floating HP counter. */
export class Obstacle {
  readonly root = new THREE.Group();
  readonly model: THREE.Group;
  readonly maxHp: number;
  hp: number;
  readonly x: number;
  readonly z: number;
  readonly halfWidth: number;
  readonly halfDepth: number;
  readonly height: number;
  readonly colors: string[];
  alive = true;
  /** Destroyed by projectiles (pays coins) rather than smashed by the runner. */
  shotDown = false;
  private readonly label: CanvasLabel;
  private wobble = 0;
  private wobbleT = 0;

  constructor(cfg: ObstacleConfig, x: number, z: number, hp: number) {
    this.x = x;
    this.z = z;
    this.hp = this.maxHp = hp;
    this.colors = [...new Set(cfg.model.parts.map((p) => p.color))];
    this.model = buildModel(cfg.model);
    this.model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.model);
    this.halfWidth = Math.max(0.5, (box.max.x - box.min.x) / 2);
    this.halfDepth = Math.max(0.3, (box.max.z - box.min.z) / 2);
    this.height = box.max.y;
    this.label = new CanvasLabel(2.2, 0.85, { pill: 'rgba(20,24,40,0.85)' });
    this.label.mesh.position.set(0, this.height + 0.7, 0);
    this.label.set(fmt(hp));
    this.root.add(this.model, this.label.mesh);
    this.root.position.set(x, 0, z);
  }

  /** Returns true if this hit destroyed it. */
  damage(amount: number): boolean {
    if (!this.alive) return false;
    this.hp -= amount;
    this.wobble = Math.min(1, this.wobble + 0.25);
    if (this.hp <= 0) {
      this.hp = 0;
      this.shotDown = true;
      this.destroy();
      return true;
    }
    this.label.set(fmt(Math.ceil(this.hp)));
    return false;
  }

  destroy(): void {
    this.alive = false;
    this.root.visible = false;
  }

  update(dt: number): void {
    if (!this.alive || this.wobble <= 0) return;
    this.wobbleT += dt;
    const s = Math.sin(this.wobbleT * 35) * this.wobble;
    // squash-and-stretch on hit
    this.model.scale.set(1 + s * 0.12, 1 - s * 0.15, 1 + s * 0.12);
    this.wobble = Math.max(0, this.wobble - dt * 4);
    if (this.wobble === 0) this.model.scale.set(1, 1, 1);
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    this.label.dispose();
  }
}
