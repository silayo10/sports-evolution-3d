import * as THREE from 'three';
import type { ArenaTheme, ModelSpec, TierConfig } from '../config/types';
import type { ResolvedJersey } from '../config/jerseys';
import { buildModel } from '../render/ModelBuilder';
import { castShadows } from '../render/Quality';
import { TRACK_HALF_WIDTH } from '../world/Track';
import { MOUNT } from './athlete';
import { ProceduralVisual, type AthleteVisual } from './AthleteVisual';

const LIMIT = TRACK_HALF_WIDTH - 0.6;
const SWAP_TIME = 0.5;
/** Hand-held balls are drawn smaller than the (deliberately chunky) thrown ones. */
const HELD_SCALE = 0.45;
/** Hand-thrown balls fly no higher than this above the feet (the release point is over the head). */
const MAX_LAUNCH_Y = 1.7;

function elasticOut(t: number): number {
  if (t >= 1) return 1;
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
}

/**
 * The hero: movement, launcher (swap animation + recoil) and squash-and-stretch.
 * With `holdsBall` (kit.hold = 'ball') there is no launcher: the current ball sits in the throwing hand,
 * disappears at release and comes back with the next wind-up.
 * What the athlete looks like is an AthleteVisual (rigged character, or the procedural fallback).
 */
export class Player {
  readonly root = new THREE.Group();
  /** Where projectiles spawn (child of the launcher mount). */
  readonly muzzle = new THREE.Object3D();
  readonly visual: AthleteVisual;
  private readonly body = new THREE.Group();
  private readonly mount = new THREE.Group();
  private launcher: THREE.Group | null = null;
  private oldLauncher: THREE.Group | null = null;
  private swapT = 1;
  private recoil = 0;
  private vx = 0;
  private squash = 0;
  private squashV = 0;
  private readonly tmp = new THREE.Vector3();

  private ballInHand = true;
  /** Blob shadow (used when real shadows are off). */
  private blob!: THREE.Mesh;

  constructor(theme: ArenaTheme, visual?: AthleteVisual, readonly holdsBall = false) {
    this.visual = visual ?? new ProceduralVisual(theme);
    this.body.add(this.visual.object);
    this.mount.position.set(...MOUNT);
    this.mount.add(this.muzzle);
    this.body.add(this.mount);
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    this.blob = shadow;
    this.root.add(shadow, this.body);
  }

  /**
   * Swap the held equipment (or, for hand throwers, the ball in hand: pass the skinned projectile spec).
   * `animate` plays the shrink-out / elastic pop-in transform.
   */
  setTier(tier: TierConfig, animate = false, ball?: ModelSpec): void {
    if (this.oldLauncher) this.mount.remove(this.oldLauncher);
    this.oldLauncher = null;
    if (this.launcher) {
      if (animate) this.oldLauncher = this.launcher;
      else this.mount.remove(this.launcher);
    }
    let next: THREE.Group;
    if (this.holdsBall) {
      next = new THREE.Group();
      const held = buildModel(ball ?? tier.projectile);
      held.scale.setScalar(HELD_SCALE);
      held.rotation.x = -0.5; // nose tipped up, like a QB's grip
      next.add(held);
      this.muzzle.position.set(0, 0, 0);
    } else {
      next = buildModel(tier.equipment);
      next.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(next);
      this.muzzle.position.set(0, 0.05, box.min.z - 0.2);
    }
    this.mount.add(next);
    this.launcher = next;
    this.swapT = animate ? 0 : 1;
    if (animate) this.bounce(1);
  }

  /** Real shadow map on: drop the fake blob and let the body cast. */
  setRealShadows(on: boolean): void {
    this.blob.visible = !on;
    castShadows(this.body, on);
  }

  /** Hide the launcher (store showcase: it would cover the jersey). */
  showLauncher(on: boolean): void {
    this.mount.visible = on;
    this.visual.setHolding(on);
  }

  setJersey(j: ResolvedJersey): void {
    this.visual.setJersey(j);
  }

  /** Muzzle position relative to the runner's feet (ignores run bob). */
  muzzleLocal(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.mount.position).add(this.muzzle.position);
  }

  /** Where the next throw leaves from, in world space. */
  launchPoint(out: THREE.Vector3, fromHand = false): THREE.Vector3 {
    this.muzzle.getWorldPosition(out);
    if (this.holdsBall && !fromHand) out.y = Math.min(out.y, this.root.position.y + MAX_LAUNCH_Y);
    return out;
  }

  /** Hand throwers: the ball comes back into the hand and the throw motion starts (release in `lead` s). */
  windup(lead: number): void {
    this.ballInHand = true;
    this.visual.windup(lead);
  }

  /** Kick the launcher back + squash it for shot feedback, and play the throw motion. */
  kick(): void {
    this.recoil = 1;
    if (this.holdsBall) this.ballInHand = false;
    this.visual.onThrow();
  }

  /** Squash-and-stretch the whole body (gate pass, tier up). */
  bounce(amount: number): void {
    this.squashV += amount * 9;
  }

  get position(): THREE.Vector3 {
    return this.root.position;
  }

  reset(): void {
    this.root.position.set(0, 0, 0);
    this.squash = this.squashV = 0;
  }

  dispose(): void {
    this.visual.dispose();
  }

  update(dt: number, targetX: number, forwardSpeed: number): void {
    const p = this.root.position;
    const clamped = Math.max(-LIMIT, Math.min(LIMIT, targetX));
    const prevX = p.x;
    p.x += (clamped - p.x) * Math.min(1, dt * 14);
    this.vx = dt > 0 ? (p.x - prevX) / dt : 0;
    p.z -= forwardSpeed * dt;

    this.visual.update(dt, forwardSpeed);
    this.body.rotation.z += (-this.vx * 0.03 - this.body.rotation.z) * Math.min(1, dt * 10);
    if (this.holdsBall && this.visual.handPosition(this.tmp, this.root)) this.mount.position.copy(this.tmp);
    else if (!this.holdsBall && this.visual.mountPosition(this.tmp, this.root)) this.mount.position.copy(this.tmp);
    else this.mount.position.set(...MOUNT);

    // Damped spring squash
    this.squashV += (-220 * this.squash - 14 * this.squashV) * dt;
    this.squash += this.squashV * dt;
    const q = Math.max(-0.5, Math.min(0.5, this.squash));
    this.body.scale.set(1 + q * 0.35, 1 - q * 0.45, 1 + q * 0.35);

    // Tier swap: old launcher spins + shrinks out, new one pops in elastically
    if (this.swapT < 1) this.swapT = Math.min(1, this.swapT + dt / SWAP_TIME);
    if (this.oldLauncher) {
      const k = Math.max(0, 1 - this.swapT * 3);
      this.oldLauncher.scale.setScalar(k);
      this.oldLauncher.rotation.y += dt * 25;
      if (k === 0) {
        this.mount.remove(this.oldLauncher);
        this.oldLauncher = null;
      }
    }

    // Recoil: push back + squash, spring forward
    this.recoil = Math.max(0, this.recoil - dt * 10);
    if (this.launcher && this.holdsBall) {
      this.launcher.visible = this.ballInHand;
      this.launcher.scale.setScalar(elasticOut(this.swapT));
    } else if (this.launcher) {
      const r = this.recoil;
      const grow = elasticOut(this.swapT);
      this.launcher.position.z = r * 0.18;
      this.launcher.scale.set(grow * (1 + r * 0.15), grow * (1 + r * 0.15), grow * (1 - r * 0.2));
    }
  }
}
