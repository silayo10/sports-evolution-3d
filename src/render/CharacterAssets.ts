import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { HairId } from '../config/types';

/** Built by scripts/build-characters.mjs from CC0 Quaternius packs (see public/models/CREDITS.md). */
export interface CharacterAssets {
  bodies: Record<'m' | 'f', GLTF>;
  hair: Record<HairId, GLTF>;
  clips: Map<string, THREE.AnimationClip>;
  /** Light skin base colors (bodies embed the dark one). */
  lightSkin: Record<'m' | 'f', THREE.Texture>;
}

const HAIR: HairId[] = ['buzzed', 'simpleparted', 'long', 'buns', 'buzzedfemale'];
let cached: Promise<CharacterAssets | null> | null = null;

/**
 * Loads every character file once (≈1.1 MB). Resolves to null on failure — callers fall back to the
 * procedural athlete, so a bad network never blocks the game.
 */
export function loadCharacterAssets(onProgress?: (frac: number) => void, timeoutMs = 20000): Promise<CharacterAssets | null> {
  if (cached) return cached;
  const base = `${import.meta.env.BASE_URL}models/`;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const files = ['athlete_m', 'athlete_f', ...HAIR.map((h) => `hair_${h}`), 'anims_1', 'anims_2'];
  let done = 0;
  const load = (f: string) => loader.loadAsync(`${base}${f}.glb`).then((g) => {
    onProgress?.(++done / files.length);
    return g;
  });
  const tex = new THREE.TextureLoader();
  const skin = (sex: 'm' | 'f') => tex.loadAsync(`${base}skin_${sex}_light.jpg`).then((t) => {
    t.flipY = false; // glTF UV convention
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  const all = Promise.all([Promise.all(files.map(load)), skin('m'), skin('f')]).then(([g, lm, lf]): CharacterAssets => {
    const byName = Object.fromEntries(files.map((f, i) => [f, g[i]]));
    const clips = new Map<string, THREE.AnimationClip>();
    for (const a of [byName.anims_1, byName.anims_2]) for (const c of a.animations) clips.set(c.name, c);
    return {
      bodies: { m: byName.athlete_m, f: byName.athlete_f },
      hair: Object.fromEntries(HAIR.map((h) => [h, byName[`hair_${h}`]])) as Record<HairId, GLTF>,
      clips,
      lightSkin: { m: lm, f: lf },
    };
  });
  const timeout = new Promise<null>((res) => setTimeout(() => res(null), timeoutMs));
  cached = Promise.race([all, timeout]).catch((e) => {
    console.warn('Character assets failed to load; using procedural athletes.', e);
    return null;
  });
  return cached;
}
