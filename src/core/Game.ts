import * as THREE from 'three';
import type { SportConfig, TierConfig } from '../config/types';
import { LEVELS, type LevelDef } from '../config/levels';
import { Renderer } from '../render/Renderer';
import { CameraRig } from '../render/CameraRig';
import { DragInput } from '../input/DragInput';
import { Track, TRACK_HALF_WIDTH } from '../world/Track';
import { Arena } from '../world/Arena';
import { FinishLine } from '../world/FinishLine';
import { Player } from '../entities/Player';
import { Squad } from '../entities/Squad';
import { ProjectilePool, type Projectile } from '../entities/Projectile';
import type { Gate } from '../entities/Gate';
import { FireSystem } from '../systems/FireSystem';
import { GateSystem } from '../systems/GateSystem';
import {
  absorbsProjectiles, applyCount, effectiveFireRate, gateLabel, isGood, splitsProjectiles,
} from '../systems/gateMath';
import { MAX_TIER, tierForXp, tierProgress, xpToNextTier } from '../systems/evolution';
import { Particles } from '../fx/Particles';
import { Trails } from '../fx/Trails';
import { PopupText } from '../fx/PopupText';
import { Hud } from '../ui/Hud';
import { Loop } from './Loop';
import { Time } from './Time';

export type GameState = 'menu' | 'run' | 'boss' | 'results';

const RUN_SPEED = 11;
const CRIT_CHANCE = 0.1;
const SPLIT_SPREAD = 1.6;
const GOLD = '#ffd23f';

/** Mutable state of the current run. */
interface RunState {
  count: number;
  rateBonus: number;
  xp: number;
  tier: number;
}

/** Owns the scene and wires entities + systems together for one sport. */
export class Game {
  state: GameState = 'menu';
  readonly scene = new THREE.Scene();
  readonly time = new Time();
  readonly run: RunState = { count: 1, rateBonus: 0, xp: 0, tier: 0 };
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
  private readonly particles: Particles;
  private readonly trails: Trails;
  private readonly popups: PopupText;
  private readonly hud: Hud;
  private readonly loop: Loop;
  private readonly level: LevelDef = LEVELS[0];
  private resultsT = 0;
  private finishSpeed = 0;
  private sparkBudget = 0;
  private lastCrit = 0;
  private clock = 0;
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
    this.scene.add(new FinishLine(-this.level.length, sport.arena.accent).root);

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

  // ── run flow ──────────────────────────────────────────────

  private reset(): void {
    Object.assign(this.run, { count: 1, rateBonus: 0, xp: 0, tier: 0 });
    this.player.reset();
    this.input.reset();
    this.track.reset();
    this.gates.load(this.level);
    this.particles.clear();
    this.trails.clear();
    this.popups.clear();
    this.setTier(0, false);
    this.squad.setCount(1, this.player.position);
    this.hud.setGauge(0, 0);
    this.hud.setDistance(0, 0);
    this.state = 'menu';
    this.hud.showMenu(this.sport.name);
  }

  private onPress(): void {
    if (this.state === 'menu') {
      this.state = 'run';
      this.hud.hideOverlay();
    } else if (this.state === 'results' && this.resultsT > 0.8) {
      this.reset();
      this.state = 'run';
      this.hud.hideOverlay();
    }
  }

