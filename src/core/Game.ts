import * as THREE from 'three';
import type { SportConfig, TierConfig } from '../config/types';
import { levelFor, type LevelDef } from '../config/levels';
import { Renderer } from '../render/Renderer';
import { CameraRig } from '../render/CameraRig';
import { DragInput } from '../input/DragInput';
import { Track, TRACK_HALF_WIDTH } from '../world/Track';
import { Arena } from '../world/Arena';
import { FinishLine } from '../world/FinishLine';
import { BAND_COLORS, BonusRamp } from '../world/BonusRamp';
import { Player } from '../entities/Player';
import { Squad, MAX_FOLLOWERS } from '../entities/Squad';
import { ProjectilePool, type Projectile } from '../entities/Projectile';
import type { Gate } from '../entities/Gate';
import type { Obstacle } from '../entities/Obstacle';
import { Boss } from '../entities/Boss';
import { FireSystem } from '../systems/FireSystem';
import { GateSystem } from '../systems/GateSystem';
import { ObstacleSystem } from '../systems/ObstacleSystem';
import {
  absorbsProjectiles, applyCount, effectiveFireRate, gateLabel, isGood, splitsProjectiles,
} from '../systems/gateMath';
import { MAX_TIER, TIER_XP, tierForXp, tierProgress, xpToNextTier } from '../systems/evolution';
import { bossCoins, obstacleCoins, runnerCollisionLoss, totalCoins } from '../systems/economy';
import { bossDistance, heightAt, multiplierAt, rampEnd, RAMP_HEIGHT } from '../systems/ramp';
import { UPGRADES, fireRateBonus, incomeMultiplier, startingSquad, upgradeCost, type UpgradeId } from '../meta/Upgrades';
import { loadSave, tryBuy, writeSave, type SaveState } from '../meta/SaveData';
import { Particles } from '../fx/Particles';
import { Trails } from '../fx/Trails';
import { PopupText } from '../fx/PopupText';
import { Hud } from '../ui/Hud';
import { fmt } from '../ui/format';
import { Loop } from './Loop';
import { Time } from './Time';

export type GameState = 'menu' | 'run' | 'boss' | 'results';

const RUN_SPEED = 11;
const BOSS_RUN_SPEED = 6;
const CRIT_CHANCE = 0.1;
const SPLIT_SPREAD = 1.6;
const GOLD = '#ffd23f';
/** Seconds the squad keeps firing at the ×10 band before the fight ends. */
const LAST_STAND = 2;

/** Mutable state of the current run. */
interface RunState {
  count: number;
  rateBonus: number;
  xp: number;
  tier: number;
  coins: number;
}

