import * as THREE from 'three';
import { solveArm } from '../render/ArmIK';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { ArenaTheme, SportConfig, ThrowStyle } from '../config/types';
import type { ResolvedJersey } from '../config/jerseys';
import type { CharacterAssets } from '../render/CharacterAssets';
import { ToonMaterials, withRim } from '../render/ToonMaterials';
import { addOutline, outlineExtrudeMaterial } from '../render/Outline';
import { buildModel } from '../render/ModelBuilder';
import {
  dressJersey, garmentGeometry, garmentMaterial, numberTexture, type GarmentKind, type GarmentMaterial,
} from '../render/Uniform';

/** What Player needs from a body: an object to show, a hand to hold the launcher, and animation hooks. */
export interface AthleteVisual {
  readonly object: THREE.Object3D;
  /** Launcher mount for this frame in `root`-local space; false = use the default MOUNT. */
  mountPosition(out: THREE.Vector3, root: THREE.Object3D): boolean;
  /** Exact throwing-hand position in `root` space (hand-held balls). False if there is no hand bone. */
  handPosition(out: THREE.Vector3, root: THREE.Object3D): boolean;
  update(dt: number, speed: number): void;
  /** Hand-thrown balls: start the throw so the release lands `lead` seconds from now. */
  windup(lead: number): void;
  /** Hand-held ball shown (false hides it, e.g. store showcase): arms drop any ball-holding pose. */
  setHolding(on: boolean): void;
  onThrow(): void;
  celebrate(win: boolean): void;
  stumble(): void;
  setJersey(j: ResolvedJersey): void;
  dispose(): void;
}

/** Fallback: the original shape-built athlete (used if character files fail to load). */
export class ProceduralVisual implements AthleteVisual {
  readonly object = new THREE.Group();
  private readonly legs: THREE.Mesh[] = [];
  private readonly torso: THREE.Mesh;
  private readonly pads: THREE.Mesh;
  private runT = 0;

  constructor(theme: ArenaTheme) {
    const part = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z = 0) => {
      const m = new THREE.Mesh(geo, ToonMaterials.get(color));
      m.position.set(x, y, z);
      addOutline(m, 0.03);
      return m;
    };
    for (const side of [-1, 1]) {
      const leg = part(new THREE.CapsuleGeometry(0.13, 0.45, 4, 10), '#f2f2f2', side * 0.17, 0.45);
      leg.geometry.translate(0, -0.3, 0);
      leg.position.y = 0.75;
      this.legs.push(leg);
      this.object.add(leg);
    }
    this.torso = part(new THREE.CapsuleGeometry(0.33, 0.45, 6, 14), theme.accent, 0, 1.15);
    this.pads = part(new THREE.BoxGeometry(0.95, 0.22, 0.5), theme.accent, 0, 1.45);
    this.object.add(this.torso, this.pads, part(new THREE.SphereGeometry(0.27, 16, 12), '#f1c27d', 0, 1.82));
    this.object.add(part(new THREE.CapsuleGeometry(0.1, 0.4, 4, 8), theme.accent, -0.45, 1.15));
  }

  handPosition(): boolean {
    return false;
  }

  windup(): void {}

  setHolding(): void {}

  mountPosition(): boolean {
    return false;
  }

  update(dt: number, speed: number): void {
    this.runT += dt * speed * 1.1;
    const s = Math.sin(this.runT);
    this.legs[0].rotation.x = s * 0.8;
    this.legs[1].rotation.x = -s * 0.8;
  }

  onThrow(): void {}
  celebrate(): void {}
  stumble(): void {}

  setJersey(j: ResolvedJersey): void {
    this.torso.material = ToonMaterials.get(j.primary);
    this.pads.material = ToonMaterials.get(j.secondary);
  }

  dispose(): void {}
}

