import { KITS } from '../kits';
import { SCENERY } from '../scenery';
import type { SportConfig } from '../types';

const HALF_PI = Math.PI / 2;

/** World 1 — flagship sport. */
export const football: SportConfig = {
  id: 'football',
  name: 'Football',
  icon: '🏈',
  sound: 'thud',
  kit: KITS['football'],
  scenery: SCENERY['football'],
  surface: 'turf',
  arena: {
    turf: '#3fae4a',
    turfAlt: '#369c40',
    lines: '#ffffff',
    walls: '#1b2a4a',
    stands: '#2b3b63',
    sky: '#7ec8ff',
    accent: '#ff3b3b',
    accent2: '#ffd23f',
  },
  tiers: [
    // ── Tier 1 ─────────────────────────────────────────────
    {
      projectileName: 'Nerf Foam Football',
      equipmentName: 'Backyard Foam Launcher',
      fireRate: 3,
      damage: 1,
      projectileSpeed: 30,
      trail: 'none',
      projectile: {
        spin: 'wobble',
        parts: [
          { shape: 'sphere', size: [0.28], color: '#ff7a1a', scale: [1, 1, 1.6] },
          { shape: 'torus', size: [0.25, 0.04], color: '#39e639', offset: [0, 0, 0.2], noOutline: true },
          { shape: 'torus', size: [0.25, 0.04], color: '#39e639', offset: [0, 0, -0.2], noOutline: true },
        ],
      },
      equipment: {
        parts: [
          { shape: 'box', size: [0.4, 0.35, 0.6], color: '#39e639' },
          { shape: 'cylinder', size: [0.16, 0.2, 0.7], color: '#ff7a1a', offset: [0, 0.05, -0.55], rotation: [HALF_PI, 0, 0] },
          { shape: 'box', size: [0.12, 0.35, 0.14], color: '#2a2a2a', offset: [0, -0.3, 0.1] },
        ],
      },
    },
    // ── Tier 2 ─────────────────────────────────────────────
    {
      projectileName: 'Junior Leather Football',
      equipmentName: 'Youth Practice Arm',
      fireRate: 4,
      damage: 2,
      projectileSpeed: 34,
      trail: 'none',
      projectile: {
        spin: 'spiral',
        parts: [
          { shape: 'sphere', size: [0.3], color: '#8b4a1f', scale: [1, 1, 1.7] },
          { shape: 'box', size: [0.05, 0.03, 0.3], color: '#ffffff', offset: [0, 0.29, 0], noOutline: true },
          { shape: 'torus', size: [0.2, 0.03], color: '#ffffff', offset: [0, 0, 0.34], noOutline: true },
          { shape: 'torus', size: [0.2, 0.03], color: '#ffffff', offset: [0, 0, -0.34], noOutline: true },
        ],
      },
      equipment: {
        parts: [
          { shape: 'capsule', size: [0.15, 0.6], color: '#d9a066', rotation: [HALF_PI, 0, 0], offset: [0, 0, -0.2] },
          { shape: 'cylinder', size: [0.19, 0.19, 0.3], color: '#3355cc', rotation: [HALF_PI, 0, 0], offset: [0, 0, 0.05] },
          { shape: 'sphere', size: [0.2], color: '#8b4a1f', offset: [0, 0.05, -0.65] },
        ],
      },
    },
    // ── Tier 3 ─────────────────────────────────────────────
    {
      projectileName: 'Vortex Whistling Football',
      equipmentName: 'High-Velocity Spiral Launcher',
      fireRate: 5,
      damage: 4,
      projectileSpeed: 40,
      trail: 'wind',
      trailColor: '#bff4ff',
      projectile: {
        spin: 'spiral',
        parts: [
          { shape: 'sphere', size: [0.26], color: '#2f7cff', scale: [0.85, 0.85, 2.2] },
          { shape: 'torus', size: [0.19, 0.035], color: '#ffd23f', offset: [0, 0, -0.25], noOutline: true },
          { shape: 'cone', size: [0.14, 0.3], color: '#ffd23f', offset: [0, 0, 0.62], rotation: [-HALF_PI, 0, 0] },
          { shape: 'box', size: [0.5, 0.04, 0.2], color: '#ffd23f', offset: [0, 0, 0.55] },
          { shape: 'box', size: [0.04, 0.5, 0.2], color: '#ffd23f', offset: [0, 0, 0.55] },
        ],
      },
      equipment: {
        parts: [
          { shape: 'cylinder', size: [0.22, 0.26, 1.1], color: '#2f7cff', rotation: [HALF_PI, 0, 0], offset: [0, 0, -0.4] },
          { shape: 'torus', size: [0.27, 0.05], color: '#ffd23f', offset: [0, 0, -0.85] },
          { shape: 'torus', size: [0.29, 0.05], color: '#ffd23f', offset: [0, 0, -0.45] },
          { shape: 'box', size: [0.45, 0.4, 0.5], color: '#1b2a4a', offset: [0, -0.05, 0.25] },
          { shape: 'sphere', size: [0.1], color: '#bff4ff', offset: [0, 0.28, 0.25], emissive: true },
        ],
      },
    },
    // ── Tier 4 ─────────────────────────────────────────────
    {
      projectileName: 'Official Pro Football',
      equipmentName: 'Pro Quarterback Rig',
      fireRate: 6,
      damage: 7,
      projectileSpeed: 44,
      trail: 'spark',
      trailColor: '#ffffff',
      projectile: {
        spin: 'spiral',
        parts: [
          { shape: 'sphere', size: [0.34], color: '#7a3b12', scale: [1, 1, 1.75] },
          { shape: 'torus', size: [0.24, 0.035], color: '#ffffff', offset: [0, 0, 0.4], noOutline: true },
          { shape: 'torus', size: [0.24, 0.035], color: '#ffffff', offset: [0, 0, -0.4], noOutline: true },
          { shape: 'box', size: [0.05, 0.03, 0.36], color: '#ffffff', offset: [0, 0.33, 0], noOutline: true },
          { shape: 'box', size: [0.16, 0.03, 0.03], color: '#ffffff', offset: [0, 0.335, -0.1], noOutline: true },
          { shape: 'box', size: [0.16, 0.03, 0.03], color: '#ffffff', offset: [0, 0.335, 0.1], noOutline: true },
        ],
      },
      equipment: {
        parts: [
          { shape: 'box', size: [0.7, 0.25, 0.5], color: '#ff3b3b', offset: [0, 0.2, 0.15] },
          { shape: 'capsule', size: [0.16, 0.7], color: '#f2f2f2', rotation: [HALF_PI, 0, 0], offset: [0, 0, -0.35] },
          { shape: 'torus', size: [0.18, 0.05], color: '#ffd23f', offset: [0, 0, -0.55] },
          { shape: 'sphere', size: [0.22], color: '#7a3b12', offset: [0, 0.05, -0.85] },
        ],
      },
    },
    // ── Tier 5 ─────────────────────────────────────────────
    {
      projectileName: 'Jet-Powered Rocket Football',
      equipmentName: 'Cyber-Gridiron Cannon',
      fireRate: 8,
      damage: 12,
      projectileSpeed: 50,
      trail: 'fire',
      trailColor: '#ff8a1f',
      aoeRadius: 2.5,
      projectile: {
        spin: 'spiral',
        parts: [
          { shape: 'sphere', size: [0.36], color: '#b8c4d6', scale: [1, 1, 1.8] },
          { shape: 'cone', size: [0.2, 0.35], color: '#ff3b3b', offset: [0, 0, -0.68], rotation: [-HALF_PI, 0, 0] },
          { shape: 'torus', size: [0.3, 0.05], color: '#ff3b3b', offset: [0, 0, -0.2], noOutline: true },
          { shape: 'cone', size: [0.12, 0.3], color: '#4a5568', offset: [0.14, 0, 0.62], rotation: [-HALF_PI, 0, 0] },
          { shape: 'cone', size: [0.12, 0.3], color: '#4a5568', offset: [-0.14, 0, 0.62], rotation: [-HALF_PI, 0, 0] },
          { shape: 'sphere', size: [0.1], color: '#ffb02e', offset: [0.14, 0, 0.8], emissive: true, noOutline: true },
          { shape: 'sphere', size: [0.1], color: '#ffb02e', offset: [-0.14, 0, 0.8], emissive: true, noOutline: true },
        ],
      },
      equipment: {
        parts: [
          { shape: 'box', size: [0.75, 0.5, 0.8], color: '#20232e', offset: [0, 0, 0.15] },
          { shape: 'cylinder', size: [0.13, 0.15, 1.1], color: '#4a5568', rotation: [HALF_PI, 0, 0], offset: [0.2, 0.05, -0.6] },
          { shape: 'cylinder', size: [0.13, 0.15, 1.1], color: '#4a5568', rotation: [HALF_PI, 0, 0], offset: [-0.2, 0.05, -0.6] },
          { shape: 'torus', size: [0.15, 0.04], color: '#00f0ff', offset: [0.2, 0.05, -1.12], emissive: true, noOutline: true },
          { shape: 'torus', size: [0.15, 0.04], color: '#ff2bd6', offset: [-0.2, 0.05, -1.12], emissive: true, noOutline: true },
          { shape: 'box', size: [0.5, 0.08, 0.5], color: '#00f0ff', offset: [0, 0.28, 0.15], emissive: true },
        ],
      },
    },
  ],
  obstacles: [
    {
      id: 'tackling-dummy',
      name: 'Tackling Dummy',
      hp: 20,
      model: {
        parts: [
          { shape: 'capsule', size: [0.45, 1.2], color: '#ff3b3b', offset: [0, 1.05, 0] },
          { shape: 'torus', size: [0.46, 0.06], color: '#ffffff', offset: [0, 1.2, 0], rotation: [HALF_PI, 0, 0], noOutline: true },
          { shape: 'cylinder', size: [0.55, 0.6, 0.2], color: '#20232e', offset: [0, 0.1, 0] },
        ],
      },
    },
    {
      id: 'training-cone',
      name: 'Training Cone',
      hp: 8,
      model: {
        parts: [
          { shape: 'cone', size: [0.45, 1.0], color: '#ff7a1a', offset: [0, 0.55, 0] },
          { shape: 'box', size: [1.0, 0.1, 1.0], color: '#ff7a1a', offset: [0, 0.05, 0] },
          { shape: 'torus', size: [0.27, 0.05], color: '#ffffff', offset: [0, 0.6, 0], rotation: [HALF_PI, 0, 0], noOutline: true },
        ],
      },
    },
    {
      id: 'blocking-sled',
      name: 'Blocking Sled',
      hp: 45,
      model: {
        parts: [
          { shape: 'box', size: [2.4, 0.15, 1.2], color: '#4a5568', offset: [0, 0.08, 0] },
          { shape: 'box', size: [0.9, 1.3, 0.5], color: '#ffd23f', offset: [-0.6, 0.9, 0] },
          { shape: 'box', size: [0.9, 1.3, 0.5], color: '#ffd23f', offset: [0.6, 0.9, 0] },
        ],
      },
    },
  ],
  boss: {
    name: '5-Man Defensive Line Wall',
    hp: 1500,
    model: {
      outline: 0.06,
      parts: [-2, -1, 0, 1, 2].flatMap((i) => [
        { shape: 'box' as const, size: [1.3, 1.6, 1.0], color: '#7b2cbf', offset: [i * 1.4, 1.2, 0] as [number, number, number] },
        { shape: 'sphere' as const, size: [0.45], color: '#c0c0c0', offset: [i * 1.4, 2.35, 0] as [number, number, number] },
        { shape: 'box' as const, size: [0.5, 0.8, 0.5], color: '#20232e', offset: [i * 1.4 - 0.3, 0.4, 0] as [number, number, number] },
        { shape: 'box' as const, size: [0.5, 0.8, 0.5], color: '#20232e', offset: [i * 1.4 + 0.3, 0.4, 0] as [number, number, number] },
      ]),
    },
  },
};
