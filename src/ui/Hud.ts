import type { TierConfig } from '../config/types';
import type { UpgradeId } from '../meta/Upgrades';
import { fmt } from './format';

export interface UpgradeCard {
  id: UpgradeId;
  name: string;
  level: number;
  max: number;
  effect: string;
  cost: number | null;
  affordable: boolean;
}

export type MenuTab = 'upgrades' | 'sports' | 'skins';

export interface SportCard {
  id: string;
  name: string;
  icon: string;
  level: number;
  selected: boolean;
}

export interface CosmeticCard {
  id: string;
  name: string;
  /** CSS background for the preview swatch. */
  swatch: string;
  state: 'equipped' | 'owned' | 'buy' | 'locked';
  cost?: number;
  affordable?: boolean;
  /** Achievement requirement text for locked items. */
  hint?: string;
}

export interface DailyCard {
  text: string;
  progress: number;
  target: number;
  reward: number;
  claimed: boolean;
}

export interface MenuView {
  tab: MenuTab;
  sportName: string;
  sportIcon: string;
  world: number;
  level: number;
  coins: number;
  upgrades: UpgradeCard[];
  sports: SportCard[];
  skins: CosmeticCard[];
  trails: CosmeticCard[];
  daily: DailyCard;
}

export interface MenuHandlers {
  onBuy(id: UpgradeId): void;
  onTab(tab: MenuTab): void;
  onSport(id: string): void;
  onCosmetic(kind: 'skins' | 'trails', id: string): void;
  onClaim(): void;
}

export interface ResultsView {
  knockout: boolean;
  multiplier: number;
  damagePct: number;
  obstacleCoins: number;
  obstaclesDestroyed: number;
  obstaclesTotal: number;
  bossCoins: number;
  income: number;
  total: number;
  count: number;
  tier: number;
  level: number;
  daily: string;
  unlocks: string[];
  /** Offer the rewarded-ad 2× coins button. */
  doubleOffer: boolean;
}