/** Clip per throw style ('kick' is procedural: there is no kick clip in the CC0 library). */
const THROW_CLIP: Record<ThrowStyle, string | null> = {
  overhand: 'OverhandThrow',
  swing: 'Sword_Regular_A', // diagonal swing: bats, rackets
  swingLow: 'Sword_Regular_B', // low wide sweep: hockey sticks
  overhead: 'Sword_Regular_C', // wind up high and chop through: golf drive, volleyball spike
  push: 'Spell_Simple_Shoot',
  jab: 'Punch_Cross',
  kick: null,
  shot: null,
};
const UPPER = /^(spine_02|spine_03|neck_01|Head|clavicle_[lr]|upperarm_[lr]|lowerarm_[lr]|hand_[lr])\./;
/** Fraction of the procedural jump shot at which the ball leaves the hand. */
const SHOT_RELEASE = 0.45;
/** Seconds one throw animation takes on screen (clips are sped up to fit). */
const THROW_TIME = 0.55;
/**
 * Where in each clip the ball leaves the hand (0..1), measured by sampling hand_r over the clip:
 * OverhandThrow winds up (hand back + up) until ~0.2, passes over the head at 0.25, follows through by 0.3.
 */
const RELEASE_FRAC: Partial<Record<ThrowStyle, number>> = { overhand: 0.25, shot: SHOT_RELEASE };

/*
 * Procedural poses, in athlete space (X right, Y up, front −Z; metres at build 1.0). Arms reach ~0.62 m from a
 * shoulder at ~(±0.2, 1.55, 0); targets past that are clamped to a straight arm.
 */
/** Basketball jump shot (right hand): set point at the chest → load above the forehead → release up and out. */
const SHOT_KEYS: [number, THREE.Vector3][] = [
  [0, new THREE.Vector3(0.16, 1.3, -0.4)],
  [0.32, new THREE.Vector3(0.14, 1.78, -0.16)],
  [SHOT_RELEASE, new THREE.Vector3(0.16, 2.1, -0.45)],
  [0.72, new THREE.Vector3(0.16, 2.08, -0.5)],
  [1, new THREE.Vector3(0.18, 1.6, -0.4)],
];
/** Guide hand rides on the side of the ball until the release. */
const GUIDE_OFFSET = new THREE.Vector3(-0.2, -0.02, 0.06);
/** Volleyball: the left hand holds the ball up in front, where the right arm's swing comes over the top. */
const HOLD_UP = new THREE.Vector3(0.02, 1.95, -0.38);
const POLE_SHOT = new THREE.Vector3(0.35, -0.5, -1);
const POLE_GUIDE = new THREE.Vector3(-1, -0.3, -0.2);
const POLE_HOLD = new THREE.Vector3(-1, -0.6, -0.4);
/** Ball centre relative to the holding hand bone (the palm is under / behind the ball), athlete space. */
const BALL_IN_HAND: Partial<Record<ThrowStyle, THREE.Vector3>> = { shot: new THREE.Vector3(0, 0.12, -0.06) };
const BALL_ON_LEFT = new THREE.Vector3(0, 0.13, -0.03);

function keyAt(keys: [number, THREE.Vector3][], t: number, out: THREE.Vector3): THREE.Vector3 {
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, a] = keys[i - 1];
      const [t1, b] = keys[i];
      const u = THREE.MathUtils.smoothstep((t - t0) / (t1 - t0), 0, 1);
      return out.lerpVectors(a, b, u);
    }
  }
  return out.copy(keys[keys.length - 1][1]);
}
const ik = { target: new THREE.Vector3(), pole: new THREE.Vector3(), tmp: new THREE.Vector3() };
/** The athlete model is 1.81 m; scale up to match the camera framing tuned for the old 2 m rig. */
const ATHLETE_SCALE = 1.1;

/**
 * The rigged CC0 athlete, dressed for a sport: generated uniform, gear on bones, back number,
 * and an AnimationMixer with idle / run / sprint plus upper-body throws layered over running.
 */
