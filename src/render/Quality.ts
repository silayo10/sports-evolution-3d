import * as THREE from 'three';

/**
 * Graphics levels. 2 = high: shadow map + rim light + glows. 1 = medium: no shadows. 0 = low: no shadows, no rim, no
 * glows, pixel ratio 1. The game starts at the saved level and steps down while running below MIN_FPS.
 */
export type GfxLevel = 0 | 1 | 2;
export const MIN_FPS = 45;
/** Seconds of play sampled per FPS check. */
export const FPS_WINDOW = 3;

/** Next level given a measured FPS (pure). Only ever steps down, one level at a time. */
export function nextGfx(level: GfxLevel, fps: number): GfxLevel {
  return fps < MIN_FPS && level > 0 ? ((level - 1) as GfxLevel) : level;
}

/** Mark gameplay meshes (not outlines) under `root` as shadow casters. */
export function castShadows(root: THREE.Object3D, on = true): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.Material;
    if (mat.side === THREE.BackSide || mat.transparent) return;
    m.castShadow = on;
  });
}
