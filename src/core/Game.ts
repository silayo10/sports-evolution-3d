import * as THREE from 'three';
import type { SportConfig, TierConfig } from '../config/types';
import { boardFor, type BoardDef } from '../config/worlds';
import { Renderer } from '../render/Renderer';
import { CameraRig } from '../render/CameraRig';
import { DragInput } from '../input/DragInput';
import { Track, TRACK_HALF_WIDTH } from '../world/Track';
import { Arena } from '../world/Arena';
import { Scenery } from '../world/Scenery';
import { FinishLine } from '../world/FinishLine';
import { Portal } from '../world/Portal';
import { BestFlag } from '../world/BestFlag';
import { Player } from '../entities/Player';
import { RiggedVisual } from '../entities/AthleteVisual';
import type { CharacterAssets } from '../render/CharacterAssets';
import { JERSEYS, resolveJersey } from '../config/jerseys';
import { jerseySwatch } from '../ui/jerseySwatch';
import { ProjectilePool, type Projectile } from '../entities/Projectile';
import type { Gate } from '../entities/Gate';
import { Boss } from '../entities/Boss';
import { FireSystem } from '../systems/FireSystem';
import { GateSystem } from '../systems/GateSystem';
import { BlockField, type Block } from '../systems/BlockField';
import {
  absorbsProjectiles, applyCount, effectiveFireRate, gateLabel, isGood, splitsProjectiles,
} from '../systems/gateMath';
import { MAX_TIER, TIER_XP, tierForXp, tierProgress, xpToNextTier } from '../systems/evolution';
import { blockCoins, blockGems, bossCoins, bossGems, totalCoins } from '../systems/economy';
import {
  worldDamageScale, BLOCK_HALF_DEPTH, AD_BONUS_BALLS, BOSS_APPROACH, BOSS_AT, BOSS_PUSHBACK, BOSS_SLAM_EVERY, HIT_GRACE, HIT_LOSS, PORTAL_AT, PORTAL_SPEED,
  PLANT_AT, RUNWAY_SPEED, SLAM_LOSS, ballsAfterHit, ZONE_LEN, ZONE_SPEED, ZONE_START,
  depthFraction,
} from '../systems/smashZone';
import {
  UPGRADES, fireRateBonus, incomeMultiplier, powerMultiplier, startingBalls, upgradeCost,
  type UpgradeId,
} from '../meta/Upgrades';
import { readTestMode } from '../meta/testMode';
import {
  SAVE_KEY, isWorldUnlocked, loadSave, tryBuy, worldEntry, worldProgress, writeSave, type SaveState, type WorldProgress,
} from '../meta/SaveData';
import { applySkin, buyOrEquip, equippedJersey, equippedSkin, equippedTrail, isUnlocked, unlockedIds, type CosmeticKind } from '../meta/cosmetics';
import { dailyFor, progressAfterRun, todayKey, type DailyChallenge } from '../meta/daily';
import { BALL_SKINS, TRAIL_SKINS, type Unlock } from '../config/cosmetics';
import { Particles } from '../fx/Particles';
import { Trails } from '../fx/Trails';
import { PopupText } from '../fx/PopupText';
import { Hud, type CosmeticCard, type MenuTab } from '../ui/Hud';
import { fmt } from '../ui/format';
import { AudioService } from '../services/AudioService';
import { HapticsService } from '../services/HapticsService';
import { createAdService, type AdService } from '../services/AdService';
import { Loop } from './Loop';
import { FPS_WINDOW, castShadows, nextGfx, type GfxLevel } from '../render/Quality';
import { toonRim } from '../render/ToonMaterials';
import { glowSettings } from '../render/Glow';
import { Time } from './Time';

export type GameState = 'menu' | 'run' | 'smash' | 'portal' | 'results';

const CRIT_CHANCE = 0.1;
/** Multiplier-gate splits stack the copies on top of each other (m apart) and let them drift a little sideways (m/s). */
const SPLIT_STACK = 0.4;
const SPLIT_DRIFT = 0.25;
const GOLD = '#ffd23f';
const GEM_BLUE = '#5ad8ff';
/** Slow demo fire on the menu so skins / trails can be previewed. */
const MENU_FIRE_RATE = 2;
/** Hand throwers: wind-up before each release, at most this long and at most this share of the throw gap. */
const WINDUP_MAX = 0.16;
const WINDUP_SHARE = 0.5;
/** Seconds of stumble before the results appear after a knockout. */
const KO_PAUSE = 1.1;
/** Boss intro (real seconds): camera swings to the boss, name card, roar. Gameplay holds still meanwhile. */
const INTRO_TIME = 1.8;
/** The boss rears back this long before each slam lands (the telegraph). */
const SLAM_WINDUP = 0.45;
/** The boss touches the hero when its front gets this close (m). */
const BOSS_CONTACT = 0.9;

/** Mutable state of the current run. */
interface RunState {
  balls: number;
  rateBonus: number;
  power: number;
  xp: number;
  tier: number;
  coins: number;
  gems: number;
  maxTier: number;
  maxBalls: number;
}

/** Owns the scene and runs one world (sport): runway → smash zone → boss → portal. */
export class Game {
  state: GameState = 'menu';
  readonly scene = new THREE.Scene();
  readonly time = new Time();
  readonly run: RunState = { balls: 1, rateBonus: 0, power: 1, xp: 0, tier: 0, coins: 0, gems: 0, maxTier: 0, maxBalls: 1 };
  readonly save: SaveState = loadSave();
  readonly audio = new AudioService();
  readonly haptics = new HapticsService();
  private readonly renderer: Renderer;
  private readonly cameraRig: CameraRig;
  private readonly input: DragInput;
  private sport: SportConfig;
  private track!: Track;
  private arena!: Arena;
  private scenery: Scenery | null = null;
  private player!: Player;
  private pool!: ProjectilePool;
  private fire!: FireSystem;
  private readonly gates: GateSystem;
  private readonly blocks: BlockField;
  private readonly particles: Particles;
  private readonly trails: Trails;
  private readonly popups: PopupText;
  private readonly hud: Hud;
  private readonly loop: Loop;
  private readonly ads: AdService;
  private readonly bestFlag = new BestFlag();
  private board: BoardDef = boardFor(0);
  private zoneLine: FinishLine | null = null;
  private boss: Boss | null = null;
  private portal: Portal | null = null;
  private kindColors: string[][] = [];
  /** The boss is marching at the planted hero. */
  private bossFight = false;
  private bossSpeed = 0;
  /** Graphics level (render/Quality.ts) + the FPS sample that may lower it. */
  private gfx: GfxLevel = 2;
  /** Auto-lowering on slow devices (tests switch it off). */
  autoGfx = true;
  private fpsTime = 0;
  private fpsFrames = 0;
  /** The portal swirl wipe has started (once per clear). */
  private portalWipe = false;
  /** Boss intro progress in real seconds (null = not playing). */
  private introT: number | null = null;
  /** Seconds until the boss's next slam lands. */
  private slamIn = 0;
  private winding = false;
  /** Seconds since the hero lost their last ball (null = still standing). */
  private koT: number | null = null;
  /** Can't lose balls again until this runs out (straddling two blocks = one hit). */
  private hitGrace = 0;
  /** The `bonus_balls` ad was watched: the next run starts with +AD_BONUS_BALLS. */
  private bonusReady = false;
  private portalT = 0;
  private sparkBudget = 0;
  private lastCrit = 0;
  private lastShock = 0;
  private lastCoinPopup = 0;
  private clock = 0;
  private bossDmgAccum = 0;
  private bossPopupT = 0;
  private menuTab: MenuTab = 'upgrades';
  /** Gameplay frozen (rewarded ad on screen). */
  private paused = false;
  private adTierUsed = false;
  private lastRunTotal = 0;
  private doubled = false;
  private daily: DailyChallenge;
  private readonly tmp = new THREE.Vector3();
  private readonly tmp2 = new THREE.Vector3();
  /** Playtest mode (`?test`): every world selectable, TEST bar in the menu. */
  readonly testMode = readTestMode(
    typeof location === 'undefined' ? '' : location.search, typeof localStorage === 'undefined' ? null : localStorage,
  );