export class RiggedVisual implements AthleteVisual {
  readonly object = new THREE.Group();
  private readonly mixer: THREE.AnimationMixer;
  private readonly body: THREE.SkinnedMesh;
  private readonly bones = new Map<string, THREE.Bone>();
  private readonly jerseyMat = garmentMaterial();
  private readonly shortsMat = garmentMaterial();
  private readonly numberMat: THREE.MeshBasicMaterial;
  private readonly actions: Record<'idle' | 'run' | 'sprint' | 'dance' | 'hit', THREE.AnimationAction | null>;
  private throwAction: THREE.AnimationAction | null = null;
  /** Hand-held ball: two copies of the throw so back-to-back throws cross-fade instead of snapping. */
  private readonly handThrows: THREE.AnimationAction[] = [];
  private handIdx = 0;
  private handFade = 1;
  private handFadeTime = 0.08;
  private readonly holdBall: boolean;
  private readonly holdLeft: boolean;
  private readonly releaseFrac: number;
  /** Procedural jump shot progress (0..1, 1 = idle) and its length in seconds. */
  private shotT = 1;
  private shotDur = 0.4;
  private holding = true;
  private current: THREE.AnimationAction | null = null;
  private throwT = 1;
  private kickT = 1;
  private readonly throwStyle: ThrowStyle;
  private readonly hand = new THREE.Vector3();
  private readonly mount = new THREE.Vector3();
  private mountInit = false;
  private readonly disposables: { dispose(): void }[] = [];

