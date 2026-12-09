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

/** Rim light strength for every toon material (0 = off; set by the graphics quality level). */
export const toonRim = { value: 0.32 };

/**
 * Cel rim light: a hard bright edge on silhouettes that face sideways to the camera (characters, gear, blocks),
 * not on the ground (its view-space normal has no sideways component). Shared uniform, one shader variant.
 */
export function withRim<T extends THREE.MeshToonMaterial>(m: T): T {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uRim = toonRim;
    shader.fragmentShader = `uniform float uRim;\n${shader.fragmentShader}`.replace(
      '#include <opaque_fragment>',
      `{
        vec3 n = normalize(normal);
        float edge = (1.0 - abs(dot(n, normalize(vViewPosition)))) * abs(n.x);
        outgoingLight = mix(outgoingLight, outgoingLight * 0.6 + vec3(0.6), uRim * step(0.55, edge));
      }
      #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => 'toon-rim';
  return m;
}

export const ToonMaterials = {
  get(color: string, emissive = false): THREE.MeshToonMaterial {
    const key = `${color}|${emissive}`;
    let m = cache.get(key);
    if (!m) {
      m = withRim(new THREE.MeshToonMaterial({ color, gradientMap: gradientMap() }));
      if (emissive) {
        m.emissive = new THREE.Color(color);
        m.emissiveIntensity = 0.9;
      }
      cache.set(key, m);
    }
    return m;
  },
};
