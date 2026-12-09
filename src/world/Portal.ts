import * as THREE from 'three';
import { glowHalo, glowSettings } from '../render/Glow';
import { ToonMaterials } from '../render/ToonMaterials';
import { addOutline } from '../render/Outline';

const RADIUS = 3.1;

/** Glowing stadium-tunnel portal at the end of a world. The swirl is a tiny shader (no textures). */
export class Portal {
  readonly root = new THREE.Group();
  private readonly mat: THREE.ShaderMaterial;
  private readonly ring: THREE.Mesh;
  private readonly halo: THREE.Mesh;
  private t = 0;

  constructor(z: number, a: string, b: string) {
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform float uTime; uniform vec3 uA; uniform vec3 uB; varying vec2 vUv;
        void main(){
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float ang = atan(p.y, p.x);
          float swirl = sin(ang * 5.0 + r * 9.0 - uTime * 3.0);
          float bands = step(0.0, swirl);
          vec3 col = mix(uA, uB, bands);
          col = mix(vec3(1.0), col, smoothstep(0.0, 0.55, r));
          gl_FragColor = vec4(col, 0.92);
        }`,
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(RADIUS, 48), this.mat);
    disc.position.y = RADIUS + 0.3;
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(RADIUS + 0.2, 0.35, 12, 48), ToonMaterials.get(a, true));
    this.ring.position.y = RADIUS + 0.3;
    addOutline(this.ring, 0.06);
    const base = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.4, 2), ToonMaterials.get('#2d3142'));
    base.position.y = 0.2;
    addOutline(base, 0.05);
    this.halo = glowHalo(a, RADIUS * 4.2, 0.8);
    this.halo.position.set(0, RADIUS + 0.3, -0.3);
    this.root.add(this.halo, disc, this.ring, base);
    this.root.position.z = z;
  }

  update(dt: number): void {
    this.mat.uniforms.uTime.value += dt;
    this.ring.rotation.z += dt * 0.6;
    this.t += dt;
    this.halo.visible = glowSettings.enabled;
    this.halo.scale.setScalar(1 + Math.sin(this.t * 2.4) * 0.06);
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    this.mat.dispose();
  }
}
