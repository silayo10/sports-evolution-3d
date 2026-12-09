import * as THREE from 'three';

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();
const T = new THREE.Vector3();
const E = new THREE.Vector3();
const dir = new THREE.Vector3();
const n = new THREE.Vector3();
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const q = new THREE.Quaternion();
const qb = new THREE.Quaternion();
const qp = new THREE.Quaternion();

/** Turn `bone` (in world space) so its direction `from` points along `to`, keeping the parent untouched. */
function aim(bone: THREE.Bone, from: THREE.Vector3, to: THREE.Vector3): void {
  q.setFromUnitVectors(from.normalize(), to.normalize());
  bone.getWorldQuaternion(qb);
  (bone.parent ?? bone).getWorldQuaternion(qp);
  bone.quaternion.copy(qp.invert().multiply(q.multiply(qb)));
  bone.updateMatrixWorld(true);
}

/**
 * Two-bone arm IK (upper arm → forearm → hand), applied on top of whatever the animation mixer posed.
 * `target` and `pole` are world space; the elbow bends toward `pole`. `weight` blends from the animated hand
 * position (0) to the target (1). Lengths come from the current pose, so it works for any body build.
 */
export function solveArm(
  upper: THREE.Bone, lower: THREE.Bone, hand: THREE.Bone, target: THREE.Vector3, pole: THREE.Vector3, weight: number,
): void {
  if (weight <= 0) return;
  upper.getWorldPosition(A);
  lower.getWorldPosition(B);
  hand.getWorldPosition(C);
  T.lerpVectors(C, target, Math.min(1, weight));
  const l1 = A.distanceTo(B);
  const l2 = B.distanceTo(C);
  dir.subVectors(T, A);
  const d = THREE.MathUtils.clamp(dir.length(), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.999);
  dir.normalize();
  const a = (l1 * l1 + d * d - l2 * l2) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  n.copy(pole).addScaledVector(dir, -pole.dot(dir));
  if (n.lengthSq() < 1e-6) n.set(0, -1, 0);
  n.normalize();
  E.copy(A).addScaledVector(dir, a).addScaledVector(n, h);
  aim(upper, v1.subVectors(B, A), v2.subVectors(E, A));
  lower.getWorldPosition(B);
  hand.getWorldPosition(C);
  T.copy(A).addScaledVector(dir, d);
  aim(lower, v1.subVectors(C, B), v2.subVectors(T, B));
}
