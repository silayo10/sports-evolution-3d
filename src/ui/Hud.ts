import { ICONS } from './icons';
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

export type MenuTab = 'upgrades' | 'worlds' | 'store';

export interface WorldCard {
  id: string;
  name: string;
  icon: string;
  /** 1-based world number. */
  number: number;
  bestPct: number;
  cleared: boolean;
  locked: boolean;
  selected: boolean;
  /** "Beat Football" for locked worlds. */
  lockHint: string;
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
  /** Jerseys: number printed on the card. */
  number?: string;
  /** Currently being tried on. */
  previewing?: boolean;
}

export interface DailyCard {
  text: string;
  progress: number;
  target: number;
  /** Gems. */
  reward: number;
  claimed: boolean;
}

export interface MenuView {
  tab: MenuTab;
  sportName: string;
  sportIcon: string;
  world: number;
  bestPct: number;
  cleared: boolean;
  coins: number;
  gems: number;
  upgrades: UpgradeCard[];
  worlds: WorldCard[];
  jerseys: CosmeticCard[];
  skins: CosmeticCard[];
  trails: CosmeticCard[];
  daily: DailyCard;
  /** `bonus_balls` ad on the menu: offer it, show it's banked for the next run, or hide it. */
  bonus: { balls: number; state: 'offer' | 'ready' } | null;
  /** Test mode bar (null = off). `coins` = what the +coins button adds. */
  test: { coins: number } | null;
}

export type TestAction = 'coins' | 'gems' | 'clear' | 'reset';

export interface MenuHandlers {
  onBuy(id: UpgradeId): void;
  onTab(tab: MenuTab): void;
  onWorld(id: string): void;
  onCosmetic(kind: 'skins' | 'trails' | 'jerseys', id: string): void;
  /** Try a jersey on without buying. */
  onPreview(id: string): void;
  onClaim(): void;
  onTest(action: TestAction): void;
  onBonus(): void;
}

export interface ResultsView {
  cleared: boolean;
  /** 0..100 depth reached this run. */
  depthPct: number;
  /** Previous best (before this run). */
  prevBestPct: number;
  blocks: number;
  coins: number;
  gems: number;
  tier: number;
  balls: number;
  world: number;
  sportName: string;
  nextWorldName: string | null;
  daily: string;
  unlocks: string[];
  doubleOffer: boolean;
  /** Offer the `bonus_balls` ad as "+3 BALLS & RETRY" (0 = hidden). */
  bonusBalls: number;
  /** World wallet after banking this run's coins (the coin pill counts up to it during the reveal). */
  wallet: number;
}

/** Sounds the results reveal plays (Hud has no audio of its own). */
export interface RevealSfx {
  tick(): void;
  coin(): void;
  stamp(): void;
}

export interface ResultsHandlers {
  sfx?: RevealSfx;
  onDouble(): void;
  onBonusRetry(): void;
  onRetry(): void;
  onUpgrade(): void;
  onNext(): void;
}


const COIN = '<i class="coin"></i>';
const TAB_ICON: Record<MenuTab, string> = { upgrades: ICONS.upgrade, worlds: ICONS.map, store: ICONS.shirt };
const GEM = '<i class="gem"></i>';
const FLY_POOL = 16;

