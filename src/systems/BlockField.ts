import * as THREE from 'three';
import type { BoardDef } from '../config/worlds';
import type { ModelSpec, SportConfig } from '../config/types';
import { InstancedModel } from '../render/InstancedModel';
import { buildModel } from '../render/ModelBuilder';
import { CanvasLabel } from '../render/CanvasLabel';
import type { Projectile, ProjectilePool } from '../entities/Projectile';
import { BLOCK_HALF_DEPTH, BLOCK_HALF_WIDTH, BLOCK_STOP_GAP } from './smashZone';
import { fmt } from '../ui/format';

export interface Block {
  kind: number;
  row: number;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  gem: boolean;
  alive: boolean;
  wobble: number;
  /** Top of the scaled model (for labels / FX). */
  height: number;
}

export interface BlockHooks {
  /** Damage for one projectile hit (lets Game roll crits). */
  damageFor(p: Projectile): { dmg: number; crit: boolean };
  onHit(b: Block, p: Projectile, killed: boolean, crit: boolean): void;
  onSplash(b: Block, killed: boolean): void;
}

/** Hero's collision half-width when stopping at blocks. */
const HERO_HALF = 0.35;
const LABELS = 14;
/** Only label blocks this close ahead, so the field stays readable. */
const LABEL_AHEAD = 14;
const VIEW_BEHIND = 14;
const VIEW_AHEAD = 110;
const AOE_SPLASH = 0.5;
const GEM_SPEC: ModelSpec = {
  outline: 0.03,
  parts: [
    { shape: 'cone', size: [0.3, 0.32], color: '#5ad8ff', offset: [0, 0.16, 0], emissive: true },
    { shape: 'cone', size: [0.3, 0.4], color: '#2f9bff', offset: [0, -0.2, 0], rotation: [Math.PI, 0, 0], emissive: true },
  ],
};

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const yAxis = new THREE.Vector3(0, 1, 0);
const pos = new THREE.Vector3();
const scl = new THREE.Vector3();

/**
 * All breakable blocks on the board (runway warm-ups + the smash zone), drawn with one InstancedModel per kind.
 * Blocks are lane-wide walls: projectiles chip them, and the hero stops in front of any live block in their lane.
 */
