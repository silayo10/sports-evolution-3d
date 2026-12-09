import { KITS } from '../kits';
import { SCENERY } from '../scenery';
import type { ModelPart, SportConfig } from '../types';
import { C, HP, box, capsule, capsuleZ, cone, cyberCannon, cyl, glow, makeTiers, ring, ringSide, sphere } from './parts';

/** Racket held up front: handle back, head ring facing forward with strings. */
const racket = (frame: string, strings: string, handle: string, extra: ModelPart[] = []): ModelPart[] => [
  capsuleZ(0.06, 0.55, handle, [0, -0.1, 0.05]),
  { shape: 'torus', size: [0.34, 0.05], color: frame, offset: [0, 0.05, -0.55], scale: [0.85, 1.15, 1] },
  box(0.5, 0.7, 0.02, strings, [0, 0.05, -0.55], { noOutline: true }),
  ...extra,
];

const tball = (r: number, felt: string, seam: string, extra: ModelPart[] = []) => ({
  spin: 'tumble' as const,
  parts: [sphere(r, felt), ring(r * 0.99, r * 0.08, seam, [0, 0, 0], { rotation: [0.5, 0, 0] }), ringSide(r * 0.99, r * 0.08, seam, [0, 0, 0], { rotation: [0, HP, 0.5] }), ...extra],
});

export const tennis: SportConfig = {
  id: 'tennis',
  name: 'Tennis',
  icon: '🎾',
  sound: 'pock',
  kit: KITS['tennis'],
  scenery: SCENERY['tennis'],
  surface: 'clay',
  arena: {
    turf: '#d2693c', turfAlt: '#c45f34', lines: '#ffffff', walls: '#1b5e3c',
    stands: '#22543d', sky: '#9fd8ff', accent: '#ffffff', accent2: '#9fdc2a',
  },
  tiers: makeTiers(
    [
      {
        projectileName: 'Oversized Foam Trainer Ball', equipmentName: 'Junior Racket', trail: 'none',
        projectile: tball(0.32, '#c8f04a', '#ffffff'),
        equipment: { parts: racket('#ff477e', '#f2f2f2', '#2f9bff') },
      },
      {
        projectileName: 'Practice Felt Ball', equipmentName: 'Alloy Racket', trail: 'none',
        projectile: tball(0.24, '#dfff4f', '#ffffff'),
        equipment: { parts: racket(C.metal, '#ffffff', C.black) },
      },
      {
        projectileName: 'Pro Tour Yellow Ball', equipmentName: 'Carbon Racket', trail: 'wind', trailColor: '#f4ffc2',
        projectile: tball(0.25, '#e6ff2e', '#ffffff'),
        equipment: { parts: racket(C.black, '#ffd23f', '#d62828', [box(0.12, 0.12, 0.05, '#d62828', [0, 0.45, -0.55])]) },
      },
      {
        projectileName: 'Electric Ace Ball', equipmentName: 'Volt Racket', trail: 'spark', trailColor: '#00f0ff',
        projectile: tball(0.27, '#e6ff2e', C.cyan, [ring(0.3, 0.025, C.cyan, [0, 0, 0], glow)]),
        equipment: { parts: racket('#2d3142', C.cyan, '#ffd23f', [box(0.5, 0.7, 0.02, C.cyan, [0, 0.05, -0.56], { ...glow, noOutline: true })]) },
      },
      {
        projectileName: 'Hyper-Sonic Plasma Ball', equipmentName: 'Laser Racket', trail: 'plasma', trailColor: '#b6ff00',
        projectile: {
          spin: 'tumble',
          parts: [
            sphere(0.29, '#b6ff00', undefined, glow),
            ring(0.4, 0.03, C.magenta, [0, 0, 0], { ...glow, rotation: [0.7, 0, 0] }),
            ring(0.4, 0.03, C.cyan, [0, 0, 0], { ...glow, rotation: [-0.7, 0, 0] }),
          ],
        },
        equipment: cyberCannon(C.magenta, '#b6ff00', [
          { shape: 'torus', size: [0.34, 0.05], color: C.magenta, offset: [0, 0.75, -0.3], scale: [0.85, 1.15, 1], emissive: true },
          box(0.5, 0.7, 0.02, '#b6ff00', [0, 0.75, -0.3], { ...glow, noOutline: true }),
        ]),
      },
    ],
    [3.5, 4.5, 5.5, 7, 9],
    [34, 38, 44, 50, 56],
  ),
  obstacles: [
    {
      id: 'ball-hopper', name: 'Ball Hopper', hp: 20,
      model: { parts: [
        box(0.8, 0.6, 0.8, C.gun, [0, 1.1, 0]),
        sphere(0.14, '#dfff4f', [-0.2, 1.48, 0]), sphere(0.14, '#dfff4f', [0.15, 1.5, 0.1]), sphere(0.14, '#dfff4f', [0, 1.52, -0.18]),
        box(0.08, 0.85, 0.08, C.metal, [-0.35, 0.42, 0]), box(0.08, 0.85, 0.08, C.metal, [0.35, 0.42, 0]),
      ] },
    },
    {
      id: 'court-cone', name: 'Court Cone', hp: 8,
      model: { parts: [cone(0.35, 0.8, '#9fdc2a', [0, 0.45, 0]), box(0.8, 0.08, 0.8, '#9fdc2a', [0, 0.04, 0])] },
    },
    {
      id: 'net-section', name: 'Net Section', hp: 45,
      model: { parts: [
        cyl(0.08, 0.08, 1.2, C.metal, [-1.2, 0.6, 0]), cyl(0.08, 0.08, 1.2, C.metal, [1.2, 0.6, 0]),
        box(2.3, 0.8, 0.04, '#20232e', [0, 0.7, 0], { noOutline: true }),
        box(2.4, 0.12, 0.08, '#ffffff', [0, 1.12, 0]),
      ] },
    },
  ],
  boss: {
    name: 'Titan Net',
    hp: 1500,
    model: {
      outline: 0.05,
      parts: [
        cyl(0.22, 0.22, 3.2, C.metal, [-3.0, 1.6, 0]), cyl(0.22, 0.22, 3.2, C.metal, [3.0, 1.6, 0]),
        box(5.8, 2.4, 0.12, '#20232e', [0, 1.7, 0]),
        box(6.1, 0.35, 0.25, '#ffffff', [0, 2.95, 0]),
        sphere(0.5, '#ffffff', [-0.9, 2.1, -0.2]), sphere(0.5, '#ffffff', [0.9, 2.1, -0.2]),
        sphere(0.22, '#20232e', [-0.85, 2.05, -0.62]), sphere(0.22, '#20232e', [0.95, 2.05, -0.62]),
        box(1.6, 0.2, 0.1, '#ff477e', [0, 1.2, -0.12]),
        capsule(0.15, 0.6, '#9fdc2a', [-2.0, 3.4, 0], { rotation: [0, 0, 0.6] }),
        capsule(0.15, 0.6, '#9fdc2a', [2.0, 3.4, 0], { rotation: [0, 0, -0.6] }),
      ],
    },
  },
};