  constructor(assets: CharacterAssets, sport: SportConfig, jersey: ResolvedJersey) {
    const kit = sport.kit;
    this.throwStyle = kit.throwStyle;
    this.holdBall = kit.hold === 'ball';
    this.holdLeft = this.holdBall && kit.holdHand === 'left';
    this.releaseFrac = RELEASE_FRAC[kit.throwStyle] ?? 0.3;
    const model = cloneSkinned(assets.bodies[kit.body].scene) as THREE.Group;
    const container = new THREE.Group();
    container.rotation.y = Math.PI; // glTF faces +Z; the game faces −Z
    container.scale.set(ATHLETE_SCALE * kit.build.width, ATHLETE_SCALE * kit.build.height, ATHLETE_SCALE * kit.build.width);
    container.add(model);
    this.object.add(container);

    const skinned: THREE.SkinnedMesh[] = [];
    model.traverse((o) => {
      if (o instanceof THREE.Bone) this.bones.set(o.name, o);
      if (o instanceof THREE.SkinnedMesh) skinned.push(o);
    });
    for (const m of skinned) {
      m.material = this.toon(m.material as THREE.MeshStandardMaterial);
      m.frustumCulled = false;
    }
    this.body = skinned.reduce((a, b) => (b.geometry.attributes.position.count > a.geometry.attributes.position.count ? b : a));
    if (kit.skin === 'light') {
      const m = this.body.material as THREE.MeshToonMaterial;
      m.map = assets.lightSkin[kit.body];
      m.needsUpdate = true;
    }
    const parent = this.body.parent!;
    parent.add(this.skinnedOutline(this.body.geometry, 0.011));

    // Hair: rebind the hair mesh onto this body's bones by name (same skeleton, same rest pose).
    if (!kit.hideHair) {
      assets.hair[kit.hair].scene.traverse((o) => {
        if (!(o instanceof THREE.SkinnedMesh)) return;
        const hairMat = this.toon(o.material as THREE.MeshStandardMaterial);
        hairMat.color.set(kit.hairColor); // grayscale hair texture × tint
        const hair = new THREE.SkinnedMesh(o.geometry, hairMat);
        const bones = o.skeleton.bones.map((b) => this.bones.get(b.name) ?? b);
        hair.bind(new THREE.Skeleton(bones, o.skeleton.boneInverses), o.bindMatrix);
        hair.frustumCulled = false;
        parent.add(hair);
      });
    }

    // Uniform
    const cut: GarmentKind = kit.shorts === 'pants' ? 'pants' : kit.shorts === 'long' ? 'shorts-long' : 'shorts-short';
    const socks = garmentMaterial();
    socks.userData.setColors(kit.socks, kit.socks, '#ffffff', 'solid');
    const shoes = garmentMaterial();
    shoes.userData.setColors(kit.shoes, kit.shoes, kit.shoes, 'solid');
    this.disposables.push(this.jerseyMat, this.shortsMat, socks, shoes);
    const garments: [GarmentKind, GarmentMaterial, boolean][] = [
      ['socks', socks, false], [cut, this.shortsMat, true], ['jersey', this.jerseyMat, true], ['shoes', shoes, true],
    ];
    for (const [kind, mat, outline] of garments) {
      const geo = garmentGeometry(this.body, kind);
      const mesh = new THREE.SkinnedMesh(geo, mat);
      mesh.bind(this.body.skeleton, this.body.bindMatrix);
      mesh.frustumCulled = false;
      parent.add(mesh);
      if (outline) parent.add(this.skinnedOutline(geo, 0.011));
    }

    // Back number decal on the upper spine
    this.numberMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    this.disposables.push(this.numberMat);
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), this.numberMat);
    this.attachToBone('spine_03', decal, new THREE.Vector3(0, 0.0, 0.205), Math.PI); // athlete space: back = +Z
    const chest = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), this.numberMat);
    this.attachToBone('spine_03', chest, new THREE.Vector3(0.07, 0.03, -0.17), 0); // small chest number, left side

    // Sport gear
    for (const g of kit.gear) {
      const obj = buildModel({ parts: g.parts, outline: 0.012 });
      this.attachToBone(g.bone, obj, new THREE.Vector3(), 0);
    }

    this.setJersey(jersey);

    // Animation
    this.mixer = new THREE.AnimationMixer(model);
    const clip = (n: string) => assets.clips.get(n) ?? null;
    const action = (n: string) => {
      const c = clip(n);
      return c ? this.mixer.clipAction(c) : null;
    };
    this.actions = {
      idle: action('Idle_Loop'), run: action('Jog_Fwd_Loop'), sprint: action('Sprint_Loop'),
      dance: action('Dance_Loop'), hit: action('Hit_Chest'),
    };
    const tc = THROW_CLIP[kit.throwStyle];
    const throwClip = tc ? clip(tc) : null;
    if (throwClip) {
      const upper = new THREE.AnimationClip(`${throwClip.name}_upper`, throwClip.duration,
        throwClip.tracks.filter((t) => UPPER.test(t.name)));
      this.throwAction = this.mixer.clipAction(upper);
      this.throwAction.setLoop(THREE.LoopOnce, 1);
      this.throwAction.timeScale = throwClip.duration / THROW_TIME;
      if (this.holdBall) {
        for (const c of [upper, upper.clone()]) {
          const a = this.mixer.clipAction(c);
          a.setLoop(THREE.LoopOnce, 1);
          this.handThrows.push(a);
        }
      }
    }
    this.play(this.actions.idle);
  }

  private toon(src: THREE.MeshStandardMaterial): THREE.MeshToonMaterial {
    const m = withRim(ToonMaterials.get('#ffffff').clone());
    m.map = src.map ?? null;
    if (!src.map && src.color) m.color.copy(src.color);
    this.disposables.push(m);
    return m;
  }

  private skinnedOutline(geo: THREE.BufferGeometry, thickness: number): THREE.SkinnedMesh {
    const o = new THREE.SkinnedMesh(geo, outlineExtrudeMaterial(thickness));
    o.bind(this.body.skeleton, this.body.bindMatrix);
    o.frustumCulled = false;
    o.renderOrder = -1;
    return o;
  }

  /**
   * Rigidly attach `obj` to a bone. `offset` is from the bone's rest position in ATHLETE space (front = −Z);
   * `yaw` turns the object around Y in athlete space. Converted into the bone's local frame from bind matrices.
   */
  private attachToBone(boneName: string, obj: THREE.Object3D, offset: THREE.Vector3, yaw: number): void {
    const bone = this.bones.get(boneName);
    if (!bone) return;
    const skel = this.body.skeleton;
    const bindWorld = new THREE.Matrix4().copy(skel.boneInverses[skel.bones.indexOf(bone)]).invert();
    const bonePos = new THREE.Vector3().setFromMatrixPosition(bindWorld);
    // athlete space → model space is a 180° turn around Y: (x, y, z) → (−x, y, −z)
    const target = new THREE.Matrix4().compose(
      bonePos.clone().add(new THREE.Vector3(-offset.x, offset.y, -offset.z)),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI + yaw),
      new THREE.Vector3(1, 1, 1),
    );
    const local = bindWorld.clone().invert().multiply(target);
    local.decompose(obj.position, obj.quaternion, obj.scale);
    bone.add(obj);
  }

  private play(a: THREE.AnimationAction | null, fade = 0.2): void {
    if (!a || a === this.current) return;
    a.reset().setEffectiveWeight(1).play();
    if (this.current) a.crossFadeFrom(this.current, fade, false);
    this.current = a;
  }

  mountPosition(out: THREE.Vector3, root: THREE.Object3D): boolean {
    const hand = this.bones.get('hand_r');
    if (!hand) return false;
    hand.getWorldPosition(this.hand);
    root.worldToLocal(this.hand);
    // follow the hand, but softly and never too far from the chest, so shots don't spray during swings
    const target = this.hand.add(new THREE.Vector3(0, 0, -0.15));
    target.x = THREE.MathUtils.clamp(target.x, 0.05, 0.7);
    target.y = THREE.MathUtils.clamp(target.y, 0.9, 1.7);
    target.z = THREE.MathUtils.clamp(target.z, -0.8, 0.1);
    if (!this.mountInit) {
      this.mount.copy(target);
      this.mountInit = true;
    } else {
      this.mount.lerp(target, 0.25);
    }
    out.copy(this.mount);
    return true;
  }

  handPosition(out: THREE.Vector3, root: THREE.Object3D): boolean {
    const hand = this.bones.get(this.holdLeft ? 'hand_l' : 'hand_r');
    if (!hand) return false;
    hand.getWorldPosition(out);
    const off = this.holdLeft ? BALL_ON_LEFT : BALL_IN_HAND[this.throwStyle];
    if (off) out.add(ik.tmp.copy(off).transformDirection(this.object.matrixWorld).multiplyScalar(off.length()));
    root.worldToLocal(out);
    return true;
  }

  setHolding(on: boolean): void {
    this.holding = on;
  }

  windup(lead: number): void {
    if (this.throwStyle === 'shot') {
      if (lead <= 0) return;
      this.shotDur = lead / SHOT_RELEASE;
      this.shotT = 0;
      return;
    }
    if (this.handThrows.length < 2 || lead <= 0) return;
    const prev = this.handThrows[this.handIdx];
    this.handIdx ^= 1;
    const next = this.handThrows[this.handIdx];
    const clip = next.getClip();
    next.reset();
    next.timeScale = (this.releaseFrac * clip.duration) / lead;
    next.setEffectiveWeight(0).play();
    this.handFade = prev.isRunning() ? 0 : 0.999;
    this.handFadeTime = Math.min(0.08, lead * 0.5);
  }

  update(dt: number, speed: number): void {
    const { idle, run, sprint } = this.actions;
    if (this.handThrows.length === 2 && this.handFade < 1) {
      this.handFade = Math.min(1, this.handFade + dt / this.handFadeTime);
      this.handThrows[this.handIdx].setEffectiveWeight(3 * this.handFade);
      this.handThrows[this.handIdx ^ 1].setEffectiveWeight(3 * (1 - this.handFade));
    }
    if (this.current !== this.actions.dance && this.current !== this.actions.hit) {
      if (speed > 9) this.play(sprint ?? run);
      else if (speed > 0.5) this.play(run);
      else this.play(idle);
      if (run) run.timeScale = THREE.MathUtils.clamp(speed / 5, 0.8, 1.8);
    }
    this.mixer.update(dt);
    this.throwT = Math.min(1, this.throwT + dt / THROW_TIME);
    // Procedural kick (soccer): swing the right leg forward from the hip (thigh local −X = forward, checked
    // visually in the showcase camera; local Z swings it out sideways).
    if (this.kickT < 1) {
      this.kickT = Math.min(1, this.kickT + dt / 0.4);
      this.bones.get('thigh_r')?.rotateX(-1.1 * Math.sin(this.kickT * Math.PI));
    }
    this.poseArms(dt);
  }

  /** Procedural arm poses on top of the mixer: basketball jump shot, volleyball ball held up in the left hand. */
  private poseArms(dt: number): void {
    if (!this.holdBall || !this.holding || this.current === this.actions.dance) return;
    const bone = (n: string) => this.bones.get(n);
    const toWorld = (v: THREE.Vector3) => this.object.localToWorld(v);
    const poleWorld = (p: THREE.Vector3) => ik.pole.copy(p).transformDirection(this.object.matrixWorld);
    if (this.throwStyle === 'shot' && this.shotT < 1) {
      this.shotT = Math.min(1, this.shotT + dt / this.shotDur);
      const t = this.shotT;
      const w = Math.min(1, t / 0.12) * (t > 0.8 ? 1 - (t - 0.8) / 0.2 : 1);
      this.object.updateMatrixWorld(true);
      const shoot = keyAt(SHOT_KEYS, t, ik.tmp);
      const target = toWorld(ik.target.copy(shoot));
      const [ur, lr, hr] = [bone('upperarm_r'), bone('lowerarm_r'), bone('hand_r')];
      if (ur && lr && hr) solveArm(ur, lr, hr, target, poleWorld(POLE_SHOT), w);
      const guideW = w * (t < SHOT_RELEASE ? 1 : Math.max(0, 1 - (t - SHOT_RELEASE) / 0.2));
      const [ul, ll, hl] = [bone('upperarm_l'), bone('lowerarm_l'), bone('hand_l')];
      if (ul && ll && hl) solveArm(ul, ll, hl, toWorld(ik.target.copy(shoot).add(GUIDE_OFFSET)), poleWorld(POLE_GUIDE), guideW);
    } else if (this.holdLeft) {
      this.object.updateMatrixWorld(true);
      const [ul, ll, hl] = [bone('upperarm_l'), bone('lowerarm_l'), bone('hand_l')];
      if (ul && ll && hl) solveArm(ul, ll, hl, toWorld(ik.target.copy(HOLD_UP)), poleWorld(POLE_HOLD), 1);
    }
  }

  onThrow(): void {
    if (this.holdBall && this.handThrows.length) return; // the motion started at windup()
    if (this.throwT < 0.8) return; // don't restart mid-throw; balls keep flying at the real fire rate
    this.throwT = 0;
    if (this.throwStyle === 'kick') {
      this.kickT = 0;
      return;
    }
    this.throwAction?.reset().setEffectiveWeight(3).play();
  }

  celebrate(win: boolean): void {
    if (win) this.play(this.actions.dance, 0.3);
    else this.play(this.actions.idle, 0.3);
  }

  stumble(): void {
    const hit = this.actions.hit;
    if (!hit) return;
    hit.reset().setLoop(THREE.LoopOnce, 1).setEffectiveWeight(2).play();
  }

  setJersey(j: ResolvedJersey): void {
    dressJersey(this.jerseyMat, this.shortsMat, j);
    this.numberMat.map?.dispose();
    this.numberMat.map = numberTexture(j.number, j.trim, '#111111');
    this.numberMat.needsUpdate = true;
  }

  dispose(): void {
    this.mixer.stopAllAction();
    for (const d of this.disposables) d.dispose();
    this.numberMat.map?.dispose();
  }
}
