import * as THREE from 'three';

/**
 * Inverted-hull outlines: a black BackSide copy of the mesh, pushed outward.
 * Smooth shapes extrude along vertex normals (constant line width);
 * boxes scale up instead, because their split normals would crack at corners.
 */
const OUTLINE_COLOR = 0x111111;
const extrudeCache = new Map<number, THREE.MeshBasicMaterial>();
let scaleMaterial: THREE.MeshBasicMaterial | null = null;

function extrudeMaterial(thickness: number): THREE.MeshBasicMaterial {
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

export function addOutline(mesh: THREE.Mesh, thickness = 0.03): THREE.Mesh {
  let hull: THREE.Mesh;
  if (mesh.geometry instanceof THREE.BoxGeometry) {
    scaleMaterial ??= new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, side: THREE.BackSide });
    hull = new THREE.Mesh(mesh.geometry, scaleMaterial);
    const p = mesh.geometry.parameters;
    hull.scale.set(1 + (2 * thickness) / p.width, 1 + (2 * thickness) / p.height, 1 + (2 * thickness) / p.depth);
  } else {
    hull = new THREE.Mesh(mesh.geometry, extrudeMaterial(thickness));
  }
  hull.name = 'outline';
  hull.renderOrder = -1;
  mesh.add(hull);
  return hull;
}
