import { KITS } from '../kits';
import { SCENERY } from '../scenery';
import type { ModelPart, SportConfig } from '../types';
import { C, box, capsule, capsuleZ, cone, cyberCannon, cyl, glow, makeTiers, ring, sphere } from './parts';

/** Crosse held forward: shaft along Z, pocketed head at the front. */
const crosse = (shaft: string, head: string, mesh: string, extra: ModelPart[] = []): ModelPart[] => [
  capsuleZ(0.055, 1.0, shaft, [0, 0, -0.25]),
  { shape: 'torus', size: [0.26, 0.045], color: head, offset: [0, 0.18, -0.9], scale: [0.8, 1.3, 1], rotation: [-0.4, 0, 0] },
  box(0.34, 0.5, 0.03, mesh, [0, 0.16, -0.88], { rotation: [-0.4, 0, 0], noOutline: true }),
  ...extra,
];

export const lacrosse: SportConfig = {
  id: 'lacrosse',
  name: 'Lacrosse',
  icon: '🥍',
  sound: 'clack',
  kit: KITS['lacrosse'],
  scenery: SCENERY['lacrosse'],
  surface: 'turf',
  arena: {
    turf: '#36a85a', turfAlt: '#2f9850', lines: '#ffffff', walls: '#3a0ca3',
    stands: '#2b2d6b', sky: '#8ecae6', accent: '#7209b7', accent2: '#f72585',
  },
  tiers: makeTiers(
    [
      {
        projectileName: 'Soft Practice Ball', equipmentName: 'Plastic Stick', trail: 'none',
        projectile: { spin: 'tumble', parts: [sphere(0.22, '#ffd23f'), ring(0.215, 0.03, '#ff7a1a', [0, 0, 0])] },
        equipment: { parts: crosse('#ffffff', '#ff477e', '#ffe0ec') },
      },
      {
        projectileName: 'Standard Rubber Ball', equipmentName: 'Alloy Shaft', trail: 'none',
        projectile: { spin: 'tumble', parts: [sphere(0.22, '#ffffff')] },
        equipment: { parts: crosse(C.metal, '#ffffff', '#cfd8dc') },
      },
      {
        projectileName: 'Pro Shot Ball', equipmentName: 'Carbon Mesh Head', trail: 'wind', trailColor: '#ffe6cc',
        projectile: { spin: 'tumble', parts: [sphere(0.23, '#ff7a1a'), ring(0.225, 0.02, '#ffffff', [0, 0, 0])] },
        equipment: { parts: crosse(C.black, '#7209b7', '#20232e') },
      },
      {
        projectileName: 'Flaming Rip-Shot Ball', equipmentName: 'Dragon-Head Stick', trail: 'spark', trailColor: '#ff8a1f',
        projectile: { spin: 'tumble', parts: [sphere(0.25, '#ff4d1f', undefined, glow), ring(0.3, 0.04, C.gold, [0, 0, 0], glow)] },
        equipment: { parts: crosse('#2d6a4f', '#40916c', '#1b4332', [
          cone(0.07, 0.3, '#f1faee', [0.15, 0.62, -0.95], { rotation: [0, 0, -0.4] }),
          cone(0.07, 0.3, '#f1faee', [-0.15, 0.62, -0.95], { rotation: [0, 0, 0.4] }),
          sphere(0.06, '#ffd23f', [0.1, 0.4, -1.08], glow), sphere(0.06, '#ffd23f', [-0.1, 0.4, -1.08], glow),
        ]) },
      },
      {
        projectileName: 'Railgun Energy Sphere', equipmentName: 'Cyber-Crosse', trail: 'plasma', trailColor: '#00f0ff',
        projectile: {
          spin: 'tumble',
          parts: [
            sphere(0.27, C.cyan, undefined, glow),
            ring(0.36, 0.03, C.magenta, [0, 0, 0], { ...glow, rotation: [0.8, 0, 0] }),
            ring(0.36, 0.03, C.magenta, [0, 0, 0], { ...glow, rotation: [-0.8, 0, 0] }),
          ],
        },
        equipment: cyberCannon(C.cyan, '#f72585', [
          { shape: 'torus', size: [0.26, 0.045], color: C.cyan, offset: [0, 0.75, -0.4], scale: [0.8, 1.3, 1], emissive: true },
        ]),
      },
    ],
    [3, 4, 5, 6, 8],
    [32, 36, 42, 48, 54],
  ),
  obstacles: [
    {
      id: 'rebounder', name: 'Rebounder', hp: 20,
      model: { parts: [
        box(1.1, 1.1, 0.04, '#20232e', [0, 1.0, 0], { noOutline: true }),
        box(1.2, 0.1, 0.1, '#ff7a1a', [0, 1.6, 0]), box(1.2, 0.1, 0.1, '#ff7a1a', [0, 0.45, 0]),
        box(0.1, 1.3, 0.1, '#ff7a1a', [-0.6, 1.0, 0]), box(0.1, 1.3, 0.1, '#ff7a1a', [0.6, 1.0, 0]),
        box(0.1, 0.5, 0.1, '#ff7a1a', [-0.6, 0.2, 0.25]), box(0.1, 0.5, 0.1, '#ff7a1a', [0.6, 0.2, 0.25]),
      ] },
    },
    {
      id: 'practice-cone', name: 'Practice Cone', hp: 8,
      model: { parts: [cone(0.38, 0.85, '#f72585', [0, 0.47, 0]), box(0.85, 0.08, 0.85, '#f72585', [0, 0.04, 0])] },
    },
    {
      id: 'lacrosse-goal', name: 'Lacrosse Goal', hp: 45,
      model: { parts: [
        box(0.12, 1.8, 0.12, '#ff7a1a', [-1.0, 0.9, 0]), box(0.12, 1.8, 0.12, '#ff7a1a', [1.0, 0.9, 0]),
        box(2.12, 0.12, 0.12, '#ff7a1a', [0, 1.8, 0]),
        box(2.0, 1.7, 0.05, '#e0e0e0', [0, 0.88, 0.5], { noOutline: true }),
      ] },
    },
  ],
  boss: {
    name: 'Goalie Golem',
    hp: 1500,
    model: {
      outline: 0.05,
      parts: [
        box(1.5, 1.6, 1.0, '#6c757d', [0, 1.9, 0]),
        box(1.1, 0.8, 0.9, '#495057', [0, 0.7, 0]),
        sphere(0.5, '#6c757d', [0, 3.05, 0]),
        box(0.9, 0.35, 0.1, '#7209b7', [0, 3.05, -0.48]),
        sphere(0.1, C.cyan, [-0.2, 3.1, -0.55], glow), sphere(0.1, C.cyan, [0.2, 3.1, -0.55], glow),
        capsule(0.25, 0.9, '#6c757d', [-1.1, 2.0, 0], { rotation: [0, 0, 0.9] }),
        capsule(0.25, 0.9, '#6c757d', [1.1, 2.0, 0], { rotation: [0, 0, -0.9] }),
        { shape: 'torus', size: [0.9, 0.12], color: '#f72585', offset: [1.9, 2.7, -0.2], scale: [0.8, 1.3, 1] },
        box(1.3, 2.0, 0.06, '#ffd6e8', [1.9, 2.7, -0.2], { noOutline: true }),
        cyl(0.08, 0.08, 2.2, C.black, [1.9, 1.2, -0.2]),
      ],
    },
  },
};