  /** Jersey being tried on in the store (null = wear the equipped one). */
  private previewJersey: string | null = null;

  constructor(
    canvas: HTMLCanvasElement, frame: HTMLElement, hudRoot: HTMLElement, private readonly sports: SportConfig[],
    private readonly characters: CharacterAssets | null = null,
  ) {
    this.renderer = new Renderer(canvas, frame);
    this.cameraRig = new CameraRig(this.renderer.camera);
    this.input = new DragInput(frame, TRACK_HALF_WIDTH);
    this.hud = new Hud(hudRoot);
    this.input.onPress = () => this.onPress();
    // Capture phase: runs before UI buttons stop propagation, so any first tap unlocks audio (iOS rule).
    frame.addEventListener('pointerdown', () => this.audio.unlock(), { capture: true });
    this.ads = createAdService(frame);
    this.audio.setEnabled(this.save.settings.sound);
    this.haptics.enabled = this.save.settings.haptics;
    this.hud.setSettings(this.save.settings.sound, this.save.settings.haptics);
    this.hud.bindSettings(() => this.toggleSetting('sound'), () => this.toggleSetting('haptics'));
    this.hud.bindAdTier(() => void this.claimAdTier());

    this.particles = new Particles(this.scene);
    this.trails = new Trails(this.scene);
    this.popups = new PopupText(this.hud.popupLayer);
    this.scene.add(this.bestFlag.root);
    this.daily = this.refreshDaily();
    const order = sports.map((s) => s.id);
    const saved = sports.find((s) => s.id === this.save.world);
    this.sport = saved && this.worldOpen(saved.id, order) ? saved : sports[0];
    this.loadSport(this.sport);
    this.gates = new GateSystem(this.scene, {
      onPass: (g) => this.onGatePass(g),
      onShot: (g, p) => this.onGateShot(g, p),
    });
    this.blocks = new BlockField(this.scene, {
      damageFor: (p) => {
        const crit = Math.random() < CRIT_CHANCE;
        return { dmg: p.damage * (crit ? 2 : 1), crit };
      },
      onHit: (b, p, killed, crit) => this.onBlockHit(b, p, killed, crit),
      onSplash: (b, killed) => killed && this.onBlockBroken(b),
    });

    this.loop = new Loop(
      (dt) => this.update(dt),
      (frameDt) => this.render(frameDt),
    );
    this.reset();
  }

  start(): void {
    this.loop.start();
  }

  private get worldIndex(): number {
    return this.sports.indexOf(this.sport);
  }

  private get order(): string[] {
    return this.sports.map((s) => s.id);
  }

  /** (Re)build everything that depends on the sport's theme. */
  private loadSport(sport: SportConfig): void {
    this.sport = sport;
    this.arena?.dispose(this.scene);
    this.track?.dispose(this.scene);
    if (this.player) {
      this.scene.remove(this.player.root);
      this.player.dispose();
    }
    this.scenery?.dispose();
    this.arena = new Arena(this.scene, sport.arena);
    this.scenery = new Scenery(this.scene, sport.scenery, sport.arena.sky, this.sports.indexOf(sport), PORTAL_AT);
    this.track = new Track(sport.arena, sport.scenery.bed);
    this.scene.add(this.track.group);
    const jersey = resolveJersey(equippedJersey(this.save), sport);
    this.player = new Player(
      sport.arena, this.characters ? new RiggedVisual(this.characters, sport, jersey) : undefined, sport.kit.hold === 'ball',
    );
    this.player.setJersey(jersey);
    this.scene.add(this.player.root);
    const tier = sport.tiers[0];
    this.pool ??= new ProjectilePool(this.scene, tier.projectile);
    this.fire = new FireSystem(this.player, this.pool, tier);
    if (this.player.holdsBall) {
      this.fire.windupLead = (rate) => Math.min(WINDUP_MAX, WINDUP_SHARE / rate);
      this.fire.onWindup = (lead) => this.player.windup(lead);
    }
    this.fire.arc = sport.kit.arc ?? 0;
    this.fire.damageScale = worldDamageScale(this.sports.indexOf(sport));
    this.fire.aimAt = (x, z) => this.aimAt(x, z);
    this.fire.onVolley = () => {
      if (this.state === 'run' || this.state === 'smash') this.audio.shoot(this.sport.sound, this.run.tier);
    };
    this.kindColors = sport.obstacles.map((o) => [...new Set(o.model.parts.map((p) => p.color))]);
  }

  private toggleSetting(key: 'sound' | 'haptics'): void {
    const st = this.save.settings;
    st[key] = !st[key];
    writeSave(this.save);
    this.audio.setEnabled(st.sound);
    this.haptics.enabled = st.haptics;
    this.hud.setSettings(st.sound, st.haptics);
    this.audio.click();
    this.haptics.selection();
  }

  /** Engine hum scales with the high tiers, only while running. */
  private updateEngine(): void {
    const active = this.state === 'run' || this.state === 'smash';
    this.audio.setEngine(active ? Math.max(0, (this.run.tier - 2) / 2) : 0);
  }

  /** Rewarded ad: free mid-run tier upgrade (once per run). */
  private async claimAdTier(): Promise<void> {
    if (this.state !== 'run' || this.paused || this.adTierUsed || this.run.tier >= MAX_TIER) return;
    this.paused = true;
    this.hud.setAdTier(false);
    this.audio.setEngine(0);
    const res = await this.ads.showRewardedVideo('free_tier_upgrade');
    this.paused = false;
    if (res.rewarded && this.state === 'run') {
      this.adTierUsed = true;
      this.popups.spawn(this.tmp.copy(this.player.position).setY(3), 'FREE TIER UP!', 'tech', 1.2);
      this.addXp(xpToNextTier(this.run.xp));
    }
    this.updateEngine();
  }

  /** Rewarded ad on the results screen: doubles the coins just banked. */
  private async claimDouble(): Promise<void> {
    if (this.state !== 'results' || this.doubled || this.paused) return;
    this.paused = true;
    const res = await this.ads.showRewardedVideo('double_coins');
    this.paused = false;
    if (!res.rewarded || this.doubled) return;
    this.doubled = true;
    this.wallet.coins += this.lastRunTotal;
    writeSave(this.save);
    this.hud.setCoins(this.wallet.coins);
    this.hud.markDoubled(this.lastRunTotal * 2);
    this.audio.buy();
    this.haptics.notify('success');
  }

