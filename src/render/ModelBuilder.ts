import * as THREE from 'three';
import type { ModelPart, ModelSpec } from '../config/types';
import { ToonMaterials } from './ToonMaterials';
import { addOutline } from './Outline';

/** Geometry is cached per shape+size so pooled projectiles share buffers. */
const geoCache = new Map<string, THREE.BufferGeometry>();

export function geometryFor(p: ModelPart, low = false): THREE.BufferGeometry {
  const key = `${p.shape}:${p.size.join(',')}:${low ? 'lo' : 'hi'}`;
  let g = geoCache.get(key);
  if (g) return g;
  const s = p.size;
  switch (p.shape) {
    case 'sphere': g = low ? new THREE.SphereGeometry(s[0], 9, 6) : new THREE.SphereGeometry(s[0], 20, 14); break;
    case 'capsule': g = new THREE.CapsuleGeometry(s[0], s[1], low ? 3 : 6, low ? 7 : 14); break;
    case 'cone': g = new THREE.ConeGeometry(s[0], s[1], low ? 7 : 16); break;
    case 'box': g = new THREE.BoxGeometry(s[0], s[1], s[2]); break;
    case 'cylinder': g = new THREE.CylinderGeometry(s[0], s[1], s[2], low ? 7 : 16); break;
    case 'torus': g = new THREE.TorusGeometry(s[0], s[1], low ? 5 : 8, low ? 12 : 24); break;
  }
  geoCache.set(key, g);
  return g;
}

/** Builds a cel-shaded, outlined Group from a ModelSpec. Model faces -Z. */
export function buildModel(spec: ModelSpec): THREE.Group {
  const group = new THREE.Group();
  const thickness = spec.outline ?? 0.03;
  for (const p of spec.parts) {
    const mesh = new THREE.Mesh(geometryFor(p, spec.lowPoly), ToonMaterials.get(p.color, p.emissive));
    if (p.offset) mesh.position.set(...p.offset);
    if (p.rotation) mesh.rotation.set(...p.rotation);
    if (p.scale) mesh.scale.set(...p.scale);
    if (!p.noOutline) addOutline(mesh, thickness / Math.max(...(p.scale ?? [1])));
    group.add(mesh);
  }
  return group;
}

/** Local transform of one part (offset · rotation · scale). */
export function partMatrix(p: ModelPart): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...(p.offset ?? [0, 0, 0])),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rotation ?? [0, 0, 0]))),
    new THREE.Vector3(...(p.scale ?? [1, 1, 1])),
  );
}
