import type { TierConfig } from '../config/types';

export interface RunSummary {
  distance: number;
  count: number;
  tier: number;
  tierName: string;
}

/** DOM overlay for run stats. Kept DOM-based so text stays crisp at any DPR. */
export class Hud {
  readonly popupLayer: HTMLElement;
  private readonly root: HTMLElement;
  private readonly distance: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly tier: HTMLElement;
  private readonly gaugeFill: HTMLElement;
  private readonly gaugeTier: HTMLElement;
  private readonly gauge: HTMLElement;
  private readonly pips: HTMLElement[];
  private readonly squad: HTMLElement;
  private readonly overlay: HTMLElement;
  private readonly banner: HTMLElement;
  private readonly flashEl: HTMLElement;
  private bannerTimer = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    root.innerHTML = `
      <div class="hud-flash" id="hud-flash"></div>
      <div class="hud-top">
        <div class="hud-pill" id="hud-distance">0 m</div>
        <div class="hud-progress"><div id="hud-progress"></div></div>
        <div class="evo" id="evo">
          <div class="evo-label">TIER <b id="evo-tier">1</b></div>
          <div class="evo-bar"><div class="evo-fill" id="evo-fill"></div>
            <div class="evo-pips">${'<i></i>'.repeat(5)}</div></div>
        </div>
      </div>
      <div class="hud-banner" id="hud-banner"></div>
      <div class="popups" id="popups"></div>
      <div class="squad-badge" id="squad-badge">1</div>
      <div class="hud-tier" id="hud-tier"></div>
      <div class="overlay" id="overlay"></div>`;
    const q = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!;
    this.distance = q('hud-distance');
    this.progress = q('hud-progress');
    this.tier = q('hud-tier');
    this.gauge = q('evo');
    this.gaugeFill = q('evo-fill');
    this.gaugeTier = q('evo-tier');
    this.pips = Array.from(root.querySelectorAll<HTMLElement>('.evo-pips i'));
    this.squad = q('squad-badge');
    this.overlay = q('overlay');
    this.banner = q('hud-banner');
    this.flashEl = q('hud-flash');
    this.popupLayer = q('popups');
  }

  setDistance(m: number, frac: number): void {
    this.distance.textContent = `${Math.max(0, Math.floor(m))} m`;
    this.progress.style.width = `${Math.min(100, frac * 100)}%`;
  }

  setTier(index: number, t: TierConfig, fireRate: number): void {
    this.tier.innerHTML = `<b>TIER ${index + 1}</b><span>${t.equipmentName}</span><span>${t.projectileName}</span>`
      + `<em>${fireRate.toFixed(0)} shots/s · ${t.damage} dmg</em>`;
  }

  setGauge(tier: number, frac: number): void {
    this.gaugeTier.textContent = String(tier + 1);
    this.gaugeFill.style.width = `${frac * 100}%`;
    this.pips.forEach((p, i) => p.classList.toggle('on', i <= tier));
    this.gauge.classList.toggle('max', tier >= 4);
  }

  /** Pulse the gauge (tier up). */
  pulseGauge(): void {
    this.restartAnim(this.gauge, 'pulse');
  }

  setSquad(count: number, x: number, y: number, visible: boolean): void {
    this.squad.style.display = visible ? 'block' : 'none';
    if (!visible) return;
    const text = String(count);
    if (this.squad.textContent !== text) {
      this.squad.textContent = text;
      this.restartAnim(this.squad, 'bump');
    }
    this.squad.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }

  /** Full-screen color flash: 'bad' (red) or 'tier' (white/gold). */
  flash(kind: 'bad' | 'tier'): void {
    this.flashEl.className = 'hud-flash';
    this.restartAnim(this.flashEl, kind);
  }

  showBanner(title: string, sub: string, seconds = 1.6): void {
    this.banner.innerHTML = `<b>${title}</b><span>${sub}</span>`;
    this.restartAnim(this.banner, 'show');
    this.bannerTimer = seconds;
  }

  update(dt: number): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner.classList.remove('show');
    }
  }

  showMenu(sportName: string): void {
    this.overlay.innerHTML = `
      <div class="title">SPORTS<br/>EVOLUTION</div>
      <div class="world">WORLD 1 · ${sportName.toUpperCase()}</div>
      <div class="cta">DRAG TO RUN</div>`;
    this.overlay.className = 'overlay visible';
    this.root.classList.add('in-menu');
  }

  showResults(r: RunSummary): void {
    this.overlay.innerHTML = `
      <div class="title">FINISH!</div>
      <div class="stats">
        <div><span>SQUAD</span><b>${r.count}</b></div>
        <div><span>TIER</span><b>${r.tier + 1}</b></div>
        <div><span>DISTANCE</span><b>${Math.floor(r.distance)} m</b></div>
      </div>
      <div class="world">${r.tierName}</div>
      <div class="cta">TAP TO RUN AGAIN</div>`;
    this.overlay.className = 'overlay visible results';
    this.root.classList.add('in-menu');
  }

  hideOverlay(): void {
    this.overlay.className = 'overlay';
    this.root.classList.remove('in-menu');
  }

  private restartAnim(el: HTMLElement, cls: string): void {
    el.classList.remove(cls);
    void el.offsetWidth; // reflow so the CSS animation restarts
    el.classList.add(cls);
  }
}