  private selectWorld(id: string): void {
    const next = this.sports.find((s) => s.id === id);
    if (this.state !== 'menu' || !next || next === this.sport || !this.worldOpen(id)) return;
    this.save.world = id;
    writeSave(this.save);
    this.loadSport(next);
    this.reset();
  }

  /** The current world's own wallet + upgrade levels (every world is a fresh climb). */
  private get wallet(): WorldProgress {
    return worldEntry(this.save, this.sport.id);
  }

  /**
   * Graphics level: 2 = shadow map (hero, boss, blocks cast; track + ground receive) + rim light + glows,
   * 1 = no shadows, 0 = also no rim / glows and pixel ratio 1.
   */
  setGfx(level: GfxLevel): void {
    this.save.settings.gfx = level;
    writeSave(this.save);
    this.applyGfx(level);
  }

  private applyGfx(level: GfxLevel): void {
    const shadows = level >= 2;
    const r = this.renderer.three;
    const changed = r.shadowMap.enabled !== shadows;
    this.gfx = level;
    r.shadowMap.enabled = shadows;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.arena.sun.castShadow = shadows;
    this.player.setRealShadows(shadows);
    if (this.boss) castShadows(this.boss.root, shadows);
    this.blocks.castShadows(shadows);
    toonRim.value = level >= 1 ? 0.32 : 0;
    glowSettings.enabled = level >= 1;
    r.setPixelRatio(level === 0 ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.resize();
    if (changed) {
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (!m) return;
        for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true;
      });
    }
  }

  /** Steps graphics down while running below MIN_FPS (sampled over FPS_WINDOW seconds of play). */
  private sampleFps(frameDt: number): void {
    if (!this.autoGfx || this.paused || (this.state !== 'run' && this.state !== 'smash')) return;
    this.fpsTime += frameDt;
    this.fpsFrames++;
    if (this.fpsTime < FPS_WINDOW) return;
    const next = nextGfx(this.gfx, this.fpsFrames / this.fpsTime);
    this.fpsTime = 0;
    this.fpsFrames = 0;
    if (next !== this.gfx) this.setGfx(next);
  }

  /** Unlocked by progress, or by test mode (which never touches the save's progress). */
  private worldOpen(id: string, order = this.order): boolean {
    return this.testMode || isWorldUnlocked(this.save, order, id);
  }

  /** TEST bar actions (test mode only). */
  private testAction(action: 'coins' | 'gems' | 'clear' | 'reset'): void {
    if (!this.testMode || this.state !== 'menu') return;
    const save = this.save;
    if (action === 'reset') {
      if (!confirm('Reset ALL progress (coins, upgrades, worlds, cosmetics)?')) return;
      localStorage.removeItem(SAVE_KEY);
      location.reload();
      return;
    }
    if (action === 'coins') this.wallet.coins += this.testCoins;
    if (action === 'gems') save.gems += 500;
    if (action === 'clear') {
      const wp = worldProgress(save, this.sport.id);
      save.worlds[this.sport.id] = { ...wp, cleared: true, bestDepth: 1 };
      save.stats.worldsCleared = Object.values(save.worlds).filter((p) => p.cleared).length;
    }
    writeSave(save);
    this.audio.buy();
    this.buildWorld(); // best flag
    this.showMenu();
  }

  /** Coins the TEST button adds: plenty for this world's upgrade prices. */
  private get testCoins(): number {
    return Math.max(1e6, bossCoins(this.worldIndex) * 25);
  }

  /** Today's challenge; resets saved progress when the date rolls over. */
  private refreshDaily(): DailyChallenge {
    const today = todayKey();
    if (this.save.daily.date !== today) this.save.daily = { date: today, progress: 0, claimed: false };
    return dailyFor(today);
  }

  private get tierConfig(): TierConfig {
    return this.sport.tiers[this.run.tier];
  }

  private get fireRate(): number {
    return effectiveFireRate(this.tierConfig.fireRate, this.run.rateBonus);
  }

  private get distance(): number {
    return -this.player.position.z;
  }

  // ── run flow ──────────────────────────────────────────────

  /** Back to the menu with this world's board rebuilt fresh. */
  private reset(): void {
    this.daily = this.refreshDaily();
    this.board = boardFor(this.worldIndex);
    this.buildWorld();
    this.player.reset();
    this.input.reset();
    this.track.reset();
    this.gates.load(this.board.gateRows);
    this.blocks.load(this.board, this.sport);
    this.pool.clear();
    this.particles.clear();
    this.trails.clear();
    this.popups.clear();
    this.hud.hideBoss();
    this.hud.hideOffer();
    this.hud.setAdTier(false);
    this.adTierUsed = false;
    this.bossFight = false;
    this.koT = null;
    this.introT = null;
    this.portalWipe = false;
    this.cameraRig.setFocus(null);
    this.hitGrace = 0;
    this.paused = false;
    this.cameraRig.setZoom(0);
    this.applyUpgradesToRun();
    this.audio.setEngine(0);
    this.audio.setCrowd(0.4);
    this.state = 'menu';
    this.applyGfx(this.save.settings.gfx as GfxLevel);
    this.audio.setMusic(this.worldIndex, 'menu');
    this.player.visual.celebrate(false); // back to idle
    this.showMenu();
  }

  /** Starting balls / tier / fire rate / power come from permanent upgrades. */
  private applyUpgradesToRun(): void {
    const u = this.wallet.upgrades;
    const xp = TIER_XP[Math.min(MAX_TIER, u.startTier)];
    const balls = startingBalls(u.multishot);
    Object.assign(this.run, {
      balls, rateBonus: fireRateBonus(u.fireRate), power: powerMultiplier(u.power), xp, coins: 0, gems: 0, maxBalls: balls,
    });
    this.setTier(tierForXp(xp), false);
    this.run.maxTier = this.run.tier;
    const g = tierProgress(xp);
    this.hud.setGauge(g.tier, g.frac);
  }

  private buildWorld(): void {
    if (this.zoneLine) this.scene.remove(this.zoneLine.root);
    this.boss?.dispose(this.scene);
    this.portal?.dispose(this.scene);
    const a = this.sport.arena;
    this.zoneLine = new FinishLine(-ZONE_START, a.accent, 'SMASH ZONE');
    this.boss = new Boss(this.sport.boss, -BOSS_AT, 0, this.board.bossHp);
    this.portal = new Portal(-PORTAL_AT, a.accent, a.accent2);
    this.scene.add(this.zoneLine.root, this.boss.root, this.portal.root);
    const best = worldProgress(this.save, this.sport.id).bestDepth;
    this.bestFlag.set(ZONE_START + best * ZONE_LEN, Math.round(best * 100));
  }

  private showMenu(): void {
    const save = this.save;
    const cosmetic = (kind: CosmeticKind, id: string, name: string, unlock: Unlock, swatch: string): CosmeticCard => {
      const equipped = save[kind].equipped === id;
      const unlocked = isUnlocked(save, kind, id);
      if (equipped) return { id, name, swatch, state: 'equipped' };
      if (unlocked) return { id, name, swatch, state: 'owned' };
      if (unlock.kind === 'gems') return { id, name, swatch, state: 'buy', cost: unlock.cost, affordable: save.gems >= unlock.cost };
      return { id, name, swatch, state: 'locked', hint: unlock.kind === 'achievement' ? unlock.label : '' };
    };
    const ball = this.sport.tiers[0].projectile.parts[0].color;
    const wp = worldProgress(save, this.sport.id);
    this.hud.showMenu(
      {
        tab: this.menuTab,
        sportName: this.sport.name,
        sportIcon: this.sport.icon,
        world: this.worldIndex + 1,
        bestPct: Math.round(wp.bestDepth * 100),
        cleared: wp.cleared,
        coins: this.wallet.coins,
        gems: save.gems,
        upgrades: UPGRADES.map((u) => {
          const level = this.wallet.upgrades[u.id];
          const cost = upgradeCost(u.id, level, this.worldIndex);
          return { id: u.id, name: u.name, level, max: u.max, effect: u.effect(level), cost, affordable: cost !== null && this.wallet.coins >= cost };
        }),
        worlds: this.sports.map((s, i) => {
          const p = worldProgress(save, s.id);
          return {
            id: s.id, name: s.name, icon: s.icon, number: i + 1, bestPct: Math.round(p.bestDepth * 100),
            cleared: p.cleared, locked: !this.worldOpen(s.id), selected: s === this.sport,
            lockHint: i > 0 ? `Beat ${this.sports[i - 1].name}` : '',
          };
        }),
        jerseys: JERSEYS.map((j) => {
          const r = resolveJersey(j, this.sport);
          return { ...cosmetic('jerseys', j.id, j.name, j.unlock, jerseySwatch(r)), number: r.number, previewing: this.previewJersey === j.id };
        }),
        skins: BALL_SKINS.map((k) => cosmetic('skins', k.id, k.name, k.unlock,
          `radial-gradient(circle at 35% 35%, #fff 0 8%, ${k.body ?? ball} 30%)`)),
        trails: TRAIL_SKINS.map((t) => cosmetic('trails', t.id, t.name, t.unlock,
          t.colors ? `linear-gradient(135deg, ${t.colors.join(', ')})` : 'linear-gradient(135deg, #fff, #bff4ff, #ff8a1f)')),
        test: this.testMode ? { coins: this.testCoins } : null,
        bonus: this.bonusReady ? { balls: AD_BONUS_BALLS, state: 'ready' }
          : this.ads.isRewardedReady('bonus_balls') ? { balls: AD_BONUS_BALLS, state: 'offer' } : null,
        daily: {
          text: this.daily.text, progress: save.daily.progress, target: this.daily.target,
          reward: this.daily.reward, claimed: save.daily.claimed,
        },
      },
      {
        onBuy: (id) => this.buy(id),
        onTab: (tab) => { this.menuTab = tab; this.audio.click(); this.showMenu(); },
        onWorld: (id) => this.selectWorld(id),
        onCosmetic: (kind, id) => this.equipCosmetic(kind, id),
        onPreview: (id) => this.tryOnJersey(id),
        onClaim: () => this.claimDaily(),
        onTest: (a) => this.testAction(a),
        onBonus: () => void this.claimBonusBalls(false),
      },
    );
  }

  /** Store try-on: show a jersey on the hero without buying it. Tapping it again takes it off. */
  private tryOnJersey(id: string): void {
    if (this.state !== 'menu') return;
    this.previewJersey = this.previewJersey === id ? null : id;
    this.wearJersey();
    this.player.bounce(0.6);
    this.audio.click();
    this.showMenu();
  }

  private wearJersey(): void {
    const def = (this.previewJersey && JERSEYS.find((j) => j.id === this.previewJersey)) || equippedJersey(this.save);
    this.player.setJersey(resolveJersey(def, this.sport));
  }

  private equipCosmetic(kind: CosmeticKind, id: string): void {
    if (this.state !== 'menu' || !buyOrEquip(this.save, kind, id)) return;
    writeSave(this.save);
    if (kind === 'jerseys') {
      this.previewJersey = null;
      this.wearJersey();
    }
    this.setTier(this.run.tier, false);
    this.audio.buy();
    this.haptics.selection();
    const p = this.tmp.copy(this.player.position).setY(2.2);
    this.particles.burst(p, GOLD, { count: 20, speed: 5, up: 3, size: 0.18 });
    this.showMenu();
  }

  private claimDaily(): void {
    const d = this.save.daily;
    if (d.claimed || d.progress < this.daily.target) return;
    d.claimed = true;
    this.save.gems += this.daily.reward;
    this.save.stats.dailiesDone++;
    writeSave(this.save);
    this.audio.buy();
    this.haptics.notify('success');
    const p = this.tmp.copy(this.player.position).setY(2.4);
    this.particles.burst(p, GEM_BLUE, { count: 40, speed: 8, up: 5, size: 0.24 });
    this.hud.flash('tier');
    this.showMenu();
  }

  private buy(id: UpgradeId): void {
    if (this.state !== 'menu' || !tryBuy(this.save, this.sport.id, id, this.worldIndex)) return;
    writeSave(this.save);
    this.applyUpgradesToRun();
    this.audio.buy();
    this.haptics.selection();
    const p = this.tmp.copy(this.player.position).setY(2.6);
    this.particles.burst(p, GOLD, { count: 24, speed: 6, up: 3, size: 0.2 });
    this.player.bounce(0.8);
    this.showMenu();
  }

  private onPress(): void {
    if (this.state === 'menu') this.startRun();
  }

  private startRun(): void {
    this.cameraRig.setShowcase(false);
    this.player.showLauncher(true);
    if (this.previewJersey) {
      this.previewJersey = null; // runs always wear what you own
      this.wearJersey();
    }
    this.state = 'run';
    this.pool.clear(); // drop menu preview shots
    if (this.bonusReady) {
      this.bonusReady = false;
      this.setBalls(this.run.balls + AD_BONUS_BALLS);
      this.popups.spawn(this.tmp.copy(this.player.position).setY(3), `+${AD_BONUS_BALLS} BALLS!`, 'good', 1.2);
    }
    this.hud.hideOverlay();
    this.hud.setCoins(0);
    this.hud.setGems(0);
    this.audio.setCrowd(1);
    this.audio.setMusic(this.worldIndex, 'run');
    this.updateEngine();
    this.haptics.impact('light');
  }

  private enterZone(): void {
    this.state = 'smash';
    this.hud.setAdTier(false);
    this.hud.showBanner('SMASH ZONE!', 'Break a path — every hit knocks balls off!', 1.6);
    this.cameraRig.setZoom(0.45);
    this.audio.whistle();
    this.audio.roar(0.5);
    this.haptics.impact('medium');
  }

  /**
   * The hero reached the plant point: a short boss intro (camera swings to the boss, name card, sting + roar, the boss
   * rears and slams), then the fight starts — the boss marches in and reaches the hero after BOSS_APPROACH seconds.
   */
  private startBossFight(): void {
    const boss = this.boss!;
    this.bossFight = true;
    this.introT = 0;
    this.pool.clear(); // shots in flight would hang mid-air while the intro holds
    this.hud.showBoss(this.sport.boss.name);
    this.hud.showBossCard(this.worldIndex + 1, this.sport.boss.name, INTRO_TIME - 0.25);
    const at = boss.aimPoint;
    this.cameraRig.setFocus(this.tmp.set(at.x - 4, at.y + 1.8, boss.frontZ + 13), at);
    this.audio.bossSting();
    this.audio.setMusic(this.worldIndex, 'boss');
    this.haptics.impact('heavy');
    boss.windup(0.6);
  }

  /** Intro over: hand the camera back and start the march. */
  private beginBossMarch(): void {
    const boss = this.boss!;
    this.introT = null;
    this.cameraRig.setFocus(null);
    this.cameraRig.setZoom(0.85);
    this.bossSpeed = Math.max(0.1, (this.player.position.z - BOSS_CONTACT - boss.frontZ) / BOSS_APPROACH);
    this.slamIn = BOSS_SLAM_EVERY;
    this.winding = false;
    this.audio.whistle();
  }

  /**
   * Balls are life: a hit knocks off `share` of the stack (at least one). On the runway it can't take the last ball;
   * in the zone / at the boss, losing the last ball is a knockout.
   */
  private takeHit(share: number, canKnockOut: boolean, label: string): void {
    const before = this.run.balls;
    const left = ballsAfterHit(before, share, canKnockOut);
    this.run.balls = left;
    const lost = before - left;
    const p = this.tmp.copy(this.player.position).setY(1.5);
    const ball = this.tierConfig.projectile.parts[0].color;
    this.particles.burst(p, ball, { count: Math.min(36, 8 + lost * 4), speed: 9, up: 6, size: 0.3, life: 0.9 });
    this.particles.burst(p, '#ff5a5a', { count: 16, speed: 8, ring: true, up: 1, size: 0.2, gravity: 4 });
    this.popups.spawn(p.clone().setY(3), `${label} −${lost} BALL${lost === 1 ? '' : 'S'}`, 'bad', 1.1);
    this.player.visual.stumble();
    this.player.bounce(1.2);
    this.hud.flash('bad');
    this.time.freeze(0.07);
    this.cameraRig.addShake(0.6);
    this.audio.oof();
    this.haptics.impact('heavy');
    this.haptics.notify('error');
    if (left === 0) this.knockOut();
  }

  /** Out of balls: the run ends here after a short stumble. */
  private knockOut(): void {
    if (this.koT !== null) return;
    this.koT = 0;
    this.popups.spawn(this.tmp.copy(this.player.position).setY(3.8), 'KNOCKED OUT!', 'bad', 1.4);
    this.audio.buzzer();
    this.audio.setEngine(0);
    this.cameraRig.addShake(0.9);
  }

  /** Ran into live block(s): smash through, no coins, and lose balls (once per HIT_GRACE). */
  private smashInto(lethal: boolean): void {
    const p = this.player.position;
    for (const b of this.blocks.smashInto(p.x, p.z)) {
      const at = this.tmp.set(b.x, b.height * 0.5, b.z);
      for (const c of this.kindColors[b.kind]) this.particles.burst(at, c, { count: 10, speed: 10, up: 6, size: 0.32, life: 0.8 });
      this.audio.shatter();
    }
    if (this.hitGrace > 0) return;
    this.hitGrace = HIT_GRACE;
    this.takeHit(HIT_LOSS, lethal, 'OUCH!');
  }

  /** Rewarded `bonus_balls`: the next run starts with +AD_BONUS_BALLS. From the results screen it retries at once. */
  private async claimBonusBalls(thenRetry: boolean): Promise<void> {
    if (this.paused || this.bonusReady || (this.state !== 'menu' && this.state !== 'results')) return;
    this.paused = true;
    const res = await this.ads.showRewardedVideo('bonus_balls');
    this.paused = false;
    if (!res.rewarded) return;
    this.bonusReady = true;
    this.audio.buy();
    this.haptics.notify('success');
    if (thenRetry && this.state === 'results') {
      this.reset();
      this.startRun();
    } else if (this.state === 'menu') {
      this.showMenu();
    }
  }

  private onBossKilled(): void {
    const boss = this.boss!;
    const at = boss.aimPoint;
    for (const c of boss.colors) this.particles.burst(at, c, { count: 50, speed: 16, up: 8, size: 0.45, life: 1.4 });
    this.particles.burst(at, GOLD, { count: 60, speed: 18, ring: true, up: 2, size: 0.3, gravity: 4 });
    this.popups.spawn(at.clone().setY(at.y + 2), 'KNOCKOUT!', 'tier', 1.6);
    this.hud.flash('tier');
    this.time.freeze(0.15);
    this.time.slowMo(0.3, 1.2);
    this.cameraRig.addShake(1);
    this.audio.knockout();
    this.audio.setEngine(0);
    this.haptics.impact('heavy');
    this.haptics.notify('success');
    this.state = 'portal';
    this.portalT = 0;
  }

  private endRun(cleared: boolean): void {
    const save = this.save;
    const w = this.worldIndex;
    const wp = worldEntry(save, this.sport.id);
    const prevBest = wp.bestDepth;
    const depth = cleared ? 1 : depthFraction(this.distance);
    const before = [...unlockedIds(save, 'skins'), ...unlockedIds(save, 'trails')];

    const earned = this.run.coins + (cleared ? bossCoins(w) : 0);
    const total = totalCoins(earned, incomeMultiplier(wp.upgrades.income));
    const gems = this.run.gems + (cleared ? bossGems(w) : 0);
    save.gems += gems;
    wp.coins += total;
    wp.bestDepth = Math.max(prevBest, depth);
    wp.cleared = wp.cleared || cleared;
    wp.runs++;
    const st = save.stats;
    st.runs++;
    st.blocksBroken += this.blocks.broken;
    st.maxTier = Math.max(st.maxTier, this.run.maxTier + 1);
    st.bestBalls = Math.max(st.bestBalls, this.run.maxBalls);
    if (cleared) {
      st.knockouts++;
      st.worldsCleared = Object.values(save.worlds).filter((p) => p.cleared).length;
    }
    // daily challenge
    this.daily = this.refreshDaily();
    const prevDaily = save.daily.progress;
    if (!save.daily.claimed) {
      save.daily.progress = progressAfterRun(this.daily, prevDaily, {
        sportId: this.sport.id, cleared, depth, blocks: this.blocks.broken,
        maxTier: this.run.maxTier + 1, balls: this.run.maxBalls, gems,
      });
    }
    const dailyLine = save.daily.claimed ? ''
      : save.daily.progress >= this.daily.target ? 'DAILY CHALLENGE COMPLETE! Claim it on the menu'
        : save.daily.progress > prevDaily ? `Daily: ${fmt(save.daily.progress)}/${fmt(this.daily.target)}` : '';
    const names = new Map<string, string>([
      ...BALL_SKINS.map((k): [string, string] => [k.id, `${k.name} ball skin`]),
      ...TRAIL_SKINS.map((t): [string, string] => [t.id, `${t.name} trail`]),
    ]);
    const after = [...unlockedIds(save, 'skins'), ...unlockedIds(save, 'trails')];
    const unlocks = after.filter((id) => !before.includes(id)).map((id) => names.get(id) ?? id);
    writeSave(save);

    this.lastRunTotal = total;
    this.doubled = false;
    this.state = 'results';
    this.player.visual.celebrate(cleared || depth > prevBest);
    this.hud.hideBoss();
    this.hud.setAdTier(false);
    this.audio.setEngine(0);
    this.audio.setCrowd(0.4);
    this.audio.setMusic(w, 'menu');
    this.hud.setCoins(wp.coins);
    this.hud.setGems(save.gems);
    const next = this.sports[w + 1] ?? null;
    this.hud.showResults({
      cleared, depthPct: Math.floor(depth * 100), prevBestPct: Math.floor(prevBest * 100),
      blocks: this.blocks.broken, coins: total, gems, tier: this.run.maxTier, balls: this.run.maxBalls,
      world: w + 1, sportName: this.sport.name, nextWorldName: cleared && next ? next.name : null,
      daily: dailyLine, unlocks, doubleOffer: total > 0 && this.ads.isRewardedReady('double_coins'),
      bonusBalls: this.ads.isRewardedReady('bonus_balls') ? AD_BONUS_BALLS : 0,
      wallet: wp.coins,
    }, {
      sfx: {
        tick: () => this.audio.tick(),
        coin: () => this.audio.coin(),
        stamp: () => { this.audio.slam(); this.audio.roar(0.7); this.haptics.impact('medium'); },
      },
      onDouble: () => void this.claimDouble(),
      onBonusRetry: () => void this.claimBonusBalls(true),
      onRetry: () => { if (!this.paused) { this.reset(); this.startRun(); } },
      onUpgrade: () => { if (!this.paused) { this.menuTab = 'upgrades'; this.reset(); } },
      onNext: () => {
        if (this.paused || !next) return;
        this.save.world = next.id;
        writeSave(this.save);
        this.menuTab = 'upgrades';
        this.loadSport(next);
        this.reset();
        this.hud.fadeFromWhite(); // arrive in the new world through the portal's white
      },
    });
  }

  // ── evolution ─────────────────────────────────────────────

  /** Swap equipment + projectile for a tier (the free-tier ad also calls this via addXp). */
  setTier(index: number, animate: boolean): void {
    this.run.tier = Math.max(0, Math.min(MAX_TIER, index));
    const tier = this.tierConfig;
    const ball = applySkin(tier.projectile, equippedSkin(this.save));
    this.player.setTier(tier, animate, ball);
    this.pool.dispose();
    // energy tiers (4–5) get a halo in their trail color
    this.pool = new ProjectilePool(this.scene, ball, 400, this.run.tier >= 3 ? tier.trailColor ?? ball.parts[0].color : null);
    this.fire.setTier(tier, this.pool);
    const trail = equippedTrail(this.save);
    if (trail?.colors) this.trails.setRamp(trail.colors, trail.width ?? 0.3);
    else this.trails.setStyle(tier.trail, tier.trailColor);
    this.updateTierCard();
  }

  private updateTierCard(): void {
    this.hud.setTier(this.run.tier, this.tierConfig, this.fireRate, this.run.power);
  }

  private addXp(amount: number): void {
    const before = tierForXp(this.run.xp);
    this.run.xp += amount;
    const after = tierForXp(this.run.xp);
    if (after > before) this.tierUp(after);
    const g = tierProgress(this.run.xp);
    this.hud.setGauge(g.tier, g.frac);
  }

  private addTech(at: THREE.Vector3): void {
    const gain = xpToNextTier(this.run.xp);
    if (gain > 0) {
      this.addXp(gain);
    } else {
      this.setBalls(applyCount(this.run.balls, 'add', 3));
      this.popups.spawn(at, 'MAX! +3 BALLS', 'tech');
    }
  }

  private setBalls(n: number): void {
    this.run.balls = n;
    this.run.maxBalls = Math.max(this.run.maxBalls, n);
  }

  private tierUp(index: number): void {
    this.setTier(index, true);
    this.run.maxTier = Math.max(this.run.maxTier, index);
    this.audio.tierUp();
    this.haptics.impact('heavy');
    this.haptics.notify('success');
    this.updateEngine();
    const p = this.tmp.copy(this.player.position).setY(this.player.position.y + 1.3);
    this.particles.burst(p, GOLD, { count: 40, speed: 11, ring: true, up: 1, size: 0.25, gravity: 4 });
    this.particles.burst(p, '#ffffff', { count: 30, speed: 7, up: 4, size: 0.2 });
    this.popups.spawn(p.clone().setY(p.y + 1.3), 'TIER UP!', 'tier', 1.3);
    this.hud.showBanner(this.tierConfig.equipmentName, this.tierConfig.projectileName);
    this.hud.flash('tier');
    this.hud.pulseGauge();
    this.time.freeze(0.12);
    this.cameraRig.addShake(0.6);
  }

  // ── gates ─────────────────────────────────────────────────

  private onGatePass(g: Gate): void {
    const at = g.center;
    const good = isGood(g.op, g.value);
    const { main } = gateLabel(g.op, g.value);
    switch (g.op) {
      case 'add':
      case 'mul':
      case 'div':
        this.setBalls(applyCount(this.run.balls, g.op, g.value));
        this.popups.spawn(at, `${main} BALLS`, good ? 'good' : 'bad');
        break;
      case 'rate':
        this.run.rateBonus += g.value;
        this.updateTierCard();
        this.popups.spawn(at, `${main} FIRE RATE`, good ? 'rate' : 'bad');
        break;
      case 'power':
        this.run.power = Math.max(0.1, this.run.power * (1 + g.value / 100));
        this.updateTierCard();
        this.popups.spawn(at, `${main}% POWER`, good ? 'crit' : 'bad');
        break;
      case 'xp':
        this.popups.spawn(at, `+${g.value} XP`, 'xp');
        this.addXp(g.value);
        break;
      case 'tech':
        this.popups.spawn(at, '+1 TECH', 'tech');
        this.addTech(at);
        break;
    }
    this.particles.burst(at, g.color, { count: 36, speed: 9, size: 0.25 });
    this.audio.gate(good);
    this.haptics.impact(good ? 'light' : 'medium');
    if (!good) this.haptics.notify('warning');
    this.player.bounce(good ? 0.6 : 1);
    this.time.freeze(good ? 0.035 : 0.06);
    this.cameraRig.addShake(good ? 0.18 : 0.4);
    if (!good) this.hud.flash('bad');
  }

  /** Returns true if the gate absorbs the projectile. */
  private onGateShot(g: Gate, p: Projectile): boolean {
    if (splitsProjectiles(g.op)) {
      this.split(p, g.value);
      if (this.sparkBudget-- > 0) this.particles.burst(p.pos, g.color, { count: 3, speed: 3, size: 0.12, life: 0.3, up: 1 });
      return false;
    }
    const crit = Math.random() < CRIT_CHANCE;
    g.registerHit(crit);
    this.audio.tick();
    if (g.op === 'tech' && g.hp <= 0) {
      const at = g.center;
      g.dismiss();
      this.particles.burst(at, g.color, { count: 40, speed: 10, size: 0.28 });
      this.popups.spawn(at, 'TECH SHOT!', 'tech');
      this.cameraRig.addShake(0.25);
      this.addTech(at);
    }
    this.critPopup(crit, p.pos);
    if (this.sparkBudget-- > 0) {
      this.particles.burst(p.pos, crit ? '#ff8a1f' : g.color, { count: crit ? 6 : 3, speed: 4, size: 0.14, life: 0.3, up: 1 });
    }
    return absorbsProjectiles(g.op);
  }

  /** Crits show the damage dealt, big and punchy (throttled so a fan of crits stays readable). */
  private critPopup(crit: boolean, at: THREE.Vector3, damage = 0): void {
    if (crit && this.clock - this.lastCrit > 0.3) {
      this.lastCrit = this.clock;
      this.popups.spawn(at, damage > 0 ? `CRIT! ${fmt(Math.round(damage * 2))}` : 'CRIT!', 'crit', 0.75);
      this.audio.crit();
    }
  }

  /** Multiplier gate: one projectile becomes `n`, stacked upward so they stay in the same lane. */
  private split(p: Projectile, n: number): void {
    for (let k = 1; k < n; k++) {
      const q = this.pool.acquire();
      if (!q) break;
      const up = k * SPLIT_STACK * (0.7 + Math.random() * 0.6);
      const side = (k % 2 ? 1 : -1) * SPLIT_DRIFT * (0.5 + Math.random());
      q.pos.copy(p.pos);
      q.pos.y += up;
      q.pos.x += (Math.random() - 0.5) * 0.3;
      q.prevZ = q.pos.z; // already past this gate
      q.vel.copy(p.vel);
      q.vel.x += side;
      q.rot.copy(p.rot);
      q.life = p.life;
      q.age = p.age;
      q.damage = p.damage;
      q.arc = p.arc;
      q.arcLen = p.arcLen;
      q.z0 = p.z0;
      q.y0 = p.y0;
      q.y1 = p.y1;
      q.yOff = p.yOff + up;
      q.resetTrail();
    }
  }

  // ── blocks ────────────────────────────────────────────────

  private onBlockHit(b: Block, p: Projectile, killed: boolean, crit: boolean): void {
    if (killed) this.onBlockBroken(b);
    else this.audio.tick();
    this.critPopup(crit, p.pos, p.damage);
    if (!killed && this.sparkBudget-- > 0) {
      this.particles.burst(p.pos, this.kindColors[b.kind][0], { count: 3, speed: 4, size: 0.15, life: 0.3, up: 1 });
    }
    const aoe = this.tierConfig.aoeRadius ?? 0;
    if (aoe > 0 && this.clock - this.lastShock > 0.12) {
      this.lastShock = this.clock;
      this.particles.burst(p.pos, '#ff8a1f', { count: 16, speed: aoe * 3, ring: true, up: 0.5, size: 0.2, life: 0.35, gravity: 0 });
    }
  }

  private onBlockBroken(b: Block): void {
    const coins = blockCoins(this.worldIndex, b.row);
    this.run.coins += coins;
    this.hud.setCoins(this.run.coins);
    const at = this.tmp.set(b.x, b.height * 0.5, b.z);
    for (const c of this.kindColors[b.kind]) this.particles.burst(at, c, { count: 8, speed: 9, up: 5, size: 0.3, life: 0.8 });
    // chunky debris tumbling out + a dust ring on the ground
    this.particles.burst(at, this.kindColors[b.kind][0], { count: 5, speed: 7, up: 7, size: 0.62, life: 1.1, gravity: 20 });
    this.particles.burst(this.tmp2.set(b.x, 0.2, b.z), '#f4efe6', { count: 12, speed: 4, ring: true, up: 0.4, size: 0.3, life: 0.5, gravity: 0 });
    if (b.row >= 0 && this.blocks.rowCleared(b)) {
      // last block of a zone row: a beat of freeze + a pop
      this.time.freeze(0.05);
      this.cameraRig.addShake(0.22);
      this.popups.spawn(this.tmp2.set(0, 2.6, b.z), 'ROW CLEAR!', 'good', 0.8);
      this.haptics.impact('medium');
    }
    const s = this.toScreen(at);
    if (this.clock - this.lastCoinPopup > 0.12) {
      this.lastCoinPopup = this.clock;
      this.popups.spawn(at.clone().setY(b.height + 0.5), `+${fmt(coins)}`, 'coin', 0.8);
      this.hud.flyCoins(s.x, s.y, 2);
    }
    if (b.gem) {
      const g = blockGems(this.worldIndex);
      this.run.gems += g;
      this.hud.setGems(this.run.gems);
      this.particles.burst(at.clone().setY(b.height + 0.6), GEM_BLUE, { count: 18, speed: 7, up: 5, size: 0.22 });
      this.hud.flyCoins(s.x, s.y - 30, g + 1, true);
      this.audio.buy();
    }
    this.audio.shatter();
    this.audio.coin();
    this.haptics.impact('light');
    this.cameraRig.addShake(0.08);
  }

  // ── boss ──────────────────────────────────────────────────

  private updateBossHits(realDt: number): void {
    const boss = this.boss!;
    if (boss.alive) {
      const front = boss.frontZ;
      for (let i = this.pool.active.length - 1; i >= 0; i--) {
        const p = this.pool.active[i];
        if (!(p.prevZ > front && p.pos.z <= front) || Math.abs(p.pos.x) > boss.halfWidth + 0.5) continue;
        const crit = Math.random() < CRIT_CHANCE;
        const dmg = p.damage * (crit ? 2 : 1);
        this.bossDmgAccum += dmg;
        if (this.sparkBudget-- > 0) {
          this.particles.burst(p.pos, crit ? '#ff8a1f' : '#ffffff', { count: crit ? 6 : 3, speed: 5, size: 0.18, life: 0.3, up: 2 });
        }
        this.critPopup(crit, p.pos, p.damage);
        this.pool.releaseAt(i);
        this.audio.bossHit();
        if (boss.hit(dmg)) {
          this.onBossKilled();
          break;
        }
      }
    }
    this.bossPopupT += realDt;
    if (this.bossPopupT > 0.15 && this.bossDmgAccum > 0) {
      this.bossPopupT = 0;
      const at = boss.aimPoint;
      at.x += (Math.random() - 0.5) * boss.halfWidth * 1.4;
      at.y += (Math.random() - 0.5) * 1.5;
      this.popups.spawn(at, `−${fmt(this.bossDmgAccum)}`, 'dmg', 0.7);
      this.bossDmgAccum = 0;
    }
    if (this.bossFight) this.hud.setBossHp(boss.hp / boss.maxHp);
  }

  /** Arcing throws land on the next live block in the lane, or on the boss. */
  private aimAt(x: number, z: number): { dist: number; height: number } | null {
    const b = this.blocks.nextInLane(x, z, 60);
    if (b) return { dist: z - (b.z + BLOCK_HALF_DEPTH), height: b.height * 0.7 };
    const boss = this.boss;
    if (boss?.alive && z - boss.frontZ < 60) return { dist: z - boss.frontZ, height: boss.baseY + boss.height * 0.55 };
    return null;
  }

  /** The marching boss slams every BOSS_SLAM_EVERY s (telegraphed) and swats on contact, then staggers back. */
  private updateBossAttacks(dt: number): void {
    const boss = this.boss!;
    if (!boss.alive) return;
    boss.march(this.bossSpeed * dt);
    this.slamIn -= dt;
    if (!this.winding && this.slamIn <= SLAM_WINDUP) {
      this.winding = true;
      boss.windup(SLAM_WINDUP);
    }
    if (this.slamIn <= 0) {
      this.slamIn += BOSS_SLAM_EVERY;
      this.winding = false;
      boss.slam();
      const at = this.tmp.set(0, 0.3, boss.frontZ);
      this.particles.burst(at, '#ffffff', { count: 40, speed: 14, ring: true, up: 1, size: 0.35, gravity: 2, life: 0.6 });
      this.audio.slam();
      this.takeHit(SLAM_LOSS, true, 'SLAM!');
      if (this.koT !== null) return;
    }
    if (boss.frontZ >= this.player.position.z - BOSS_CONTACT) {
      this.takeHit(HIT_LOSS, true, 'SWAT!');
      if (this.koT === null) boss.pushBack(BOSS_PUSHBACK);
    }
  }

  // ── movement ──────────────────────────────────────────────

  /**
   * The hero never stops for blocks: running into one smashes through it at the cost of balls (`smashInto`). On the
   * runway a hit can't take the last ball; in the zone (`lethal`) it can. The hero can't slide sideways into a block
   * that is already beside them.
   */
  private advance(dt: number, speed: number, lethal: boolean): void {
    const p = this.player.position;
    const prevX = p.x;
    const prevZ = p.z;
    this.hitGrace = Math.max(0, this.hitGrace - dt);
    this.player.update(dt, this.input.target, speed);
    const side = this.blocks.stopZ(p.x, p.z);
    if (side !== null && p.z < side && side > prevZ + 0.01) p.x = prevX; // block beside us: stay in our lane
    const stop = this.blocks.stopZ(p.x, p.z);
    if (stop !== null && p.z < stop) this.smashInto(lethal);
  }

  // ── frame ─────────────────────────────────────────────────

  private toScreen(world: THREE.Vector3): { x: number; y: number } {
    const v = this.tmp.copy(world).project(this.renderer.camera);
    return { x: (v.x * 0.5 + 0.5) * this.renderer.width, y: (-v.y * 0.5 + 0.5) * this.renderer.height };
  }

  private update(realDt: number): void {
    if (this.paused) {
      this.hud.update(realDt);
      this.cameraRig.update(realDt, this.player.position);
      return;
    }
    const dt = this.time.step(realDt);
    this.clock += realDt;
    this.sparkBudget = 10;
    const prevZ = this.player.position.z;

    switch (this.state) {
      case 'menu':
        this.player.update(dt, this.input.target, 0);
        this.cameraRig.setShowcase(this.menuTab === 'store');
        this.player.showLauncher(this.menuTab !== 'store');
        if (this.menuTab !== 'store') this.fire.update(dt, 0, MENU_FIRE_RATE, 1, 1);
        this.pool.update(dt);
        break;
      case 'run': {
        this.advance(dt, RUNWAY_SPEED, false);
        this.fire.update(dt, RUNWAY_SPEED, this.fireRate, this.run.balls, this.run.power);
        this.pool.update(dt);
        const { x, z } = this.player.position;
        this.gates.update(dt, this.pool, x, z, prevZ);
        this.blocks.update(dt, this.pool, this.tierConfig.aoeRadius ?? 0);
        this.hud.setAdTier(
          !this.adTierUsed && this.run.tier < MAX_TIER && this.distance > 30 && this.distance < ZONE_START - 20
            && this.ads.isRewardedReady('free_tier_upgrade'),
        );
        if (this.distance >= ZONE_START) this.enterZone();
        break;
      }
      case 'smash': {
        if (this.koT !== null) {
          this.koT += dt;
          this.player.update(dt, this.player.position.x, 0);
          this.pool.update(dt);
          if (this.koT >= KO_PAUSE) this.endRun(false);
          break;
        }
        const boss = this.boss!;
        if (!this.bossFight && boss.alive && this.distance >= PLANT_AT) this.startBossFight();
        if (this.introT !== null) {
          // boss intro: everything holds still except the boss's roar and the camera
          this.introT += realDt;
          this.player.update(realDt, this.player.position.x, 0);
          if (this.introT > 0.6 && this.introT - realDt <= 0.6) {
            boss.slam();
            this.audio.slam();
            this.cameraRig.addShake(0.5);
            this.particles.burst(this.tmp.set(0, 0.3, boss.frontZ), '#ffffff', { count: 40, speed: 14, ring: true, up: 1, size: 0.35, gravity: 2, life: 0.6 });
          }
          if (this.introT >= INTRO_TIME) this.beginBossMarch();
          break;
        }
        if (this.bossFight) this.player.update(dt, this.input.target, 0); // planted: aim, don't run
        else this.advance(dt, ZONE_SPEED, true);
        if (this.koT !== null) break;
        this.fire.update(dt, this.bossFight ? 0 : ZONE_SPEED, this.fireRate, this.run.balls, this.run.power);
        this.pool.update(dt);
        this.blocks.update(dt, this.pool, this.tierConfig.aoeRadius ?? 0);
        this.updateBossHits(realDt);
        if (this.state !== 'smash') break; // knocked the boss out this step
        if (this.bossFight) this.updateBossAttacks(dt);
        break;
      }
      case 'portal': {
        this.portalT += dt;
        this.player.update(dt, 0, this.portalT > 0.8 ? PORTAL_SPEED : 0);
        this.pool.update(dt);
        if (!this.portalWipe && this.distance >= PORTAL_AT - 4) {
          // camera pushes into the swirl while the wipe spins up; results appear under the white flash
          this.portalWipe = true;
          const c = this.tmp.set(0, 3.4, -PORTAL_AT);
          this.cameraRig.setFocus(new THREE.Vector3(0, 3.6, -PORTAL_AT + 5), c);
          this.audio.portal();
          this.haptics.notify('success');
          this.particles.burst(c, this.sport.arena.accent, { count: 60, speed: 12, ring: true, size: 0.3 });
          const a = this.sport.arena;
          this.hud.portalWipe([a.accent, a.accent2, '#ffffff'], () => {
            this.cameraRig.setFocus(null);
            this.endRun(true);
          });
        }
        break;
      }
      case 'results':
        this.player.update(dt, this.input.target, 0);
        this.pool.update(dt);
        break;
    }

    this.boss?.update(dt);
    this.portal?.update(dt);
    this.zoneLine?.update(this.player.position.z, realDt);
    this.particles.update(dt);
    this.track.update(this.player.position.z);
    this.scenery?.update(this.player.position.z);
    this.arena.update(this.player.position.z);
    const d = this.distance;
    const best = worldProgress(this.save, this.sport.id).bestDepth;
    const bestFrac = (ZONE_START + best * ZONE_LEN) / PORTAL_AT;
    const label = d < ZONE_START ? `${Math.max(0, Math.floor(d))} m` : `${Math.floor(depthFraction(d) * 100)}% COMPLETE`;
    this.hud.setProgress(label, d / PORTAL_AT, best > 0 ? bestFrac : 0);
    this.hud.update(realDt);
    this.cameraRig.update(realDt, this.player.position);
  }

  private render(frameDt: number): void {
    this.sampleFps(frameDt);
    this.pool.sync();
    this.trails.update(this.pool.active);
    this.blocks.sync(this.player.position.z, frameDt);
    const { width, height, camera } = this.renderer;
    this.popups.update(frameDt, camera, width, height);
    const s = this.toScreen(this.tmp.copy(this.player.position).setY(this.player.position.y + 2.5));
    const active = this.state === 'run' || this.state === 'smash';
    this.hud.setBalls(this.sport.icon, this.run.balls, s.x, s.y, active);
    // low-balls warning: one more hit in the zone could be a knockout
    this.hud.setDanger(this.state === 'smash' && this.koT === null && this.run.balls <= 2);
    this.renderer.render(this.scene);
  }
}
