import * as THREE from 'three';

/** Soft round glow texture (white → transparent), shared by every glow. */
let glowTex: THREE.Texture | null = null;
export function glowTexture(): THREE.Texture {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

/** Quality switch: glows are hidden on the lowest graphics level. */
export const glowSettings = { enabled: true };

/**
 * Many camera-facing additive halos in one draw call (energy-tier balls). Billboarding happens in the vertex shader,
 * so instance matrices only carry the position. Cheap, selective "bloom" without a post-processing pass.
 */
export class GlowSprites {
  readonly mesh: THREE.InstancedMesh;
  private readonly mat: THREE.ShaderMaterial;

  constructor(scene: THREE.Scene, color: string, size: number, capacity: number, intensity = 0.55) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: glowTexture() }, uColor: { value: new THREE.Color(color) }, uSize: { value: size }, uAlpha: { value: intensity },
      },
      vertexShader: `
        uniform float uSize; varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          mv.xy += position.xy * uSize;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D map; uniform vec3 uColor; uniform float uAlpha; varying vec2 vUv;
        void main() { gl_FragColor = vec4(uColor * texture2D(map, vUv).r * uAlpha, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.mat, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  setAt(i: number, pos: THREE.Vector3): void {
    this.mesh.setMatrixAt(i, m4.makeTranslation(pos.x, pos.y, pos.z));
  }

  commit(count: number): void {
    this.mesh.count = glowSettings.enabled ? count : 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
const m4 = new THREE.Matrix4();

/** One big halo (portal). */
export function glowHalo(color: string, size: number, intensity = 0.7): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: glowTexture(), color: new THREE.Color(color).multiplyScalar(intensity), transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  m.renderOrder = 2;
  return m;
}