const COIN = '<i class="coin"></i>';
const FLY_POOL = 16;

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
  private readonly coins: HTMLElement;
  private readonly coinPill: HTMLElement;
  private readonly levelEl: HTMLElement;
  private readonly bossBar: HTMLElement;
  private readonly bossFill: HTMLElement;
  private readonly bossName: HTMLElement;
  private readonly mult: HTMLElement;
  private readonly flyers: HTMLElement[] = [];
  private flyCursor = 0;
  private readonly soundBtn: HTMLButtonElement;
  private readonly hapticsBtn: HTMLButtonElement;
  private readonly adTier: HTMLButtonElement;
  private adTierVisible = false;

  constructor(root: HTMLElement) {
    this.root = root;
    root.innerHTML = `
      <div class="hud-flash" id="hud-flash"></div>
      <div class="hud-corner">
        <div class="coin-pill" id="coin-pill">${COIN}<span id="coins">0</span></div>
        <div class="level-pill" id="level-pill">LEVEL 1</div>
      </div>
      <div class="hud-settings">
        <button class="icon-btn" id="btn-sound" aria-label="Sound"></button>
        <button class="icon-btn" id="btn-haptics" aria-label="Vibration"></button>
      </div>
      <button class="ad-tier" id="ad-tier"><span class="ad-play">▶</span><b>FREE</b><span>TIER UP</span></button>
      <div class="boss-bar" id="boss-bar"><div class="boss-name" id="boss-name"></div>
        <div class="boss-track"><div class="boss-fill" id="boss-fill"></div></div></div>
      <div class="mult-badge" id="mult-badge"></div>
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
    this.coins = q('coins');
    this.coinPill = q('coin-pill');
    this.levelEl = q('level-pill');
    this.bossBar = q('boss-bar');
    this.bossFill = q('boss-fill');
    this.bossName = q('boss-name');
    this.mult = q('mult-badge');
    this.soundBtn = q('btn-sound') as HTMLButtonElement;
    this.hapticsBtn = q('btn-haptics') as HTMLButtonElement;
    this.adTier = q('ad-tier') as HTMLButtonElement;
    for (const b of [this.soundBtn, this.hapticsBtn, this.adTier]) {
      b.addEventListener('pointerdown', (e) => e.stopPropagation()); // never steer / start a run
    }
    for (let i = 0; i < FLY_POOL; i++) {
      const el = document.createElement('i');
      el.className = 'coin coin-fly';
      root.appendChild(el);
      this.flyers.push(el);
    }
  }

  /** Sound / vibration toggles (top-right, always available). */
  bindSettings(onSound: () => void, onHaptics: () => void): void {
    this.soundBtn.addEventListener('click', onSound);
    this.hapticsBtn.addEventListener('click', onHaptics);
  }

  setSettings(sound: boolean, haptics: boolean): void {
    this.soundBtn.textContent = sound ? '🔊' : '🔇';
    this.soundBtn.classList.toggle('off', !sound);
    this.hapticsBtn.textContent = '📳';
    this.hapticsBtn.classList.toggle('off', !haptics);
  }

  /** Mid-run rewarded-ad offer. */
  bindAdTier(onClick: () => void): void {
    this.adTier.addEventListener('click', onClick);
  }

  setAdTier(visible: boolean): void {
    if (visible === this.adTierVisible) return;
    this.adTierVisible = visible;
    this.adTier.classList.toggle('visible', visible);
  }

  setCoins(n: number): void {
    const text = fmt(n);
    if (this.coins.textContent === text) return;
    this.coins.textContent = text;
    this.restartAnim(this.coinPill, 'bump');
  }

  setLevel(level: number): void {
    this.levelEl.textContent = `LEVEL ${level + 1}`;
  }

  /** Little coins that fly from a screen point into the coin counter. */
  flyCoins(x: number, y: number, n: number): void {
    const target = this.coinPill.getBoundingClientRect();
    const origin = this.root.getBoundingClientRect();
    const tx = target.left - origin.left + 14;
    const ty = target.top - origin.top + 14;
    for (let k = 0; k < Math.min(n, 6); k++) {
      const el = this.flyers[this.flyCursor++ % FLY_POOL];
      const jx = x + (Math.random() - 0.5) * 50;
      const jy = y + (Math.random() - 0.5) * 30;
      el.style.transition = 'none';
      el.style.opacity = '1';
      el.style.transform = `translate(${jx}px, ${jy}px) scale(1.2)`;
      void el.offsetWidth;
      el.style.transition = `transform ${0.45 + k * 0.06}s cubic-bezier(.5,-0.4,.7,1), opacity 0.2s ${0.4 + k * 0.06}s`;
      el.style.transform = `translate(${tx}px, ${ty}px) scale(0.7)`;
      el.style.opacity = '0';
    }
  }

  showBoss(name: string): void {
    this.bossName.textContent = name.toUpperCase();
    this.bossFill.style.width = '100%';
    this.bossBar.classList.add('visible');
  }

  setBossHp(frac: number): void {
    this.bossFill.style.width = `${Math.max(0, frac) * 100}%`;
  }

  hideBoss(): void {
    this.bossBar.classList.remove('visible');
    this.mult.classList.remove('visible');
  }

  setMultiplier(m: number, color: string): void {
    this.mult.textContent = `×${m}`;
    this.mult.style.background = color;
    this.mult.classList.add('visible');
    this.restartAnim(this.mult, 'bump');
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

  /** Title, daily challenge, and the tabbed shop (upgrades / sports / skins). */
  showMenu(v: MenuView, h: MenuHandlers): void {
    const d = v.daily;
    const done = d.progress >= d.target;
    const dailyBtn = d.claimed
      ? '<span class="daily-done">CLAIMED ✓</span>'
      : done
        ? `<button class="claim">CLAIM ${COIN}${fmt(d.reward)}</button>`
        : `<span class="daily-reward">${COIN}${fmt(d.reward)}</span>`;
    const tabs = (['upgrades', 'sports', 'skins'] as MenuTab[])
      .map((t) => `<button class="tab ${t === v.tab ? 'on' : ''}" data-tab="${t}">${t.toUpperCase()}</button>`).join('');
    this.overlay.innerHTML = `
      <div class="title small">SPORTS<br/>EVOLUTION</div>
      <div class="world">${v.sportIcon} WORLD ${v.world} · ${v.sportName.toUpperCase()} · LEVEL ${v.level + 1}</div>
      <div class="daily panel-ui">
        <div class="daily-head">DAILY CHALLENGE</div>
        <div class="daily-text">${d.text}</div>
        <div class="daily-row"><div class="daily-bar"><div style="width:${Math.min(100, (d.progress / d.target) * 100)}%"></div></div>
          <span class="daily-count">${fmt(Math.min(d.progress, d.target))}/${fmt(d.target)}</span>${dailyBtn}</div>
      </div>
      <div class="cta">DRAG TO RUN</div>
      <div class="panel panel-ui">
        <div class="tabs">${tabs}</div>
        <div class="tab-body">${this.tabBody(v)}</div>
      </div>`;
    this.overlay.className = 'overlay visible menu';
    this.root.classList.add('in-menu');
    this.setCoins(v.coins);
    this.setLevel(v.level);
    const on = (sel: string, fn: (el: HTMLElement) => void) =>
      this.overlay.querySelectorAll<HTMLElement>(sel).forEach((el) => el.addEventListener('click', () => fn(el)));
    // UI presses must not reach DragInput (which would start the run)
    this.overlay.querySelectorAll('.panel-ui').forEach((el) => el.addEventListener('pointerdown', (e) => e.stopPropagation()));
    on('[data-tab]', (el) => h.onTab(el.dataset.tab as MenuTab));
    on('button.buy[data-id]', (el) => h.onBuy(el.dataset.id as UpgradeId));
    on('[data-sport]', (el) => h.onSport(el.dataset.sport!));
    on('[data-cosmetic]', (el) => h.onCosmetic(el.dataset.kind as 'skins' | 'trails', el.dataset.cosmetic!));
    on('button.claim', () => h.onClaim());
  }

  private tabBody(v: MenuView): string {
    if (v.tab === 'sports') {
      return `<div class="sport-grid">${v.sports.map((s) => `
        <button class="sport-card ${s.selected ? 'on' : ''}" data-sport="${s.id}">
          <span class="sport-icon">${s.icon}</span><span class="sport-name">${s.name}</span>
          <span class="sport-lv">LV ${s.level + 1}</span></button>`).join('')}</div>`;
    }
    if (v.tab === 'skins') {
      const grid = (kind: 'skins' | 'trails', items: CosmeticCard[]) => `<div class="cos-grid">${items.map((c) => {
        const label = c.state === 'equipped' ? 'EQUIPPED'
          : c.state === 'owned' ? 'EQUIP'
            : c.state === 'buy' ? `${COIN}${fmt(c.cost ?? 0)}` : '🔒';
        const disabled = c.state === 'equipped' || c.state === 'locked' || (c.state === 'buy' && !c.affordable);
        return `<div class="cos-card ${c.state}">
          <i class="swatch" style="background:${c.swatch}"></i><span class="cos-name">${c.name}</span>
          ${c.hint ? `<span class="cos-hint">${c.hint}</span>` : ''}
          <button class="cos-btn" data-kind="${kind}" data-cosmetic="${c.id}" ${disabled ? 'disabled' : ''}>${label}</button></div>`;
      }).join('')}</div>`;
      return `<div class="cos-head">BALL SKINS</div>${grid('skins', v.skins)}<div class="cos-head">TRAILS</div>${grid('trails', v.trails)}`;
    }
    return `<div class="shop">${v.upgrades.map((u) => {
      const filled = Math.round((u.level / u.max) * Math.min(u.max, 12));
      const pips = `<div class="pips">${Array.from({ length: Math.min(u.max, 12) }, (_, k) => `<i class="${k < filled ? 'on' : ''}"></i>`).join('')}</div>`;
      const btn = u.cost === null
        ? '<button class="buy" disabled>MAX</button>'
        : `<button class="buy" data-id="${u.id}" ${u.affordable ? '' : 'disabled'}>${COIN}${fmt(u.cost)}</button>`;
      return `<div class="card"><div class="card-name">${u.name}</div><div class="card-effect">${u.effect}</div>
        <div class="card-level">LV ${u.level}/${u.max}</div>${pips}${btn}</div>`;
    }).join('')}</div>`;
  }

  showResults(r: ResultsView, onDouble?: () => void): void {
    const bossLine = r.knockout
      ? `<div><span>Boss knockout ×${r.multiplier}</span><b>${COIN}${fmt(r.bossCoins)}</b></div>`
      : `<div><span>Boss damage ${r.damagePct}%</span><b>${COIN}${fmt(r.bossCoins)}</b></div>`;
    this.overlay.innerHTML = `
      <div class="title">${r.knockout ? 'KNOCKOUT!' : 'SO CLOSE!'}</div>
      <div class="world">LEVEL ${r.level + 1} ${r.knockout ? 'CLEARED' : '· TRY AGAIN'}</div>
      <div class="stats">
        <div><span>SQUAD</span><b>${r.count}</b></div>
        <div><span>TIER</span><b>${r.tier + 1}</b></div>
      </div>
      <div class="breakdown">
        <div><span>Obstacles ${r.obstaclesDestroyed}/${r.obstaclesTotal}</span><b>${COIN}${fmt(r.obstacleCoins)}</b></div>
        ${bossLine}
        <div><span>Income bonus</span><b>×${r.income.toFixed(2)}</b></div>
        <div class="total"><span>TOTAL</span><b id="r-total">${COIN}${fmt(r.total)}</b></div>
      </div>
      ${r.doubleOffer ? `<button class="double-btn" id="double-btn"><span class="ad-play">▶</span> 2× COINS</button>` : ''}
      <div class="result-extra">${r.daily ? `<div class="r-daily">${r.daily}</div>` : ''}
        ${r.unlocks.map((u) => `<div class="r-unlock">NEW! ${u}</div>`).join('')}</div>
      <div class="cta">TAP TO CONTINUE</div>`;
    this.overlay.className = `overlay visible results ${r.knockout ? 'win' : 'lose'}`;
    this.root.classList.add('in-menu');
    const dbl = this.overlay.querySelector<HTMLButtonElement>('#double-btn');
    if (dbl && onDouble) {
      dbl.addEventListener('pointerdown', (e) => e.stopPropagation());
      dbl.addEventListener('click', () => onDouble());
    }
  }

  /** After the 2× coins ad pays out. */
  markDoubled(total: number): void {
    const t = this.overlay.querySelector('#r-total');
    if (t) t.innerHTML = `${COIN}${fmt(total)} <em>×2</em>`;
    const b = this.overlay.querySelector<HTMLButtonElement>('#double-btn');
    if (b) {
      b.textContent = 'DOUBLED! ✓';
      b.disabled = true;
    }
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
