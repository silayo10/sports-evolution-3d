import * as THREE from 'three';

export type PopupStyle = 'good' | 'bad' | 'tier' | 'crit' | 'xp' | 'rate' | 'tech' | 'coin' | 'dmg';

interface Popup {
  el: HTMLDivElement;
  world: THREE.Vector3;
  age: number;
  life: number;
  active: boolean;
}

const POOL = 24;

/** Floating "+12" / "TIER UP!" / "CRIT!" text, DOM-pooled and projected from world space. */
export class PopupText {
  private readonly items: Popup[] = [];
  private readonly v = new THREE.Vector3();

  constructor(layer: HTMLElement) {
    for (let i = 0; i < POOL; i++) {
      const el = document.createElement('div');
      el.className = 'popup';
      el.style.display = 'none';
      layer.appendChild(el);
      this.items.push({ el, world: new THREE.Vector3(), age: 0, life: 1, active: false });
    }
  }

  spawn(world: THREE.Vector3, text: string, style: PopupStyle, life = 0.9): void {
    // reuse the oldest if all busy
    let p = this.items.find((x) => !x.active);
    if (!p) p = this.items.reduce((o, x) => (x.age / x.life > o.age / o.life ? x : o));
    p.active = true;
    p.age = 0;
    p.life = life;
    p.world.copy(world);
    p.el.textContent = text;
    p.el.className = `popup popup-${style}`;
    p.el.style.display = 'block';
  }

  clear(): void {
    for (const p of this.items) {
      p.active = false;
      p.el.style.display = 'none';
    }
  }

  update(dt: number, camera: THREE.Camera, w: number, h: number): void {
    for (const p of this.items) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.el.style.display = 'none';
        continue;
      }
      const t = p.age / p.life;
      this.v.copy(p.world);
      this.v.y += t * 2.2;
      this.v.project(camera);
      const x = (this.v.x * 0.5 + 0.5) * w;
      const y = (-this.v.y * 0.5 + 0.5) * h;
      // pop: overshoot then settle
      const s = t < 0.15 ? 0.4 + (t / 0.15) * 0.9 : t < 0.3 ? 1.3 - ((t - 0.15) / 0.15) * 0.3 : 1;
      p.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s})`;
      p.el.style.opacity = t > 0.7 ? String(1 - (t - 0.7) / 0.3) : '1';
    }
  }
}
