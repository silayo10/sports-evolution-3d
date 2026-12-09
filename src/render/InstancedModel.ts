import * as THREE from 'three';
import type { ModelSpec } from '../config/types';
import { ToonMaterials } from './ToonMaterials';
import { boxHullScale, outlineExtrudeMaterial, outlineScaleMaterial } from './Outline';
import { geometryFor, partMatrix } from './ModelBuilder';

/**
 * Draws many copies of one ModelSpec with GPU instancing: each part (and its outline)
 * is one InstancedMesh with the part transform baked into its geometry.
 * Draw calls = 2 × parts, no matter how many copies are on screen.
 */
export class InstancedModel {
  private readonly meshes: THREE.InstancedMesh[] = [];
  private readonly owned: THREE.BufferGeometry[] = [];

  /** `instanceScale` = typical uniform scale the instances are drawn at (keeps outline width constant). */
  constructor(
    private readonly scene: THREE.Scene,
    spec: ModelSpec,
    readonly capacity: number,
    instanceScale = 1,
  ) {
    const thickness = (spec.outline ?? 0.03) / instanceScale;
    for (const p of spec.parts) {
      const m = partMatrix(p);
      const geo = geometryFor(p, spec.lowPoly).clone().applyMatrix4(m);
      this.owned.push(geo);
      this.add(geo, ToonMaterials.get(p.color, p.emissive), 0);
      if (p.noOutline) continue;
      if (p.shape === 'box') {
        const s = boxHullScale(p.size[0], p.size[1], p.size[2], thickness);
        const hull = geometryFor(p, spec.lowPoly).clone().scale(s.x, s.y, s.z).applyMatrix4(m);
        this.owned.push(hull);
        this.add(hull, outlineScaleMaterial(), -1);
      } else {
        this.add(geo, outlineExtrudeMaterial(thickness), -1);
      }
    }
  }

  private add(geo: THREE.BufferGeometry, mat: THREE.Material, order: number): void {
    const mesh = new THREE.InstancedMesh(geo, mat, this.capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; // instances span the whole track
    mesh.renderOrder = order;
    mesh.count = 0;
    this.meshes.push(mesh);
    this.scene.add(mesh);
  }

  /** Cast shadows from the parts (never the outline hulls). */
  setShadow(on: boolean): void {
    for (const mesh of this.meshes) if (mesh.renderOrder === 0) mesh.castShadow = on;
  }

  setMatrixAt(i: number, m: THREE.Matrix4): void {
    for (const mesh of this.meshes) mesh.setMatrixAt(i, m);
  }

  /** Number of instances to draw; call after writing matrices. */
  commit(count: number): void {
    for (const mesh of this.meshes) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const mesh of this.meshes) {
      this.scene.remove(mesh);
      mesh.dispose();
    }
    for (const g of this.owned) g.dispose();
    this.meshes.length = 0;
  }
}
