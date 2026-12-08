import * as THREE from 'three';
import type { ArenaTheme, TierConfig } from '../config/types';
import { InstancedModel } from '../render/InstancedModel';
import { TRACK_HALF_WIDTH } from '../world/Track';
import { squadMemberSpec } from './athlete';

export const MAX_FOLLOWERS = 24;
export const FOLLOWER_SCALE = 0.8;
const LIMIT = TRACK_HALF_WIDTH - 0.45;

interface Member {
  pos: THREE.Vector3;
  scale: number;
  phase: number;
}

/** Sunflower-packed formation around the leader. Index 0 is closest. */
const FORMATION: THREE.Vector2[] = Array.from({ length: MAX_FOLLOWERS }, (_, k) => {
  const i = k + 1;
  const r = 0.5 * Math.sqrt(i);
  const a = i * 2.39996;
  // squashed in Z so the pack spreads sideways instead of toward the camera
  return new THREE.Vector2(r * Math.sin(a) * 1.15, r * Math.cos(a) * 0.55 + 0.2);
});

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();

/** Instanced crowd of teammates that follow the leader (Mob Control–style squad). */
export class Squad {
  private model: InstancedModel | null = null;
  private readonly members: Member[] = [];
  private visible = 0;
  private t = 0;
  /** Muzzle offset from a member's feet (scaled). */
  private readonly muzzleLocal = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene) {
    for (let i = 0; i < MAX_FOLLOWERS; i++) {
      this.members.push({ pos: new THREE.Vector3(), scale: 0, phase: Math.random() * Math.PI * 2 });
    }
  }

  get followerCount(): number {
    return this.visible;
  }

  setTier(theme: ArenaTheme, tier: TierConfig, leaderMuzzleLocal: THREE.Vector3): void {
    this.model?.dispose();
    this.model = new InstancedModel(this.scene, squadMemberSpec(theme, tier), MAX_FOLLOWERS, FOLLOWER_SCALE);
    this.muzzleLocal.copy(leaderMuzzleLocal).multiplyScalar(FOLLOWER_SCALE);
  }

  /**
   * Sync visible followers to the squad count (leader counts as 1).
   * Returns world positions of members that were removed (for puff FX).
   */
  setCount(count: number, leader: THREE.Vector3): THREE.Vector3[] {
    const next = Math.min(MAX_FOLLOWERS, Math.max(0, count - 1));
    const removed: THREE.Vector3[] = [];
    for (let i = next; i < this.visible; i++) removed.push(this.members[i].pos.clone());
    for (let i = this.visible; i < next; i++) {
      const m = this.members[i];
      m.pos.set(leader.x, leader.y, leader.z + 0.5);
      m.scale = 0;
    }
    this.visible = next;
    return removed;
  }

  /** World-space muzzle of follower i. */
  muzzleOf(i: number, out: THREE.Vector3): THREE.Vector3 {
    const m = this.members[i];
    return out.copy(m.pos).add(this.muzzleLocal);
  }

  /** Approximate head position of follower i (for FX). */
  positionOf(i: number): THREE.Vector3 {
    return this.members[i].pos;
  }

  update(dt: number, leader: THREE.Vector3, running: boolean): void {
    this.t += dt;
    for (let i = 0; i < this.visible; i++) {
      const m = this.members[i];
      const f = FORMATION[i];
      const tx = Math.max(-LIMIT, Math.min(LIMIT, leader.x + f.x));
      const k = Math.min(1, dt * (9 - (i % 5)));
      m.pos.x += (tx - m.pos.x) * k;
      m.pos.z = leader.z + f.y;
      m.pos.y = leader.y;
      m.scale += (1 - m.scale) * Math.min(1, dt * 10);
    }
    if (!this.model) return;
    for (let i = 0; i < this.visible; i++) {
      const m = this.members[i];
      const bob = running ? Math.abs(Math.sin(this.t * 12 + m.phase)) * 0.12 : 0;
      tmpP.set(m.pos.x, m.pos.y + bob, m.pos.z);
      tmpQ.identity();
      const s = FOLLOWER_SCALE * m.scale;
      tmpS.set(s, s, s);
      tmpM.compose(tmpP, tmpQ, tmpS);
      this.model.setMatrixAt(i, tmpM);
    }
    this.model.commit(this.visible);
  }

  dispose(): void {
    this.model?.dispose();
    this.model = null;
  }
}
