import * as THREE from 'three';
import type { JerseyPattern } from '../config/types';
import type { ResolvedJersey } from '../config/jerseys';
import { ToonMaterials } from './ToonMaterials';

/**
 * Clothing generated from the body mesh itself: pick the triangles a set of bones drives, push them out along the
 * normals, and bind the copy to the same skeleton — so it deforms exactly with the body. Patterns are drawn in a
 * toon shader from bind-pose position, so they stay crisp and need no UV layout.
 */
export type GarmentKind = 'jersey' | 'shorts-short' | 'shorts-long' | 'pants' | 'socks' | 'shoes';

const TORSO = new Set(['spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r']);
const HIPS = new Set(['pelvis', 'thigh_l', 'thigh_r']);
const SHINS = new Set(['calf_l', 'calf_r']);
const FEET = new Set(['foot_l', 'foot_r', 'ball_l', 'ball_r']);

const PUSH: Record<GarmentKind, number> = {
  jersey: 0.014, 'shorts-short': 0.011, 'shorts-long': 0.011, pants: 0.011, socks: 0.007, shoes: 0.02,
};

interface BodyLevels {
  waist: number;
  knee: number;
  shin: number;
}

function boneY(skel: THREE.Skeleton, name: string): number {
  const b = skel.bones.find((x) => x.name === name);
  if (!b) return 0;
  const inv = skel.boneInverses[skel.bones.indexOf(b)];
  return new THREE.Matrix4().copy(inv).invert().elements[13]; // bind-pose world Y
}

function levels(skel: THREE.Skeleton): BodyLevels {
  const pelvis = boneY(skel, 'pelvis');
  const spine1 = boneY(skel, 'spine_01');
  const calf = boneY(skel, 'calf_l');
  const foot = boneY(skel, 'foot_l');
  return { waist: (pelvis + spine1) / 2, knee: calf, shin: foot + (calf - foot) * 0.75 };
}

/** Which vertices a garment covers, from each vertex's dominant bone and bind-pose height. */
function covers(kind: GarmentKind, bone: string, y: number, l: BodyLevels): boolean {
  switch (kind) {
    case 'jersey': return TORSO.has(bone) || (bone === 'pelvis' && y > l.waist);
    case 'shorts-short': return HIPS.has(bone) && y > l.knee + (l.waist - l.knee) * 0.45;
    case 'shorts-long': return HIPS.has(bone) && y > l.knee + 0.04;
    case 'pants': return HIPS.has(bone) || (SHINS.has(bone) && y > l.shin);
    case 'socks': return SHINS.has(bone) && y <= l.shin + 0.02;
    case 'shoes': return FEET.has(bone);
  }
}

const geoCache = new WeakMap<THREE.BufferGeometry, Map<GarmentKind, THREE.BufferGeometry>>();

/** Shell geometry for a garment (cached per body geometry). Adds `aEdge` (1 on the garment's open edges → trim). */
export function garmentGeometry(body: THREE.SkinnedMesh, kind: GarmentKind): THREE.BufferGeometry {
  let perBody = geoCache.get(body.geometry);
  if (!perBody) geoCache.set(body.geometry, (perBody = new Map()));
  const hit = perBody.get(kind);
  if (hit) return hit;

  const g = body.geometry;
  const pos = g.attributes.position;
  const nrm = g.attributes.normal;
  const si = g.attributes.skinIndex;
  const sw = g.attributes.skinWeight;
  const names = body.skeleton.bones.map((bn) => bn.name);
  const l = levels(body.skeleton);
  const keep = new Uint8Array(pos.count);
  for (let v = 0; v < pos.count; v++) {
    let best = 0;
    let bw = -1;
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(v, k);
      if (w > bw) { bw = w; best = si.getComponent(v, k); }
    }
    keep[v] = covers(kind, names[best], pos.getY(v), l) ? 1 : 0;
  }
  const idx = g.index!;
  const tris: number[] = [];
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
    if (keep[a] && keep[b] && keep[c]) tris.push(a, b, c);
  }
  const edgeCount = new Map<number, number>();
  const key = (a: number, b: number) => (a < b ? a * 1e6 + b : b * 1e6 + a);
  for (let t = 0; t < tris.length; t += 3) {
    for (const [a, b] of [[tris[t], tris[t + 1]], [tris[t + 1], tris[t + 2]], [tris[t + 2], tris[t]]]) {
      const k = key(a, b);
      edgeCount.set(k, (edgeCount.get(k) ?? 0) + 1);
    }
  }
  const edge = new Float32Array(pos.count);
  for (const [k, n] of edgeCount) {
    if (n !== 1) continue;
    edge[Math.floor(k / 1e6)] = 1;
    edge[k % 1e6] = 1;
  }
  const out = new THREE.BufferGeometry();
  const push = PUSH[kind];
  const p2 = new Float32Array(pos.count * 3);
  for (let v = 0; v < pos.count; v++) {
    p2[v * 3] = pos.getX(v) + nrm.getX(v) * push;
    p2[v * 3 + 1] = pos.getY(v) + nrm.getY(v) * push;
    p2[v * 3 + 2] = pos.getZ(v) + nrm.getZ(v) * push;
  }
  out.setAttribute('position', new THREE.BufferAttribute(p2, 3));
  out.setAttribute('normal', nrm);
  out.setAttribute('skinIndex', si);
  out.setAttribute('skinWeight', sw);
  out.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1));
  out.setIndex(tris);
  out.computeBoundingSphere();
  perBody.set(kind, out);
  return out;
}