/** DOM overlay for run stats. Kept DOM-based so text stays crisp at any DPR. */
export class Hud {
  readonly popupLayer: HTMLElement;
  private readonly root: HTMLElement;
  private readonly progressLabel: HTMLElement;
  private readonly progressFill: HTMLElement;
  private readonly progressBest: HTMLElement;
  private readonly tier: HTMLElement;
  private readonly gaugeFill: HTMLElement;
  private readonly gaugeTier: HTMLElement;
  private readonly gauge: HTMLElement;
  private readonly pips: HTMLElement[];
  private readonly balls: HTMLElement;
  private readonly overlay: HTMLElement;
  private readonly banner: HTMLElement;
  private readonly flashEl: HTMLElement;
  private readonly danger: HTMLElement;
  private dangerOn = false;
  private bannerTimer = 0;
  private readonly coins: HTMLElement;
  private readonly coinPill: HTMLElement;
  private readonly gems: HTMLElement;
  private readonly gemPill: HTMLElement;
  private readonly worldEl: HTMLElement;
  private readonly bossBar: HTMLElement;
  private readonly bossFill: HTMLElement;
  private readonly bossName: HTMLElement;
  private readonly offer: HTMLElement;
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
      <div class="danger" id="danger"></div>
      <div class="hud-corner">
        <div class="coin-pill" id="coin-pill">${COIN}<span id="coins">0</span></div>
        <div class="coin-pill gem-pill" id="gem-pill">${GEM}<span id="gems">0</span></div>
        <div class="level-pill" id="world-pill">WORLD 1</div>
      </div>
      <div class="hud-settings">
        <button class="icon-btn" id="btn-sound" aria-label="Sound"></button>
        <button class="icon-btn" id="btn-haptics" aria-label="Vibration"></button>
      </div>
      <button class="ad-tier" id="ad-tier"><span class="ad-play">▶</span><b>FREE</b><span>TIER UP</span></button>
      <div class="boss-bar" id="boss-bar"><div class="boss-name" id="boss-name"></div>
        <div class="boss-track"><div class="boss-fill" id="boss-fill"></div></div></div>
      <div class="hud-top">
        <div class="hud-pill" id="hud-progress-label">0 m</div>
        <div class="hud-progress"><div id="hud-progress"></div><i id="hud-best"></i></div>
        <div class="evo" id="evo">
          <div class="evo-label">TIER <b id="evo-tier">1</b></div>
          <div class="evo-bar"><div class="evo-fill" id="evo-fill"></div>
            <div class="evo-pips">${'<i></i>'.repeat(5)}</div></div>
        </div>
      </div>
      <div class="hud-banner" id="hud-banner"></div>
      <div class="popups" id="popups"></div>
      <div class="squad-badge" id="balls-badge">×1</div>
      <div class="hud-tier" id="hud-tier"></div>
      <div class="offer" id="offer"></div>
      <div class="overlay" id="overlay"></div>`;
    const q = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!;
    this.progressLabel = q('hud-progress-label');
    this.progressFill = q('hud-progress');
    this.progressBest = q('hud-best');
    this.tier = q('hud-tier');
    this.gauge = q('evo');
    this.gaugeFill = q('evo-fill');
    this.gaugeTier = q('evo-tier');
    this.pips = Array.from(root.querySelectorAll<HTMLElement>('.evo-pips i'));
    this.balls = q('balls-badge');
    this.overlay = q('overlay');
    this.banner = q('hud-banner');
    this.flashEl = q('hud-flash');
    this.danger = q('danger');
    this.popupLayer = q('popups');
    this.coins = q('coins');
    this.coinPill = q('coin-pill');
    this.gems = q('gems');
    this.gemPill = q('gem-pill');
    this.worldEl = q('world-pill');
    this.bossBar = q('boss-bar');
    this.bossFill = q('boss-fill');
    this.bossName = q('boss-name');
    this.offer = q('offer');
    this.soundBtn = q('btn-sound') as HTMLButtonElement;
    this.hapticsBtn = q('btn-haptics') as HTMLButtonElement;
    this.adTier = q('ad-tier') as HTMLButtonElement;
    for (const b of [this.soundBtn, this.hapticsBtn, this.adTier, this.offer]) {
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
    this.soundBtn.innerHTML = sound ? ICONS.sound : ICONS.mute;
    this.soundBtn.classList.toggle('off', !sound);
    this.hapticsBtn.innerHTML = ICONS.vibrate;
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

  setGems(n: number): void {
    const text = fmt(n);
    if (this.gems.textContent === text) return;
    this.gems.textContent = text;
    this.restartAnim(this.gemPill, 'bump');
  }

  setWorld(n: number): void {
    this.worldEl.textContent = `WORLD ${n}`;
  }

  /** Little coins that fly from a screen point into the coin counter. */
  flyCoins(x: number, y: number, n: number, gem = false): void {
    const target = (gem ? this.gemPill : this.coinPill).getBoundingClientRect();
    const origin = this.root.getBoundingClientRect();
    const tx = target.left - origin.left + 14;
    const ty = target.top - origin.top + 14;
    for (let k = 0; k < Math.min(n, 6); k++) {
      const el = this.flyers[this.flyCursor++ % FLY_POOL];
      el.className = gem ? 'gem coin-fly' : 'coin coin-fly';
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
  }



  /** Top progress: runway shows metres, the smash zone shows % complete. `best` marks the record. */
  setProgress(label: string, frac: number, best: number): void {
    if (this.progressLabel.textContent !== label) this.progressLabel.textContent = label;
    this.progressFill.style.width = `${Math.min(100, frac * 100)}%`;
    this.progressBest.style.left = `${Math.min(100, best * 100)}%`;
    this.progressBest.style.display = best > 0 ? 'block' : 'none';
  }

  setTier(index: number, t: TierConfig, fireRate: number, power: number): void {
    this.tier.innerHTML = `<b>TIER ${index + 1}</b><span>${t.equipmentName}</span><span>${t.projectileName}</span>`
      + `<em>${fireRate.toFixed(1)}/s · ×${fmt(power)} power</em>`;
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

  /** Balls-per-throw badge above the hero. */
  setBalls(icon: string, count: number, x: number, y: number, visible: boolean): void {
    this.balls.style.display = visible ? 'block' : 'none';
    if (!visible) return;
    const text = `${icon}×${count}`;
    if (this.balls.textContent !== text) {
      this.balls.textContent = text;
      this.restartAnim(this.balls, 'bump');
    }
    this.balls.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }

  /** Full-screen color flash: 'bad' (red) or 'tier' (white/gold). */
  /** Low-balls warning: pulsing red vignette + red ball counter. */
  setDanger(on: boolean): void {
    if (this.dangerOn === on) return;
    this.dangerOn = on;
    this.danger.classList.toggle('on', on);
    this.balls.classList.toggle('danger', on);
  }

  flash(kind: 'bad' | 'tier'): void {
    this.flashEl.className = 'hud-flash';
    this.restartAnim(this.flashEl, kind);
  }

  /**
   * Portal wipe: a swirl in the world's colors spins open from the centre until it fills the screen, flashes white,
   * calls `onCovered` (swap what's underneath), then fades away.
   */
  portalWipe(colors: string[], onCovered: () => void): void {
    const el = document.createElement('div');
    el.className = 'portal-wipe';
    const stops = [...colors, ...colors].map((c, i, a) => `${c} ${(i / a.length) * 100}% ${((i + 1) / a.length) * 100}%`).join(', ');
    el.innerHTML = `<div class="pw-swirl" style="background: conic-gradient(${stops})"></div><div class="pw-white"></div>`;
    this.root.appendChild(el);
    setTimeout(() => {
      onCovered();
      el.classList.add('out');
    }, 1000);
    setTimeout(() => el.remove(), 1600);
  }

  /** Arrive somewhere new: white that fades away. */
  fadeFromWhite(): void {
    const el = document.createElement('div');
    el.className = 'fade-white';
    this.root.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  /** Boss intro name card: a dark band that slams in over the screen, then fades. */
  showBossCard(world: number, name: string, seconds = 1.6): void {
    const el = document.createElement('div');
    el.className = 'boss-card';
    el.innerHTML = `<div class="boss-card-band"><small>WORLD ${world} BOSS</small><b>${name.toUpperCase()}</b></div>`;
    this.root.appendChild(el);
    setTimeout(() => el.classList.add('out'), seconds * 1000);
    setTimeout(() => el.remove(), seconds * 1000 + 450);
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

  hideOffer(): void {
    this.offer.className = 'offer';
    this.offer.innerHTML = '';
  }

  /** Title, daily challenge, and the tabbed shop (upgrades / worlds / skins). */
  showMenu(v: MenuView, h: MenuHandlers): void {
    const d = v.daily;
    const done = d.progress >= d.target;
    const dailyBtn = d.claimed
      ? '<span class="daily-done">CLAIMED ✓</span>'
      : done
        ? `<button class="claim">CLAIM ${GEM}${fmt(d.reward)}</button>`
        : `<span class="daily-reward">${GEM}${fmt(d.reward)}</span>`;
    const tabs = (['upgrades', 'worlds', 'store'] as MenuTab[])
      .map((t) => `<button class="tab ${t === v.tab ? 'on' : ''}" data-tab="${t}">${TAB_ICON[t]}${t.toUpperCase()}</button>`).join('');
    const record = v.cleared ? 'CLEARED ✓' : `BEST ${v.bestPct}%`;
    this.overlay.innerHTML = `
      <div class="title small">SPORTS<br/>EVOLUTION</div>
      <div class="world">${v.sportIcon} WORLD ${v.world} · ${v.sportName.toUpperCase()} · ${record}</div>
      <div class="daily panel-ui">
        <div class="daily-head">DAILY CHALLENGE</div>
        <div class="daily-text">${d.text}</div>
        <div class="daily-row"><div class="daily-bar"><div style="width:${Math.min(100, (d.progress / d.target) * 100)}%"></div></div>
          <span class="daily-count">${fmt(Math.min(d.progress, d.target))}/${fmt(d.target)}</span>${dailyBtn}</div>
      </div>
      <div class="cta">DRAG TO RUN</div>
      ${v.bonus ? (v.bonus.state === 'ready'
        ? `<div class="bonus-btn ready panel-ui">✓ +${v.bonus.balls} BALLS NEXT RUN</div>`
        : `<button class="bonus-btn panel-ui" id="bonus-menu"><span class="ad-play">▶</span> START WITH +${v.bonus.balls} BALLS</button>`) : ''}
      <div class="panel panel-ui">
        ${v.test ? `<div class="test-bar"><b>TEST</b>
          <button data-test="coins">+${fmt(v.test.coins)} 🪙</button><button data-test="gems">+500 💎</button>
          <button data-test="clear">CLEAR WORLD</button><button data-test="reset">RESET</button></div>` : ''}
        <div class="tabs">${tabs}</div>
        <div class="tab-body">${this.tabBody(v)}</div>
      </div>`;
    this.overlay.className = `overlay visible menu ${v.tab === 'store' ? 'compact' : ''}`;
    this.root.classList.add('in-menu');
    this.setCoins(v.coins);
    this.setGems(v.gems);
    this.setWorld(v.world);
    const on = (sel: string, fn: (el: HTMLElement) => void) =>
      this.overlay.querySelectorAll<HTMLElement>(sel).forEach((el) => el.addEventListener('click', () => fn(el)));
    // UI presses must not reach DragInput (which would start the run)
    this.overlay.querySelectorAll('.panel-ui').forEach((el) => el.addEventListener('pointerdown', (e) => e.stopPropagation()));
    on('[data-tab]', (el) => h.onTab(el.dataset.tab as MenuTab));
    const body = this.overlay.querySelector<HTMLElement>('.tab-body');
    const sel = this.overlay.querySelector<HTMLElement>('.map-node.on');
    if (body && sel) body.scrollTop = sel.offsetTop - body.clientHeight / 2;
    on('button.buy[data-id]', (el) => h.onBuy(el.dataset.id as UpgradeId));
    on('[data-world]', (el) => h.onWorld(el.dataset.world!));
    on('[data-cosmetic]', (el) => h.onCosmetic(el.dataset.kind as 'skins' | 'trails' | 'jerseys', el.dataset.cosmetic!));
    this.overlay.querySelectorAll<HTMLElement>('[data-preview]').forEach((el) => el.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return; // the buy/equip button handles itself
      h.onPreview(el.dataset.preview!);
    }));
    on('button.claim', () => h.onClaim());
    on('[data-test]', (el) => h.onTest(el.dataset.test as TestAction));
    on('#bonus-menu', () => h.onBonus());
  }

  /**
   * World map: a winding trail of world nodes, World 1 at the bottom climbing upward. Cleared nodes are gold with a
   * check, the selected one pulses with a pin, locked ones are grey with a padlock; the trail is gold up to the
   * furthest unlocked world.
   */
  private worldMap(worlds: WorldCard[]): string {
    const STEP = 86;
    const xs = [26, 54, 78, 54];
    const n = worlds.length;
    const h = n * STEP + 30;
    const pos = worlds.map((_, i) => ({ x: xs[i % xs.length], y: h - 50 - i * STEP }));
    const frontier = worlds.reduce((k, w, i) => (w.locked ? k : i), 0);
    const seg = (from: number, to: number, cls: string) => {
      if (to <= from) return '';
      const pts = pos.slice(from, to + 1).map((p) => `${p.x},${p.y}`).join(' ');
      return `<polyline class="${cls}" points="${pts}" />`;
    };
    const path = `<svg class="map-path" viewBox="0 0 100 ${h}" preserveAspectRatio="none" style="height:${h}px">
      ${seg(frontier, n - 1, 'trail-locked')}${seg(0, frontier, 'trail-open')}</svg>`;
    const nodes = worlds.map((w, i) => {
      const p = pos[i];
      const status = w.locked ? `${ICONS.lock}<span>${w.lockHint}</span>`
        : w.cleared ? `${ICONS.check}<span>CLEARED</span>` : `<span>BEST ${w.bestPct}%</span>`;
      return `<button class="map-node ${w.selected ? 'on' : ''} ${w.locked ? 'locked' : ''} ${w.cleared ? 'cleared' : ''}"
        data-world="${w.id}" ${w.locked ? 'disabled' : ''} style="left:${p.x}%;top:${p.y}px">
        ${w.selected ? '<i class="map-pin"></i>' : ''}
        <span class="map-disc"><b>${w.icon}</b><em>${w.number}</em></span>
        <span class="map-name">${w.name}</span><span class="map-status">${status}</span></button>`;
    }).join('');
    return `<div class="world-map" style="height:${h}px">${path}${nodes}</div>`;
  }

  private tabBody(v: MenuView): string {
    if (v.tab === 'worlds') return this.worldMap(v.worlds);
    if (v.tab === 'store') {
      const grid = (kind: 'skins' | 'trails' | 'jerseys', items: CosmeticCard[]) => `<div class="cos-grid">${items.map((c) => {
        const label = c.state === 'equipped' ? 'EQUIPPED'
          : c.state === 'owned' ? 'EQUIP'
            : c.state === 'buy' ? `${GEM}${fmt(c.cost ?? 0)}` : '🔒';
        const disabled = c.state === 'equipped' || c.state === 'locked' || (c.state === 'buy' && !c.affordable);
        const swatch = kind === 'jerseys'
          ? `<i class="shirt" style="background:${c.swatch}"><b>${c.number ?? ''}</b></i>`
          : `<i class="swatch" style="background:${c.swatch}"></i>`;
        return `<div class="cos-card ${c.state} ${c.previewing ? 'previewing' : ''}" ${kind === 'jerseys' ? `data-preview="${c.id}"` : ''}>
          ${swatch}<span class="cos-name">${c.name}</span>
          ${c.hint ? `<span class="cos-hint">${c.hint}</span>` : ''}
          <button class="cos-btn" data-kind="${kind}" data-cosmetic="${c.id}" ${disabled ? 'disabled' : ''}>${label}</button></div>`;
      }).join('')}</div>`;
      return `<div class="cos-head">JERSEYS <small>tap to try on</small></div>${grid('jerseys', v.jerseys)}`
        + `<div class="cos-head">BALL SKINS</div>${grid('skins', v.skins)}<div class="cos-head">TRAILS</div>${grid('trails', v.trails)}`;
    }
    return `<div class="shop">${v.upgrades.map((u) => {
      const shown = Math.min(u.max, 10);
      const filled = Math.min(shown, Math.round((u.level / u.max) * shown));
      const pips = `<div class="pips">${Array.from({ length: shown }, (_, k) => `<i class="${k < filled ? 'on' : ''}"></i>`).join('')}</div>`;
      const btn = u.cost === null
        ? '<button class="buy" disabled>MAX</button>'
        : `<button class="buy" data-id="${u.id}" ${u.affordable ? '' : 'disabled'}>${COIN}${fmt(u.cost)}</button>`;
      const lvl = u.max >= 100 ? `LV ${u.level}` : `LV ${u.level}/${u.max}`;
      return `<div class="card"><div class="card-name">${u.name}</div><div class="card-effect">${u.effect}</div>
        <div class="card-level">${lvl}</div>${u.max >= 100 ? '' : pips}${btn}</div>`;
    }).join('')}</div>`;
  }

  showResults(r: ResultsView, h: ResultsHandlers): void {
    const newBest = !r.cleared && r.depthPct > r.prevBestPct;
    const title = r.cleared ? 'WORLD CLEARED!' : newBest ? 'NEW BEST!' : 'KNOCKED OUT!';
    const sub = r.cleared
      ? (r.nextWorldName ? `${r.nextWorldName.toUpperCase()} UNLOCKED` : 'ALL WORLDS CLEARED')
      : `WORLD ${r.world} · ${r.sportName.toUpperCase()}`;
    const pct = r.cleared ? 100 : r.depthPct;
    this.overlay.innerHTML = `
      <div class="title rv stamp" style="--d:0s">${title}</div>
      <div class="world rv" style="--d:.15s">${sub}</div>
      <div class="depth-meter rv" style="--d:.25s">
        <div class="depth-pct"><span id="r-pct">0</span><small>%</small></div>
        <div class="depth-bar"><div id="r-bar" style="width:0%"></div>
          ${r.prevBestPct > 0 ? `<i style="left:${r.prevBestPct}%"></i>` : ''}</div>
        <div class="depth-cap">${r.cleared ? 'BOSS KNOCKED OUT' : `SMASH ZONE COMPLETE · BEST ${Math.max(r.depthPct, r.prevBestPct)}%`}</div>
      </div>
      <div class="breakdown">
        <div class="rv" style="--d:1.0s"><span>Blocks smashed</span><b>${r.blocks}</b></div>
        <div class="rv" style="--d:1.1s"><span>Tier · balls</span><b>${r.tier + 1} · ×${r.balls}</b></div>
        <div class="rv" style="--d:1.2s"><span>Gems</span><b>${GEM}${fmt(r.gems)}</b></div>
        <div class="total rv" style="--d:1.3s"><span>COINS</span><b id="r-total">${COIN}0</b></div>
      </div>
      <div class="late">
        ${r.doubleOffer ? `<button class="double-btn" id="double-btn"><span class="ad-play">▶</span> 2× COINS</button>` : ''}
        ${r.bonusBalls && !r.cleared ? `<button class="bonus-btn" id="bonus-retry"><span class="ad-play">▶</span> +${r.bonusBalls} BALLS & RETRY</button>` : ''}
        <div class="result-extra">${r.daily ? `<div class="r-daily">${r.daily}</div>` : ''}
          ${r.unlocks.map((u) => `<div class="r-unlock">NEW! ${u}</div>`).join('')}</div>
        <div class="result-actions">
          <button class="act act-upgrade" id="act-upgrade">UPGRADE</button>
          ${r.cleared && r.nextWorldName
            ? `<button class="act act-main" id="act-next">NEXT WORLD ▶</button>`
            : `<button class="act act-main" id="act-retry">RETRY ↻</button>`}
        </div>
      </div>`;
    this.overlay.className = `overlay visible results revealing ${r.cleared || newBest ? 'win' : 'lose'}`;
    this.root.classList.add('in-menu');
    this.reveal(r, pct, h.sfx);
    const bind = (id: string, fn: () => void) => {
      const el = this.overlay.querySelector<HTMLButtonElement>(`#${id}`);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      el.addEventListener('click', fn);
    };
    bind('double-btn', h.onDouble);
    bind('bonus-retry', h.onBonusRetry);
    bind('act-retry', h.onRetry);
    bind('act-upgrade', h.onUpgrade);
    bind('act-next', h.onNext);
  }

  /** After the 2× coins ad pays out. */
  private revealToken = 0;

  /**
   * Results reveal: the title stamps in, depth counts up with ticks while the bar fills, rows slide in, the coin
   * total counts up while coins fly into the wallet pill, then the buttons arrive (no accidental skip taps).
   */
  private reveal(r: ResultsView, pct: number, sfx?: RevealSfx): void {
    const token = ++this.revealToken;
    const pctEl = this.overlay.querySelector<HTMLElement>('#r-pct');
    const bar = this.overlay.querySelector<HTMLElement>('#r-bar');
    const total = this.overlay.querySelector<HTMLElement>('#r-total');
    const startWallet = Math.max(0, r.wallet - r.coins);
    this.setCoins(startWallet);
    if (r.cleared || r.depthPct > r.prevBestPct) setTimeout(() => token === this.revealToken && sfx?.stamp(), 120);
    const count = (from: number, to: number, ms: number, delay: number, draw: (v: number) => void, tick?: () => void) => {
      const t0 = performance.now() + delay;
      let last = -1;
      const step = (now: number) => {
        if (token !== this.revealToken) return;
        const k = Math.max(0, Math.min(1, (now - t0) / ms));
        const e = 1 - Math.pow(1 - k, 3);
        const v = from + (to - from) * e;
        draw(v);
        const q = Math.floor(e * 12);
        if (k > 0 && q !== last) { last = q; tick?.(); }
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    count(0, pct, 750, 350, (v) => {
      if (pctEl) pctEl.textContent = String(Math.round(v));
      if (bar) bar.style.width = `${v}%`;
    }, () => sfx?.tick());
    count(0, r.coins, 800, 1350, (v) => {
      if (total) total.innerHTML = `${COIN}${fmt(Math.round(v))}`;
      this.setCoins(startWallet + Math.round(v));
    });
    if (r.coins > 0) {
      setTimeout(() => {
        if (token !== this.revealToken || !total) return;
        const a = total.getBoundingClientRect();
        const o = this.root.getBoundingClientRect();
        for (let i = 0; i < 4; i++) {
          setTimeout(() => {
            if (token !== this.revealToken) return;
            this.flyCoins(a.left - o.left + 20, a.top - o.top, 2);
            sfx?.coin();
          }, i * 160);
        }
      }, 1400);
    }
    setTimeout(() => {
      if (token === this.revealToken) this.overlay.classList.remove('revealing');
    }, 2100);
  }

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