  private finish(): void {
    this.state = 'results';
    this.resultsT = 0;
    this.finishSpeed = RUN_SPEED;
    const at = this.tmp.set(0, 3, -this.level.length);
    for (const c of [GOLD, '#ffffff', this.sport.arena.accent, '#2f9bff']) {
      this.particles.burst(at, c, { count: 30, speed: 12, up: 6, size: 0.3, life: 1.2 });
    }
    this.cameraRig.addShake(0.3);
    // Phase 3 replaces this with the bonus ramp + boss fight.
    this.hud.showResults({
      distance: this.level.length,
      count: this.run.count,
      tier: this.run.tier,
      tierName: `${this.tierConfig.equipmentName} · ${this.tierConfig.projectileName}`,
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
      // Already maxed: reward squad instead.
      this.run.count = applyCount(this.run.count, 'add', 3);
      this.syncSquad();
      this.popups.spawn(at, 'MAX! +3', 'tech');
    }
  }

  private tierUp(index: number): void {
    this.setTier(index, true);
    const p = this.tmp.copy(this.player.position).setY(1.3);
    this.particles.burst(p, GOLD, { count: 40, speed: 11, ring: true, up: 1, size: 0.25, gravity: 4 });
    this.particles.burst(p, '#ffffff', { count: 30, speed: 7, up: 4, size: 0.2 });
    for (let i = 0; i < this.squad.followerCount; i += 2) {
      this.particles.burst(this.squad.positionOf(i).clone().setY(1.2), GOLD, { count: 4, speed: 4, up: 3, size: 0.18 });
    }
    this.popups.spawn(p.clone().setY(2.6), 'TIER UP!', 'tier', 1.3);
    this.hud.showBanner(this.tierConfig.equipmentName, this.tierConfig.projectileName);
    this.hud.flash('tier');
    this.hud.pulseGauge();
    this.time.freeze(0.12);
    this.cameraRig.addShake(0.6);
  }

  // ── gate reactions ────────────────────────────────────────

  private syncSquad(): void {
    const removed = this.squad.setCount(this.run.count, this.player.position);
    this.cameraRig.setZoom(this.squad.followerCount / 24);
    for (const r of removed) this.particles.burst(r.setY(1), '#ff5a5a', { count: 8, speed: 5, size: 0.2 });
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
    if (crit && this.clock - this.lastCrit > 0.3) {
      this.lastCrit = this.clock;
      this.popups.spawn(p.pos, 'CRIT!', 'crit', 0.6);
    }
    if (this.sparkBudget-- > 0) {
      this.particles.burst(p.pos, crit ? '#ff8a1f' : g.color, { count: crit ? 6 : 3, speed: 4, size: 0.14, life: 0.3, up: 1 });
    }
    return absorbsProjectiles(g.op);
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

  // ── frame ─────────────────────────────────────────────────

  private update(realDt: number): void {
    const dt = this.time.step(realDt);
    this.clock += realDt;
    this.sparkBudget = 10;
    const prevZ = this.player.position.z;

    if (this.state === 'menu') {
      this.player.update(dt, this.input.target, 0);
      this.squad.update(dt, this.player.position, false);
    } else if (this.state === 'run') {
      this.player.update(dt, this.input.target, RUN_SPEED);
      this.squad.update(dt, this.player.position, true);
      this.fire.update(dt, RUN_SPEED, this.fireRate, this.run.count);
      this.pool.update(dt);
      this.gates.update(dt, this.pool, this.player.position.x, this.player.position.z, prevZ);
      if (this.player.position.z <= -this.level.length) this.finish();
    } else if (this.state === 'results') {
      this.resultsT += realDt;
      this.finishSpeed = Math.max(0, this.finishSpeed - dt * 3); // coast ~20 m so the camera clears the arch
      this.player.update(dt, this.input.target, this.finishSpeed);
      this.squad.update(dt, this.player.position, this.finishSpeed > 0);
      this.pool.update(dt);
      this.gates.update(dt, this.pool, this.player.position.x, this.player.position.z, prevZ);
    }

    this.particles.update(dt);
    this.track.update(this.player.position.z);
    this.arena.update(this.player.position.z);
    const dist = -this.player.position.z;
    this.hud.setDistance(dist, dist / this.level.length);
    this.hud.update(realDt);
    this.cameraRig.update(realDt, this.player.position);
  }

  private render(frameDt: number): void {
    this.pool.sync();
    this.trails.update(this.pool.active);
    const { width, height, camera } = this.renderer;
    this.popups.update(frameDt, camera, width, height);
    const head = this.tmp.copy(this.player.position).setY(2.5).project(camera);
    this.hud.setSquad(this.run.count, (head.x * 0.5 + 0.5) * width, (-head.y * 0.5 + 0.5) * height, this.state !== 'menu');
    this.renderer.render(this.scene);
  }
}
