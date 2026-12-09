import * as THREE from 'three';
import { ToonMaterials } from '../render/ToonMaterials';
import { addOutline } from '../render/Outline';
import { TRACK_HALF_WIDTH } from '../world/Track';
import {
  type GateDef, type GateOp, TONE_COLORS, gateLabel, hitsPerStep, maxGateValue, stepSize, toneOf,
} from '../systems/gateMath';

const HEIGHT = 2.7;
const postGeo = new THREE.CylinderGeometry(0.13, 0.13, HEIGHT + 0.2, 12);

/** A translucent math / evolution gate. Pure visuals + its own mutable value. */
export class Gate {
  readonly root = new THREE.Group();
  readonly op: GateOp;
  value: number;
  hp: number;
  readonly maxHp: number;
  private readonly maxValue: number;
  readonly x0: number;
  readonly x1: number;
  readonly z: number;
  /** Already used (passed, or the other gate of the row was chosen). */
  consumed = false;
  private hitAccum = 0;
  private wobble = 0;
  private wobbleT = 0;
  private fade = 1;
  private fading = false;
  private readonly face = new THREE.Group();
  private readonly panelMat: THREE.MeshBasicMaterial;
  private readonly bar: THREE.Mesh;
  private readonly canvas = document.createElement('canvas');
  private readonly texture: THREE.CanvasTexture;
  private tone = '';

  constructor(def: GateDef, z: number) {
    this.op = def.op;
    this.value = def.value;
    this.hp = this.maxHp = def.hp ?? 0;
    this.maxValue = maxGateValue(def.op, def.value);
    this.z = z;
    const half = TRACK_HALF_WIDTH;
    const [x0, x1] = def.side === 'left' ? [-half, -0.1] : def.side === 'right' ? [0.1, half] : [-1.9, 1.9];
    this.x0 = x0;
    this.x1 = x1;
    const w = x1 - x0;
    this.root.position.set((x0 + x1) / 2, 0, z);

    this.panelMat = new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false,
    });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, HEIGHT - 0.25), this.panelMat);
    panel.position.y = HEIGHT / 2;

    this.bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, 0.28), ToonMaterials.get('#ffffff'));
    this.bar.position.y = HEIGHT;
    addOutline(this.bar, 0.04);

    this.canvas.width = 256;
    this.canvas.height = 192;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    const labelW = Math.min(w * 0.85, 3.2);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(labelW, labelW * 0.75),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false }),
    );
    label.position.set(0, HEIGHT / 2 + 0.05, 0.03);

    this.face.add(panel, label, this.bar);
    this.root.add(this.face);
    for (const sx of [-w / 2, w / 2]) {
      const post = new THREE.Mesh(postGeo, ToonMaterials.get('#f2f2f2'));
      post.position.set(sx, HEIGHT / 2, 0);
      addOutline(post, 0.04);
      this.root.add(post);
    }
    this.redraw();
  }

  get color(): string {
    return TONE_COLORS[toneOf(this.op, this.value)];
  }

  get center(): THREE.Vector3 {
    return new THREE.Vector3(this.root.position.x, HEIGHT / 2, this.z);
  }

  contains(x: number, y = 1): boolean {
    return x >= this.x0 && x <= this.x1 && y < HEIGHT;
  }

  /** Register a projectile hit. Returns true if the displayed value changed. */
  registerHit(crit: boolean): boolean {
    this.wobble = Math.min(1, this.wobble + 0.35);
    if (this.op === 'tech') {
      this.hp = Math.max(0, this.hp - (crit ? 2 : 1));
      this.redraw();
      return true;
    }
    const per = hitsPerStep(this.op);
    if (!per || this.value >= this.maxValue) return false;
    this.hitAccum += crit ? 2 : 1;
    let changed = false;
    while (this.hitAccum >= per && this.value < this.maxValue) {
      this.hitAccum -= per;
      this.value = Math.min(this.maxValue, this.value + stepSize(this.op));
      changed = true;
    }
    if (changed) this.redraw();
    return changed;
  }

  /** Squash pop on pass / chosen. */
  pop(): void {
    this.wobble = 1;
  }

  /** Fade the gate away (after it's used). */
  dismiss(): void {
    this.consumed = true;
    this.fading = true;
  }

  update(dt: number): void {
    if (this.wobble > 0) {
      this.wobbleT += dt;
      const s = Math.sin(this.wobbleT * 32) * this.wobble;
      this.face.scale.set(1 + s * 0.07, 1 - s * 0.07, 1);
      this.wobble = Math.max(0, this.wobble - dt * 3.5);
    } else {
      this.wobbleT = 0;
    }
    if (this.fading && this.fade > 0) {
      this.fade = Math.max(0, this.fade - dt * 3);
      this.root.scale.setScalar(0.3 + 0.7 * this.fade);
      this.root.position.y = (1 - this.fade) * 1.5;
      if (this.fade === 0) this.root.visible = false;
    }
  }

  private redraw(): void {
    const color = this.color;
    if (color !== this.tone) {
      this.tone = color;
      this.panelMat.color.set(color);
      this.bar.material = ToonMaterials.get(color);
    }
    const ctx = this.canvas.getContext('2d')!;
    const { width: W, height: H } = this.canvas;
    ctx.clearRect(0, 0, W, H);
    const { main, sub } = gateLabel(this.op, this.value);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#111';
    ctx.fillStyle = '#fff';
    const mainY = sub ? H * 0.4 : H * 0.5;
    ctx.font = '900 104px "Arial Black", Arial, sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeText(main, W / 2, mainY);
    ctx.fillText(main, W / 2, mainY);
    if (sub) {
      ctx.font = '900 34px "Arial Black", Arial, sans-serif';
      ctx.lineWidth = 8;
      ctx.strokeText(sub, W / 2, H * 0.78);
      ctx.fillText(sub, W / 2, H * 0.78);
    }
    if (this.op === 'tech' && this.maxHp > 0) {
      const bw = W * 0.7, bh = 16, bx = (W - bw) / 2, by = H - 22;
      ctx.fillStyle = '#111';
      ctx.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(bx, by, bw * (1 - this.hp / this.maxHp), bh);
    }
    this.texture.needsUpdate = true;
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    this.texture.dispose();
  }
}