export class BlockField {
  blocks: Block[] = [];
  /** Blocks grouped by row distance (ascending) for fast lookup. */
  private rows: { at: number; blocks: Block[] }[] = [];
  private models: InstancedModel[] = [];
  private kindScale: number[] = [];
  private kindHeight: number[] = [];
  private gems: InstancedModel | null = null;
  private readonly labels: CanvasLabel[] = [];
  private labelT = 0;
  private t = 0;
  broken = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly hooks: BlockHooks,
  ) {
    for (let i = 0; i < LABELS; i++) {
      const l = new CanvasLabel(1.7, 0.66, { pill: 'rgba(20,24,40,0.85)' });
      l.mesh.visible = false;
      l.mesh.renderOrder = 5;
      this.labels.push(l);
      scene.add(l.mesh);
    }
  }

  load(board: BoardDef, sport: SportConfig): void {
    this.clear();
    // Scale each sport obstacle model to fill a lane (~1.9 wide) without getting absurdly tall.
    sport.obstacles.forEach((o, k) => {
      const tmpModel = buildModel(o.model);
      tmpModel.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(tmpModel);
      const w = Math.max(0.3, box.max.x - box.min.x);
      const h = Math.max(0.3, box.max.y);
      const s = Math.min(1.9 / w, 2.3 / h, 2.2);
      this.kindScale[k] = s;
      this.kindHeight[k] = h * s;
      this.models[k] = new InstancedModel(this.scene, o.model, 400, s);
    });
    this.gems = new InstancedModel(this.scene, GEM_SPEC, 64);
    for (const r of board.blockRows) {
      const row = { at: r.at, blocks: [] as Block[] };
      for (const b of r.blocks) {
        const kind = b.kind % sport.obstacles.length;
        const blk: Block = {
          kind, row: r.row, x: b.x, z: -r.at, hp: b.hp, maxHp: b.hp, gem: b.gem, alive: true, wobble: 0,
          height: this.kindHeight[kind],
        };
        row.blocks.push(blk);
        this.blocks.push(blk);
      }
      this.rows.push(row);
    }
    this.rows.sort((a, b) => a.at - b.at);
  }

  /** True when every block in `b`'s row is broken. */
  rowCleared(b: Block): boolean {
    const r = this.rows.find((x) => x.blocks.includes(b));
    return !!r && r.blocks.every((x) => !x.alive);
  }

  castShadows(on: boolean): void {
    for (const m of this.models) m.setShadow(on);
  }

  clear(): void {
    for (const m of this.models) m.dispose();
    this.gems?.dispose();
    this.models = [];
    this.gems = null;
    this.blocks = [];
    this.rows = [];
    this.broken = 0;
    for (const l of this.labels) l.mesh.visible = false;
  }

  /**
   * Furthest-forward z the hero may reach without walking into a live block (null = path clear within 4 m).
   * Reaching it means running into the block (Game smashes through it at the cost of balls).
   * World z is negative forward, so the returned value is a lower bound for player z.
   */
  stopZ(x: number, z: number): number | null {
    const d = -z;
    for (const r of this.rows) {
      if (r.at < d - 0.5) continue;
      if (r.at > d + 4) break;
      for (const b of r.blocks) {
        if (b.alive && Math.abs(x - b.x) < BLOCK_HALF_WIDTH + HERO_HALF) return b.z + BLOCK_HALF_DEPTH + BLOCK_STOP_GAP;
      }
    }
    return null;
  }

  /** First live block a ball flying straight down lane x from z would hit (arcing throws aim at it). */
  nextInLane(x: number, z: number, range: number): Block | null {
    const d = -z;
    for (const r of this.rows) {
      const front = r.at - BLOCK_HALF_DEPTH;
      if (front < d) continue;
      if (front > d + range) break;
      for (const b of r.blocks) if (b.alive && Math.abs(x - b.x) <= BLOCK_HALF_WIDTH) return b;
    }
    return null;
  }

  /**
   * The hero ran into live blocks: break every live block they are touching (lane overlap, front reached, not yet
   * passed) and return them. Body-smashed blocks pay no coins; the cost is balls.
   */
  smashInto(x: number, z: number): Block[] {
    const d = -z;
    const out: Block[] = [];
    for (const r of this.rows) {
      if (r.at < d - BLOCK_HALF_DEPTH - 0.5) continue;
      if (r.at > d + BLOCK_HALF_DEPTH + BLOCK_STOP_GAP + 0.05) break;
      for (const b of r.blocks) {
        if (!b.alive || Math.abs(x - b.x) >= BLOCK_HALF_WIDTH + HERO_HALF) continue;
        b.hp = 0;
        b.alive = false;
        this.broken++;
        out.push(b);
      }
    }
    return out;
  }

  update(dt: number, pool: ProjectilePool, aoe: number): void {
    this.t += dt;
    for (const b of this.blocks) if (b.wobble > 0) b.wobble = Math.max(0, b.wobble - dt * 4);
    if (!this.rows.length) return;
    for (let i = pool.active.length - 1; i >= 0; i--) {
      const p = pool.active[i];
      if (!p) continue;
      const d0 = -p.prevZ;
      const d1 = -p.pos.z;
      let hit = false;
      for (const r of this.rows) {
        const front = r.at - BLOCK_HALF_DEPTH;
        if (front > d1) break;
        if (front < d0) continue;
        for (const b of r.blocks) {
          if (!b.alive || Math.abs(p.pos.x - b.x) > BLOCK_HALF_WIDTH) continue;
          const { dmg, crit } = this.hooks.damageFor(p);
          const killed = this.damage(b, dmg);
          this.hooks.onHit(b, p, killed, crit);
          if (aoe > 0) this.splash(b, p.pos.x, dmg * AOE_SPLASH, aoe);
          hit = true;
          break;
        }
        if (hit) break;
      }
      if (hit) pool.releaseAt(i);
    }
  }

  private splash(src: Block, x: number, dmg: number, radius: number): void {
    for (const r of this.rows) {
      if (Math.abs(r.at + src.z) > radius) continue;
      for (const b of r.blocks) {
        if (b === src || !b.alive || Math.hypot(b.x - x, b.z - src.z) > radius) continue;
        this.hooks.onSplash(b, this.damage(b, dmg));
      }
    }
  }

  private damage(b: Block, dmg: number): boolean {
    if (!b.alive) return false;
    b.hp -= dmg;
    b.wobble = Math.min(1, b.wobble + 0.3);
    if (b.hp <= 0) {
      b.hp = 0;
      b.alive = false;
      this.broken++;
      return true;
    }
    return false;
  }

  /** Write instance matrices + assign HP labels for blocks near the hero. Call once per frame. */
  sync(heroZ: number, frameDt: number): void {
    const counts = this.models.map(() => 0);
    let gemCount = 0;
    const near: Block[] = [];
    for (const b of this.blocks) {
      if (!b.alive || b.z > heroZ + VIEW_BEHIND || b.z < heroZ - VIEW_AHEAD) continue;
      const s = this.kindScale[b.kind];
      const w = Math.sin(this.t * 34) * b.wobble;
      pos.set(b.x, 0, b.z);
      scl.set(s * (1 + w * 0.1), s * (1 - w * 0.13), s * (1 + w * 0.1));
      m4.compose(pos, q.identity(), scl);
      this.models[b.kind].setMatrixAt(counts[b.kind]++, m4);
      if (b.gem && this.gems) {
        pos.set(b.x, b.height + 0.55 + Math.sin(this.t * 3 + b.x) * 0.12, b.z);
        m4.compose(pos, q.setFromAxisAngle(yAxis, this.t * 2), scl.set(1, 1, 1));
        this.gems.setMatrixAt(gemCount++, m4);
      }
      if (b.z <= heroZ + 0.5 && b.z > heroZ - LABEL_AHEAD) near.push(b);
    }
    this.models.forEach((m, k) => m.commit(counts[k]));
    this.gems?.commit(gemCount);

    this.labelT -= frameDt;
    if (this.labelT > 0) {
      for (const l of this.labels) {
        const b = (l.mesh.userData.block as Block | undefined);
        if (b && b.alive) l.set(fmt(Math.ceil(b.hp)));
        else l.mesh.visible = false;
      }
      return;
    }
    this.labelT = 0.08;
    near.sort((a, b) => b.z - a.z);
    this.labels.forEach((l, i) => {
      const b = near[i];
      l.mesh.visible = !!b;
      l.mesh.userData.block = b;
      if (!b) return;
      l.mesh.position.set(b.x, b.height + (b.gem ? 1.25 : 0.55), b.z + 0.2);
      l.set(fmt(Math.ceil(b.hp)));
    });
  }

  dispose(): void {
    this.clear();
    for (const l of this.labels) {
      this.scene.remove(l.mesh);
      l.dispose();
    }
  }
}
