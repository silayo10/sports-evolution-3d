import * as THREE from 'three';

/**
 * Shared cel-shading materials. ALWAYS get materials from here so every
 * mesh shares the same 3-band gradient and identical colors reuse one material.
 */
let gradient: THREE.DataTexture | null = null;

function gradientMap(): THREE.DataTexture {
  if (!gradient) {
    // 3 hard light bands: shadow / mid / lit
    gradient = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
    gradient.minFilter = THREE.NearestFilter;
    gradient.magFilter = THREE.NearestFilter;
    gradient.generateMipmaps = false;
    gradient.needsUpdate = true;
  }
  return gradient;
}

const cache = new Map<string, THREE.MeshToonMaterial>();

export const ToonMaterials = {
  get(color: string, emissive = false): THREE.MeshToonMaterial {
    const key = `${color}|${emissive}`;
    let m = cache.get(key);
    if (!m) {
      m = new THREE.MeshToonMaterial({ color, gradientMap: gradientMap() });
      if (emissive) {
        m.emissive = new THREE.Color(color);
        m.emissiveIntensity = 0.9;
      }
      cache.set(key, m);
    }
    return m;
  },
};
