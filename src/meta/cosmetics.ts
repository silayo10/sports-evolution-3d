import type { ModelSpec } from '../config/types';
import { BALL_SKINS, TRAIL_SKINS, type BallSkin, type TrailSkin, type Unlock } from '../config/cosmetics';
import { JERSEYS, type JerseyDef } from '../config/jerseys';
import type { SaveState } from './SaveData';

export type CosmeticKind = 'skins' | 'trails' | 'jerseys';

const list = (kind: CosmeticKind): (BallSkin | TrailSkin | JerseyDef)[] =>
  kind === 'skins' ? BALL_SKINS : kind === 'trails' ? TRAIL_SKINS : JERSEYS;

/** Owned if free, bought, or its achievement target is met. */
export function isUnlocked(save: SaveState, kind: CosmeticKind, id: string): boolean {
  const item = list(kind).find((x) => x.id === id);
  if (!item) return false;
  return isUnlockedItem(save, kind, item);
}

function isUnlockedItem(save: SaveState, kind: CosmeticKind, item: { id: string; unlock: Unlock }): boolean {
  const u = item.unlock;
  if (u.kind === 'free') return true;
  if (u.kind === 'achievement') return save.stats[u.stat] >= u.target;
  return save[kind].owned.includes(item.id);
}

/** All unlocked ids (used to detect "NEW!" unlocks after a run). */
export function unlockedIds(save: SaveState, kind: CosmeticKind): string[] {
  return list(kind).filter((x) => isUnlockedItem(save, kind, x)).map((x) => x.id);
}

/** Buy (coin items) and/or equip. Returns false if locked and not purchasable/affordable. Mutates save. */
export function buyOrEquip(save: SaveState, kind: CosmeticKind, id: string): boolean {
  const item = list(kind).find((x) => x.id === id);
  if (!item) return false;
  if (!isUnlockedItem(save, kind, item)) {
    if (item.unlock.kind !== 'gems' || save.gems < item.unlock.cost) return false;
    save.gems -= item.unlock.cost;
    save[kind].owned.push(id);
  }
  save[kind].equipped = id;
  return true;
}

/** Applies a ball skin to a projectile spec: part 0 = body, outline-less decals = accent. Pure. */
export function applySkin(spec: ModelSpec, skin: BallSkin | undefined): ModelSpec {
  if (!skin || (!skin.body && !skin.accent)) return spec;
  return {
    ...spec,
    parts: spec.parts.map((p, i) => {
      if (i === 0 && skin.body) return { ...p, color: skin.body, emissive: skin.glow ?? p.emissive };
      if (i > 0 && p.noOutline && skin.accent && !p.emissive) return { ...p, color: skin.accent };
      return p;
    }),
  };
}

export const equippedSkin = (save: SaveState): BallSkin | undefined => BALL_SKINS.find((s) => s.id === save.skins.equipped);
export const equippedTrail = (save: SaveState): TrailSkin | undefined => TRAIL_SKINS.find((s) => s.id === save.trails.equipped);
export const equippedJersey = (save: SaveState): JerseyDef => JERSEYS.find((j) => j.id === save.jerseys.equipped) ?? JERSEYS[0];
