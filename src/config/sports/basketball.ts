import { KITS } from '../kits';
import { SCENERY } from '../scenery';
import type { ModelPart, SportConfig } from '../types';
import { C, HP, box, capsule, cyberCannon, cyl, cylZ, glow, makeTiers, ring, ringFlat, ringSide, sphere } from './parts';

/** Hoop launcher motif: backboard + rim the ball fires through. */
const hoop = (board: string, rim: string, square: string, extra: ModelPart[] = []): ModelPart[] => [
  box(0.8, 0.55, 0.08, board, [0, 0.35, 0.1]),
  box(0.3, 0.22, 0.02, square, [0, 0.3, 0.05], { noOutline: true }),
  ringFlat(0.24, 0.04, rim, [0, 0.12, -0.2]),
  cylZ(0.13, 0.15, 0.7, C.gun, [0, -0.1, -0.2]),
  ...extra,
];

const bball = (r: number, body: string, seam: string, extra: ModelPart[] = []) => ({
  spin: 'tumble' as const,
  parts: [sphere(r, body), ring(r * 0.99, r * 0.06, seam), ringSide(r * 0.99, r * 0.06, seam), ringFlat(r * 0.99, r * 0.06, seam), ...extra],
});

export const basketball: SportConfig = {
  id: 'basketball',
  name: 'Basketball',
  icon: '🏀',
  sound: 'bounce',
  kit: KITS['basketball'],
  scenery: SCENERY['basketball'],
  surface: 'court',
  arena: {
    turf: '#d9a066', turfAlt: '#cf9558', lines: '#ffffff', walls: '#3b1f5c',
    stands: '#2a1745', sky: '#2b2350', accent: '#ff7a1a', accent2: '#7b2cbf',
  },
  tiers: makeTiers(
    [
      {
        projectileName: 'Mini Rubber Arcade Ball', equipmentName: 'Arcade Hoop Launcher', trail: 'none',
        projectile: bball(0.24, '#ff8c42', C.black),
        equipment: { parts: hoop('#ffffff', '#ff3b3b', '#ff3b3b') },
      },
      {
        projectileName: 'Streetball', equipmentName: 'Street Hoop Arm', trail: 'none',
        projectile: bball(0.27, '#e2611f', C.black),
        equipment: { parts: hoop('#bfbfbf', '#ff7a1a', '#2d3142', [capsule(0.12, 0.5, C.skin, [0.35, -0.05, 0.1])]) },
      },
      {
        projectileName: 'Indoor Leather Pro Ball', equipmentName: 'Glass Backboard Launcher', trail: 'wind', trailColor: '#ffe0b3',
        projectile: bball(0.3, '#c8551b', '#1b1b1b'),
        equipment: { parts: hoop('#bfe6ff', '#ff5a1f', '#ffffff', [box(0.9, 0.06, 0.1, '#ffffff', [0, 0.64, 0.1])]) },
      },
      {
        projectileName: 'Neon Rim-Rocker Ball', equipmentName: 'Neon Rim Rocker', trail: 'spark', trailColor: '#ff2bd6',
        projectile: bball(0.31, '#ff7a1a', C.cyan, [ring(0.3, 0.025, C.cyan, [0, 0, 0], glow)]),
        equipment: { parts: hoop(C.black, C.magenta, C.cyan, [ringFlat(0.26, 0.03, C.magenta, [0, 0.12, -0.2], glow)]) },
      },
      {
        projectileName: 'Supernova Dunk Orb', equipmentName: 'Supernova Slam Cannon', trail: 'plasma', trailColor: '#ff2bd6',
        projectile: {
          spin: 'tumble',
          parts: [
            sphere(0.32, '#fff3a0', undefined, glow),
            ring(0.42, 0.04, C.magenta, [0, 0, 0], { ...glow, rotation: [0.6, 0, 0] }),
            ring(0.42, 0.04, C.cyan, [0, 0, 0], { ...glow, rotation: [-0.6, HP, 0] }),
          ],
        },
        equipment: cyberCannon(C.gold, C.magenta, [
          box(0.85, 0.5, 0.06, C.gun, [0, 0.65, 0.25]), ringFlat(0.22, 0.04, C.gold, [0, 0.4, -0.15], glow),
        ]),
      },
    ],
    [2.5, 3, 4, 5, 6],
    [26, 30, 34, 38, 44],
  ),
  obstacles: [
    {
      id: 'defender-dummy', name: 'Defender Dummy', hp: 20,
      model: { parts: [
        capsule(0.38, 1.1, '#7b2cbf', [0, 1.0, 0]), sphere(0.28, C.skin, [0, 2.0, 0]),
        box(0.16, 0.7, 0.16, '#7b2cbf', [-0.5, 1.9, 0]), box(0.16, 0.7, 0.16, '#7b2cbf', [0.5, 1.9, 0]),
        cyl(0.5, 0.55, 0.15, C.black, [0, 0.08, 0]),
      ] },
    },
    {
      id: 'ball-cart', name: 'Ball Cart', hp: 8,
      model: { parts: [
        box(1.0, 0.5, 0.5, C.gun, [0, 0.45, 0]),
        sphere(0.2, '#e2611f', [-0.3, 0.85, 0]), sphere(0.2, '#e2611f', [0.05, 0.85, 0]), sphere(0.2, '#e2611f', [0.35, 0.85, 0]),
        cyl(0.08, 0.08, 0.1, C.black, [-0.4, 0.08, 0], { rotation: [0, 0, HP] }), cyl(0.08, 0.08, 0.1, C.black, [0.4, 0.08, 0], { rotation: [0, 0, HP] }),
      ] },
    },
    {
      id: 'hoop-stand', name: 'Hoop Stand', hp: 45,
      model: { parts: [
        box(2.2, 0.35, 1.0, '#3b1f5c', [0, 0.18, 0]),
        box(0.18, 2.2, 0.18, C.gun, [0, 1.4, 0.2]),
        box(1.8, 1.1, 0.12, '#ffffff', [0, 2.4, 0]),
        ringFlat(0.3, 0.05, '#ff5a1f', [0, 2.0, -0.35]),
      ] },
    },
  ],
  boss: {
    name: 'Seven-Foot Tower Center',
    hp: 1500,
    model: {
      outline: 0.05,
      parts: [
        box(1.3, 1.6, 0.8, '#7b2cbf', [0, 2.3, 0]),
        box(1.2, 0.9, 0.75, '#ffd23f', [0, 1.2, 0]),
        capsule(0.24, 1.1, C.skin, [-0.35, 0.6, 0]), capsule(0.24, 1.1, C.skin, [0.35, 0.6, 0]),
        sphere(0.45, C.skin, [0, 3.5, 0]),
        box(0.9, 0.12, 0.5, '#ff7a1a', [0, 3.75, 0]),
        capsule(0.2, 1.2, C.skin, [-1.15, 3.4, 0], { rotation: [0, 0, 0.6] }),
        capsule(0.2, 1.2, C.skin, [1.15, 3.4, 0], { rotation: [0, 0, -0.6] }),
        sphere(0.3, C.skin, [-1.6, 4.05, 0]), sphere(0.3, C.skin, [1.6, 4.05, 0]),
      ],
    },
  },
};