/** Owns the scene and wires entities + systems together for one sport. */
export class Game {
  state: GameState = 'menu';
  readonly scene = new THREE.Scene();
  readonly time = new Time();
  readonly run: RunState = { count: 1, rateBonus: 0, xp: 0, tier: 0, coins: 0 };
  readonly save: SaveState = loadSave();
  private readonly renderer: Renderer;
  private readonly cameraRig: CameraRig;
  private readonly input: DragInput;
  private readonly track: Track;
  private readonly arena: Arena;
  private readonly player: Player;
  private readonly squad: Squad;
  private pool: ProjectilePool;
  private readonly fire: FireSystem;
  private readonly gates: GateSystem;
  private readonly obstacles: ObstacleSystem;
  private readonly particles: Particles;
  private readonly trails: Trails;
  private readonly popups: PopupText;
  private readonly hud: Hud;
  private readonly loop: Loop;
  private level: LevelDef = levelFor(0);
  private finishLine: FinishLine | null = null;
  private ramp: BonusRamp | null = null;
  private boss: Boss | null = null;
  private resultsT = 0;
  private endT = 0;
  private stumble = 0;
  private sparkBudget = 0;
  private lastCrit = 0;
  private lastShock = 0;
  private clock = 0;
  private mult = 1;
  private killMult = 1;
  private bossDmgAccum = 0;
  private bossPopupT = 0;
  private readonly tmp = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, frame: HTMLElement, hudRoot: HTMLElement, private readonly sport: SportConfig) {
    this.renderer = new Renderer(canvas, frame);
    this.cameraRig = new CameraRig(this.renderer.camera);
    this.input = new DragInput(frame, TRACK_HALF_WIDTH);
    this.hud = new Hud(hudRoot);
    this.input.onPress = () => this.onPress();

    this.arena = new Arena(this.scene, sport.arena);
    this.track = new Track(sport.arena);
    this.scene.add(this.track.group);

    this.player = new Player(sport.arena);
    this.scene.add(this.player.root);
    this.squad = new Squad(this.scene);

    this.particles = new Particles(this.scene);
    this.trails = new Trails(this.scene);
    this.popups = new PopupText(this.hud.popupLayer);

    const tier = sport.tiers[0];
    this.pool = new ProjectilePool(this.scene, tier.projectile);
    this.fire = new FireSystem(this.player, this.squad, this.pool, tier);
    this.gates = new GateSystem(this.scene, {
      onPass: (g) => this.onGatePass(g),
      onShot: (g, p) => this.onGateShot(g, p),
    });
    this.obstacles = new ObstacleSystem(this.scene, {
      onHit: (o, p, killed) => this.onObstacleHit(o, p, killed),
      onSplash: (o, killed) => killed && this.onObstacleDestroyed(o),
      onRunnerHit: (o) => this.onRunnerHit(o),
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

  /** Back to the menu with a fresh level built from the save. */
  private reset(): void {
    this.level = levelFor(this.save.level);
    this.buildLevelWorld();
    this.player.reset();
    this.input.reset();
    this.track.reset();
    this.gates.load(this.level);
    this.obstacles.load(this.level, this.sport);
    this.pool.clear();
    this.particles.clear();
    this.trails.clear();
    this.popups.clear();
    this.fire.aim = null;
    this.stumble = 0;
    this.mult = 1;
    this.endT = 0;
    this.hud.hideBoss();
    this.applyUpgradesToRun();
    this.hud.setDistance(0, 0);
    this.state = 'menu';
    this.showMenu();
  }

  /** Starting squad / tier / fire rate come from permanent upgrades. */
  private applyUpgradesToRun(): void {
    const u = this.save.upgrades;
    const xp = TIER_XP[Math.min(MAX_TIER, u.startTier)];
    Object.assign(this.run, { count: startingSquad(u.squad), rateBonus: fireRateBonus(u.fireRate), xp, coins: 0 });
    this.setTier(tierForXp(xp), false);
    this.syncSquad();
    const g = tierProgress(xp);
    this.hud.setGauge(g.tier, g.frac);
  }

  private buildLevelWorld(): void {
    if (this.finishLine) this.scene.remove(this.finishLine.root);
    this.ramp?.dispose(this.scene);
    this.boss?.dispose(this.scene);
    this.finishLine = new FinishLine(-this.level.length, this.sport.arena.accent);
    this.ramp = new BonusRamp(this.level.length);
    this.boss = new Boss(this.sport.boss, -bossDistance(this.level.length), RAMP_HEIGHT, this.level.bossHp);
    this.scene.add(this.finishLine.root, this.ramp.root, this.boss.root);
  }

  private showMenu(): void {
    this.hud.showMenu(
      {
        sportName: this.sport.name,
        level: this.save.level,
        coins: this.save.coins,
        upgrades: UPGRADES.map((u) => {
          const level = this.save.upgrades[u.id];
          const cost = upgradeCost(u.id, level);
          return {
            id: u.id, name: u.name, level, max: u.max, effect: u.effect(level),
            cost, affordable: cost !== null && this.save.coins >= cost,
          };
        }),
      },
      (id) => this.buy(id),
    );
  }

  private buy(id: UpgradeId): void {
    if (this.state !== 'menu' || !tryBuy(this.save, id)) return;
    writeSave(this.save);
    this.applyUpgradesToRun();
    const p = this.tmp.copy(this.player.position).setY(2.6);
    this.particles.burst(p, GOLD, { count: 24, speed: 6, up: 3, size: 0.2 });
    this.player.bounce(0.8);
    this.showMenu();
  }

  private onPress(): void {
    if (this.state === 'menu') {
      this.state = 'run';
      this.hud.hideOverlay();
      this.hud.setCoins(0);
    } else if (this.state === 'results' && this.resultsT > 1) {
      this.reset();
    }
  }

  private enterBoss(): void {
    this.state = 'boss';
    this.endT = 0;
    this.fire.aim = this.boss!.aimPoint;
    this.cameraRig.setZoom(1);
    this.hud.showBoss(this.sport.boss.name);
    this.hud.showBanner('BOSS FIGHT!', this.sport.boss.name, 1.4);
    const at = this.tmp.set(0, 3, -this.level.length);
    for (const c of [GOLD, '#ffffff', this.sport.arena.accent, '#2f9bff']) {
      this.particles.burst(at, c, { count: 24, speed: 12, up: 6, size: 0.3, life: 1.2 });
    }
    this.cameraRig.addShake(0.3);
  }

  private onBossKilled(): void {
    this.killMult = Math.max(2, this.mult);
    const boss = this.boss!;
    const at = boss.aimPoint;
    for (const c of boss.colors) this.particles.burst(at, c, { count: 50, speed: 16, up: 8, size: 0.45, life: 1.4 });
    this.particles.burst(at, GOLD, { count: 60, speed: 18, ring: true, up: 2, size: 0.3, gravity: 4 });
    this.popups.spawn(at.clone().setY(at.y + 2), 'KNOCKOUT!', 'tier', 1.6);
    this.hud.flash('tier');
    this.time.freeze(0.15);
    this.time.slowMo(0.3, 1.2);
    this.cameraRig.addShake(1);
    this.fire.aim = null;
  }

  private finishRun(knockout: boolean): void {
    const boss = this.boss!;
    const damageFrac = 1 - boss.hp / boss.maxHp;
    const mult = knockout ? this.killMult : 1;
    const bc = bossCoins(this.level.bossCoins, mult, knockout, damageFrac);
    const income = incomeMultiplier(this.save.upgrades.income);
    const total = totalCoins(this.run.coins, bc, income);
    const clearedLevel = this.save.level;
    this.save.coins += total;
    if (knockout) this.save.level++;
    writeSave(this.save);
    this.state = 'results';
    this.resultsT = 0;
    this.hud.hideBoss();
    this.hud.setCoins(this.save.coins);
    this.hud.showResults({
      knockout, multiplier: mult, damagePct: Math.floor(damageFrac * 100),
      obstacleCoins: this.run.coins, obstaclesDestroyed: this.obstacles.destroyedCount,
      obstaclesTotal: this.obstacles.total, bossCoins: bc, income, total,
      count: this.run.count, tier: this.run.tier, level: clearedLevel,
    });
  }

  // ── evolution ─────────────────────────────────────────────

  /** Swap equipment + projectile for a tier (Phase 5's ad hook can call this too). */
  setTier(index: number, animate: boolean): void {
    this.run.tier = Math.max(0, Math.min(MAX_TIER, index));
    const tier = this.tierConfig;
    this.player.setTier(tier, animate);
    this.pool.dispose();
    this.pool = new ProjectilePool(this.scene, tier.projectile);
    this.fire.setTier(tier, this.pool);
    this.squad.setTier(this.sport.arena, tier, this.player.muzzleLocal(this.tmp));
    this.trails.setStyle(tier.trail, tier.trailColor);
    this.hud.setTier(this.run.tier, tier, this.fireRate);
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
      this.run.count = applyCount(this.run.count, 'add', 3);
      this.syncSquad();
      this.popups.spawn(at, 'MAX! +3', 'tech');
    }
  }

  private tierUp(index: number): void {
    this.setTier(index, true);
    const p = this.tmp.copy(this.player.position).setY(this.player.position.y + 1.3);
    this.particles.burst(p, GOLD, { count: 40, speed: 11, ring: true, up: 1, size: 0.25, gravity: 4 });
    this.particles.burst(p, '#ffffff', { count: 30, speed: 7, up: 4, size: 0.2 });
    for (let i = 0; i < this.squad.followerCount; i += 2) {
      this.particles.burst(this.squad.positionOf(i).clone().setY(1.2), GOLD, { count: 4, speed: 4, up: 3, size: 0.18 });
    }
    this.popups.spawn(p.clone().setY(p.y + 1.3), 'TIER UP!', 'tier', 1.3);
    this.hud.showBanner(this.tierConfig.equipmentName, this.tierConfig.projectileName);
    this.hud.flash('tier');
    this.hud.pulseGauge();
    this.time.freeze(0.12);
    this.cameraRig.addShake(0.6);
  }

  // ── squad / gates ─────────────────────────────────────────

  private syncSquad(): void {
    const removed = this.squad.setCount(this.run.count, this.player.position);
    for (const r of removed) this.particles.burst(r.setY(r.y + 1), '#ff5a5a', { count: 8, speed: 5, size: 0.2 });
    if (this.state !== 'boss') this.cameraRig.setZoom(this.squad.followerCount / MAX_FOLLOWERS);
  }

  private onGatePass(g: Gate): void {
    const at = g.center;
    const good = isGood(g.op, g.value);
    const { main } = gateLabel(g.op, g.value);
    switch (g.op) {
      case 'add':
      case 'mul':
      case 'div':
        this.run.count = applyCount(this.run.count, g.op, g.value);
        this.syncSquad();
        this.popups.spawn(at, main, good ? 'good' : 'bad');
        break;
      case 'rate':
        this.run.rateBonus += g.value;
        this.hud.setTier(this.run.tier, this.tierConfig, this.fireRate);
        this.popups.spawn(at, `${main} FIRE RATE`, good ? 'rate' : 'bad');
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

  private critPopup(crit: boolean, at: THREE.Vector3): void {
    if (crit && this.clock - this.lastCrit > 0.3) {
      this.lastCrit = this.clock;
      this.popups.spawn(at, 'CRIT!', 'crit', 0.6);
    }
  }

  /** Multiplier gate: one projectile becomes `n`, fanned out sideways. */
  private split(p: Projectile, n: number): void {
    const mid = (n - 1) / 2;
    for (let k = 1; k < n; k++) {
      const q = this.pool.acquire();
      if (!q) break;
      q.pos.copy(p.pos);
      q.prevZ = q.pos.z; // already past this gate
      q.vel.copy(p.vel);
      q.vel.x += (k - mid) * SPLIT_SPREAD;
      q.rot.copy(p.rot);
      q.life = p.life;
      q.age = p.age;
      q.damage = p.damage;
      q.resetTrail();
    }
    p.vel.x += -mid * SPLIT_SPREAD;
  }

  // ── obstacles ─────────────────────────────────────────────

  private onObstacleHit(o: Obstacle, p: Projectile, killed: boolean): void {
    if (killed) {
      this.onObstacleDestroyed(o);
    } else if (this.sparkBudget-- > 0) {
      this.particles.burst(p.pos, o.colors[0], { count: 3, speed: 4, size: 0.15, life: 0.3, up: 1 });
    }
    const aoe = this.tierConfig.aoeRadius ?? 0;
    if (aoe > 0 && this.clock - this.lastShock > 0.12) {
      this.lastShock = this.clock;
      this.particles.burst(p.pos, '#ff8a1f', { count: 16, speed: aoe * 3, ring: true, up: 0.5, size: 0.2, life: 0.35, gravity: 0 });
    }
  }

  private onObstacleDestroyed(o: Obstacle): void {
    const coins = obstacleCoins(o.maxHp);
    this.run.coins += coins;
    this.hud.setCoins(this.run.coins);
    const at = this.tmp.set(o.x, o.height * 0.5, o.z);
    for (const c of o.colors) this.particles.burst(at, c, { count: 12, speed: 9, up: 5, size: 0.32, life: 0.8 });
    this.popups.spawn(at.clone().setY(o.height + 0.5), `+${coins}`, 'coin', 0.8);
    const s = this.toScreen(at);
    this.hud.flyCoins(s.x, s.y, Math.ceil(coins / 4));
    this.cameraRig.addShake(0.12);
    this.time.freeze(0.02);
  }

  private onRunnerHit(o: Obstacle): void {
    const lost = runnerCollisionLoss(this.run.count, o.hp, o.maxHp);
    const at = this.tmp.set(o.x, 1.2, o.z);
    this.run.count -= lost;
    this.syncSquad();
    o.destroy();
    for (const c of o.colors) this.particles.burst(at, c, { count: 10, speed: 8, up: 4, size: 0.3 });
    this.popups.spawn(at, lost > 0 ? `−${lost}` : 'OOF!', 'bad');
    this.hud.flash('bad');
    this.cameraRig.addShake(0.5);
    this.time.freeze(0.07);
    this.player.bounce(1.3);
    this.stumble = 0.5;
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
        const dmg = p.damage * this.mult * (crit ? 2 : 1);
        this.bossDmgAccum += dmg;
        if (this.sparkBudget-- > 0) {
          this.particles.burst(p.pos, crit ? '#ff8a1f' : '#ffffff', { count: crit ? 6 : 3, speed: 5, size: 0.18, life: 0.3, up: 2 });
        }
        this.critPopup(crit, p.pos);
        this.pool.releaseAt(i);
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
    this.hud.setBossHp(boss.hp / boss.maxHp);
  }

  // ── frame ─────────────────────────────────────────────────

  private toScreen(world: THREE.Vector3): { x: number; y: number } {
    const v = this.tmp.copy(world).project(this.renderer.camera);
    return { x: (v.x * 0.5 + 0.5) * this.renderer.width, y: (-v.y * 0.5 + 0.5) * this.renderer.height };
  }

  private update(realDt: number): void {
    const dt = this.time.step(realDt);
    this.clock += realDt;
    this.sparkBudget = 10;
    this.stumble = Math.max(0, this.stumble - dt);
    const stumbleK = this.stumble > 0 ? 0.5 : 1;
    const prevZ = this.player.position.z;

    switch (this.state) {
      case 'menu':
        this.player.update(dt, this.input.target, 0);
        this.squad.update(dt, this.player.position, false);
        break;
      case 'run': {
        this.player.update(dt, this.input.target, RUN_SPEED * stumbleK);
        this.squad.update(dt, this.player.position, true);
        this.fire.update(dt, RUN_SPEED, this.fireRate, this.run.count);
        this.pool.update(dt);
        const { x, z } = this.player.position;
        this.gates.update(dt, this.pool, x, z, prevZ);
        this.obstacles.update(dt, this.pool, x, z, prevZ, this.tierConfig.aoeRadius ?? 0);
        if (this.distance >= this.level.length) this.enterBoss();
        break;
      }
      case 'boss': {
        const end = rampEnd(this.level.length);
        const speed = this.distance < end ? BOSS_RUN_SPEED * stumbleK : 0;
        this.player.update(dt, this.input.target, speed);
        if (this.distance > end) this.player.position.z = -end;
        this.player.position.y = heightAt(this.distance, this.level.length);
        this.squad.update(dt, this.player.position, speed > 0);
        const m = multiplierAt(this.distance, this.level.length);
        if (m !== this.mult) {
          this.mult = m;
          this.hud.setMultiplier(m, BAND_COLORS[m] ?? GOLD);
          this.popups.spawn(this.tmp.copy(this.player.position).setY(this.player.position.y + 2.8), `×${m}`, 'tier', 0.8);
          this.cameraRig.addShake(0.15);
        }
        const boss = this.boss!;
        if (boss.alive) this.fire.update(dt, speed, this.fireRate, this.run.count);
        this.pool.update(dt);
        this.updateBossHits(realDt);
        boss.update(dt);
        if (!boss.alive || this.distance >= end) this.endT += realDt;
        if (!boss.alive && this.endT > 1.8) this.finishRun(true);
        else if (boss.alive && this.distance >= end && this.endT > LAST_STAND) this.finishRun(false);
        break;
      }
      case 'results':
        this.resultsT += realDt;
        this.player.update(dt, this.input.target, 0);
        this.squad.update(dt, this.player.position, false);
        this.pool.update(dt);
        this.boss?.update(dt);
        break;
    }

    this.particles.update(dt);
    this.track.update(this.player.position.z);
    this.arena.update(this.player.position.z);
    this.hud.setDistance(Math.min(this.distance, this.level.length), this.distance / this.level.length);
    this.hud.update(realDt);
    this.cameraRig.update(realDt, this.player.position);
  }

  private render(frameDt: number): void {
    this.pool.sync();
    this.trails.update(this.pool.active);
    const { width, height, camera } = this.renderer;
    this.popups.update(frameDt, camera, width, height);
    const s = this.toScreen(this.tmp.copy(this.player.position).setY(this.player.position.y + 2.5));
    this.hud.setSquad(this.run.count, s.x, s.y, this.state === 'run' || this.state === 'boss');
    this.renderer.render(this.scene);
  }
}
