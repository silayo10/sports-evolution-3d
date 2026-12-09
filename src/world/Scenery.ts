import * as THREE from 'three';
import type { SceneryConfig } from '../config/types';
import { mulberry32 } from '../config/random';
import { InstancedModel } from '../render/InstancedModel';
import { ToonMaterials } from '../render/ToonMaterials';
import { TRACK_RISE } from './Track';

/** Ground sits below the playing strip so the track reads as a raised field. */
const GROUND_Y = -TRACK_RISE;
/** Scenery covers from behind the start line (menu showcase looks back) to past the portal. */
const BEHIND = 50;
const BEYOND = 70;

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);
const pos = new THREE.Vector3();
const scl = new THREE.Vector3();

/**
 * A sport's themed world: gradient sky dome, ground + patches, optional water, a repeating edge along the track,
 * and instanced props. Everything is placed once per world from a seed (static matrices), so it costs a handful
 * of draw calls per prop kind and nothing per frame except moving the sky/ground with the player.
 */
export class Scenery {
  private readonly group = new THREE.Group();
  private readonly models: InstancedModel[] = [];
  private readonly follow = new THREE.Group();
  private readonly disposables: { dispose(): void }[] = [];

  constructor(
    private readonly scene: THREE.Scene,
    cfg: SceneryConfig,
    horizon: string,
    seed: number,
    length: number,
  ) {
    const rnd = mulberry32(seed * 7919 + 3);
    const zFrom = BEHIND;
    const zTo = -(length + BEYOND);
    const span = zFrom - zTo;

    // Sky dome (follows the player): horizon = fog colour, zenith = skyTop.
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTop: { value: new THREE.Color(cfg.skyTop) }, uHorizon: { value: new THREE.Color(horizon) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uTop; uniform vec3 uHorizon; varying vec3 vP;
        void main(){ float h = clamp(normalize(vP).y * 1.6, 0.0, 1.0); gl_FragColor = vec4(mix(uHorizon, uTop, pow(h, 0.8)), 1.0); }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(230, 24, 12), skyMat);
    sky.renderOrder = -10;
    this.follow.add(sky);

    // Ground: a wide plane that follows the player (it is a flat colour, so moving it is invisible).
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), ToonMaterials.get(cfg.ground));
    ground.receiveShadow = true;
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = GROUND_Y;
    this.follow.add(ground);
    this.disposables.push(skyMat, sky.geometry, ground.geometry);

    // Water strip (beach / lake).
    if (cfg.water) {
      const sides = cfg.water.side === 'both' ? [-1, 1] : [cfg.water.side === 'left' ? -1 : 1];
      for (const s of sides) {
        const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 500), ToonMaterials.get(cfg.water.color, true));
        water.rotation.x = -Math.PI / 2;
        water.position.set(s * (cfg.water.from + 100), GROUND_Y + 0.02, 0);
        this.follow.add(water);
        this.disposables.push(water.geometry);
      }
    }

    // Ground patches (flat discs): fixed in the world, scattered off the track.
    const patchCount = Math.round(span / 3);
    const patches = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14), ToonMaterials.get(cfg.patch), patchCount);
    for (let i = 0; i < patchCount; i++) {
      const side = rnd() < 0.5 ? -1 : 1;
      const r = 1.5 + rnd() * 3.5;
      m4.compose(
        pos.set(side * (6 + rnd() * 40), GROUND_Y + 0.01, zFrom - rnd() * span),
        q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)),
        scl.set(r * (0.6 + rnd() * 0.8), r, 1),
      );
      patches.setMatrixAt(i, m4);
    }
    patches.frustumCulled = false;
    this.group.add(patches);
    this.disposables.push(patches.geometry, patches);

    // Track edge segments on both sides (authored lengthwise along Z, outward = +X).
    const { segment, spacing, x } = cfg.edge;
    const segCount = Math.ceil(span / spacing);
    const edge = new InstancedModel(this.scene, segment, segCount * 2);
    let n = 0;
    for (let i = 0; i < segCount; i++) {
      const z = zFrom - (i + 0.5) * spacing;
      for (const side of [1, -1]) {
        m4.compose(pos.set(side * x, GROUND_Y, z), q.setFromAxisAngle(up, side > 0 ? 0 : Math.PI), scl.set(1, 1, 1));
        edge.setMatrixAt(n++, m4);
      }
    }
    edge.commit(n);
    this.models.push(edge);

    // Props: per side, walk the track with jittered spacing.
    for (const prop of cfg.props) {
      const sides = prop.side === 'left' ? [-1] : prop.side === 'right' ? [1] : [-1, 1];
      const placements: THREE.Matrix4[] = [];
      for (const side of sides) {
        let z = zFrom - rnd() * prop.every;
        while (z > zTo) {
          const xs = side * (prop.xMin + rnd() * (prop.xMax - prop.xMin));
          const [s0, s1] = prop.scale ?? [1, 1];
          const s = s0 + rnd() * (s1 - s0);
          // face the track (front −Z turned toward the centre line) unless the prop is randomly turned
          const yaw = prop.yaw ? rnd() * Math.PI * 2 : side > 0 ? Math.PI / 2 : -Math.PI / 2;
          placements.push(new THREE.Matrix4().compose(
            new THREE.Vector3(xs, GROUND_Y, z), new THREE.Quaternion().setFromAxisAngle(up, yaw), new THREE.Vector3(s, s, s),
          ));
          z -= prop.every * (0.65 + rnd() * 0.7);
        }
      }
      if (!placements.length) continue;
      const [s0, s1] = prop.scale ?? [1, 1];
      const model = new InstancedModel(this.scene, prop.model, placements.length, (s0 + s1) / 2);
      placements.forEach((m, i) => model.setMatrixAt(i, m));
      model.commit(placements.length);
      this.models.push(model);
    }

    this.scene.add(this.group, this.follow);
  }

  /** Keep the sky and ground centred on the player. */
  update(playerZ: number): void {
    this.follow.position.z = playerZ;
  }

  dispose(): void {
    this.scene.remove(this.group, this.follow);
    for (const m of this.models) m.dispose();
    for (const d of this.disposables) d.dispose();
  }
}
