import * as THREE from 'three';

/**
 * Inverted-hull outlines: a black BackSide copy of the mesh, pushed outward.
 * Smooth shapes extrude along vertex normals (constant line width);
 * boxes scale up instead, because their split normals would crack at corners.
 */
const OUTLINE_COLOR = 0x111111;
const extrudeCache = new Map<number, THREE.MeshBasicMaterial>();
let scaleMaterial: THREE.MeshBasicMaterial | null = null;

export function outlineExtrudeMaterial(thickness: number): THREE.MeshBasicMaterial {
  const key = Math.round(thickness * 1000);
  let m = extrudeCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, side: THREE.BackSide });
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `vec3 transformed = position + normalize(normal) * ${thickness.toFixed(4)};`,
      );
    };
    m.customProgramCacheKey = () => `outline-${key}`;
    extrudeCache.set(key, m);
  }
  return m;
}

export function outlineScaleMaterial(): THREE.MeshBasicMaterial {
  scaleMaterial ??= new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, side: THREE.BackSide });
  return scaleMaterial;
}

/** Per-axis scale that grows a box of `size` by `thickness` on every side. */
export function boxHullScale(w: number, h: number, d: number, thickness: number): THREE.Vector3 {
  return new THREE.Vector3(1 + (2 * thickness) / w, 1 + (2 * thickness) / h, 1 + (2 * thickness) / d);
}

export function addOutline(mesh: THREE.Mesh, thickness = 0.03): THREE.Mesh {
  let hull: THREE.Mesh;
  if (mesh.geometry instanceof THREE.BoxGeometry) {
    hull = new THREE.Mesh(mesh.geometry, outlineScaleMaterial());
    const p = mesh.geometry.parameters;
    hull.scale.copy(boxHullScale(p.width, p.height, p.depth, thickness));
  } else {
    hull = new THREE.Mesh(mesh.geometry, outlineExtrudeMaterial(thickness));
  }
  hull.name = 'outline';
  hull.renderOrder = -1;
  mesh.add(hull);
  return hull;
}
