import * as THREE from 'three';
import type { SportConfig } from '../config/types';
import { Renderer } from '../render/Renderer';
import { CameraRig } from '../render/CameraRig';
import { DragInput } from '../input/DragInput';
import { Track, TRACK_HALF_WIDTH } from '../world/Track';
import { Arena } from '../world/Arena';
import { Player } from '../entities/Player';
import { ProjectilePool } from '../entities/Projectile';
import { FireSystem } from '../systems/FireSystem';
import { Hud } from '../ui/Hud';
import { Loop } from './Loop';
import { Time } from './Time';

export type GameState = 'menu' | 'run' | 'boss' | 'results';

const RUN_SPEED = 11;

/** Owns the scene and wires entities + systems together for one sport. */
export class Game {
  state: GameState = 'run';
  readonly scene = new THREE.Scene();
  readonly time = new Time();
  private readonly renderer: Renderer;
  private readonly cameraRig: CameraRig;
  private readonly input: DragInput;
  private readonly track: Track;
  private readonly arena: Arena;
  private readonly player: Player;
  private pool: ProjectilePool;
  private readonly fire: FireSystem;
  private readonly hud: Hud;
  private readonly loop: Loop;
  private tierIndex = 0;

  constructor(canvas: HTMLCanvasElement, frame: HTMLElement, hudRoot: HTMLElement, private readonly sport: SportConfig) {
    this.renderer = new Renderer(canvas, frame);
    this.cameraRig = new CameraRig(this.renderer.camera);
    this.input = new DragInput(frame, TRACK_HALF_WIDTH);
    this.hud = new Hud(hudRoot);
    this.input.onFirstTouch = () => this.hud.hideHint();

    this.arena = new Arena(this.scene, sport.arena);
    this.track = new Track(sport.arena);
    this.scene.add(this.track.group);

    this.player = new Player(sport.arena);
    this.scene.add(this.player.root);

    const tier = sport.tiers[this.tierIndex];
    this.player.setTier(tier);
    this.pool = new ProjectilePool(this.scene, tier.projectile);
    this.fire = new FireSystem(this.player, this.pool, tier);
    this.hud.setTier(this.tierIndex, tier);

    this.loop = new Loop(
      (dt) => this.update(dt),
      () => this.renderer.render(this.scene),
    );
  }

  start(): void {
    this.loop.start();
  }

  /** Switch tier (Phase 2's EvolutionSystem will call this mid-run). */
  setTier(index: number): void {
    this.tierIndex = Math.max(0, Math.min(4, index));
    const tier = this.sport.tiers[this.tierIndex];
    this.player.setTier(tier);
    this.pool.dispose();
    this.pool = new ProjectilePool(this.scene, tier.projectile);
    this.fire.setTier(tier, this.pool);
    this.hud.setTier(this.tierIndex, tier);
  }

  private update(realDt: number): void {
    const dt = this.time.step(realDt);
    if (this.state === 'run') {
      this.player.update(dt, this.input.target, RUN_SPEED);
      this.fire.update(dt, RUN_SPEED);
      this.pool.update(dt);
      this.track.update(this.player.position.z);
      this.arena.update(this.player.position.z);
      this.hud.setDistance(-this.player.position.z);
    }
    this.cameraRig.update(realDt, this.player.position);
  }
}