const PATTERN_ID: Record<JerseyPattern, number> = {
  solid: 0, hoops: 1, stripes: 2, pinstripes: 3, sash: 4, yoke: 5, halves: 6, gradient: 7,
};

export interface GarmentMaterial extends THREE.MeshToonMaterial {
  userData: { setColors(primary: string, secondary: string, trim: string, pattern: JerseyPattern): void };
}

/** Toon material that paints a jersey pattern from bind-pose position, with trim along the open edges. */
export function garmentMaterial(): GarmentMaterial {
  const m = ToonMaterials.get('#ffffff').clone() as GarmentMaterial;
  const uniforms = {
    uA: { value: new THREE.Color('#ffffff') },
    uB: { value: new THREE.Color('#ffffff') },
    uT: { value: new THREE.Color('#ffffff') },
    uP: { value: 0 },
  };
  m.userData.setColors = (a, b, t, p) => {
    uniforms.uA.value.set(a);
    uniforms.uB.value.set(b);
    uniforms.uT.value.set(t);
    uniforms.uP.value = PATTERN_ID[p];
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'attribute float aEdge;\nvarying float vEdge;\nvarying vec3 vBind;\n'
      + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBind = position;\n  vEdge = aEdge;');
    s.fragmentShader = 'uniform vec3 uA;\nuniform vec3 uB;\nuniform vec3 uT;\nuniform float uP;\nvarying float vEdge;\nvarying vec3 vBind;\n'
      + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  vec3 jc = uA;
  if (uP == 1.0) jc = mix(uA, uB, step(0.5, fract(vBind.y * 9.0)));
  else if (uP == 2.0) jc = mix(uA, uB, step(0.5, fract(vBind.x * 7.0)));
  else if (uP == 3.0) jc = mix(uA, uB, step(0.88, fract(vBind.x * 16.0)));
  else if (uP == 4.0) jc = mix(uA, uB, step(abs(vBind.x + (vBind.y - 1.3) * 0.9), 0.07));
  else if (uP == 5.0) jc = mix(uA, uB, step(1.3, vBind.y));
  else if (uP == 6.0) jc = mix(uA, uB, step(0.0, vBind.x));
  else if (uP == 7.0) jc = mix(uB, uA, smoothstep(0.95, 1.45, vBind.y));
  jc = mix(jc, uT, smoothstep(0.35, 0.8, vEdge));
  diffuseColor.rgb = jc;`);
  };
  m.customProgramCacheKey = () => 'garment-v1';
  return m;
}

/** Back number decal (canvas texture), drawn bold with an outline. */
export function numberTexture(num: string, color: string, outline: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.font = '900 96px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = outline;
  ctx.strokeText(num, 64, 70);
  ctx.fillStyle = color;
  ctx.fillText(num, 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Fill a garment material from a resolved jersey (shorts get the shorts color, socks/shoes stay solid). */
export function dressJersey(jersey: GarmentMaterial, shorts: GarmentMaterial, j: ResolvedJersey): void {
  jersey.userData.setColors(j.primary, j.secondary, j.trim, j.pattern);
  shorts.userData.setColors(j.shorts, j.shorts, j.trim, 'solid');
}
