import { KITS } from '../kits';
import { SCENERY } from '../scenery';
import type { ModelPart, ModelSpec, SportConfig } from '../types';
import { C, HP, box, capsule, cyberCannon, cyl, glow, makeTiers, ring, ringFlat, ringSide, sphere } from './parts';

/** Forearm-pad launcher: two padded forearms with the ball bumped forward off them. */
const pads = (pad: string, band: string, extra: ModelPart[] = []): ModelPart[] => [
  capsule(0.13, 0.7, C.skin, [0.13, 0, -0.35], { rotation: [HP, 0, 0] }),
  capsule(0.13, 0.7, C.skin, [-0.13, 0, -0.35], { rotation: [HP, 0, 0] }),
  box(0.55, 0.24, 0.4, pad, [0, 0, -0.35]),
  box(0.57, 0.08, 0.1, band, [0, 0.12, -0.5], { noOutline: true }),
  ...extra,
];

/** Panel ball: three crossing bands. */
const vball = (r: number, body: string, a: string, b: string, c: string): ModelSpec => ({
  spin: 'tumble',
  parts: [sphere(r, body), ring(r * 0.97, r * 0.16, a), ringSide(r * 0.97, r * 0.16, b), ringFlat(r * 0.97, r * 0.16, c)],
});

export const volleyball: SportConfig = {
  id: 'volleyball',
  name: 'Volleyball',
  icon: '🏐',
  sound: 'bounce',
  kit: KITS['volleyball'],
  scenery: SCENERY['volleyball'],
  surface: 'sand',
  arena: {
    turf: '#f2d16b', turfAlt: '#e8c55a', lines: '#1d4ed8', walls: '#0077b6',
    stands: '#f4a261', sky: '#7fdcff', accent: '#ff477e', accent2: '#00b4d8',
  },
  tiers: makeTiers(
    [
      {
        projectileName: 'Beach Foam Trainer Ball', equipmentName: 'Beach Bump Pads', trail: 'none',
        projectile: vball(0.31, '#ffffff', '#ff477e', '#ffd23f', '#00b4d8'),
        equipment: { parts: pads('#ffd23f', '#ff477e') },
      },
      {
        projectileName: 'School Gym Ball', equipmentName: 'Gym Serve Sleeves', trail: 'none',
        projectile: vball(0.3, '#ffffff', '#dfe3e8', '#dfe3e8', '#dfe3e8'),
        equipment: { parts: pads('#ffffff', '#2f7cff') },
      },
      {
        projectileName: 'Pro Indoor Tri-Color Ball', equipmentName: 'Pro Spike Sleeve', trail: 'wind', trailColor: '#e0f4ff',
        projectile: vball(0.3, '#ffffff', '#1d4ed8', '#ffd23f', '#1d4ed8'),
        equipment: { parts: pads('#1d4ed8', '#ffd23f') },
      },
      {
        projectileName: 'Spike-Charge Thunder Ball', equipmentName: 'Thunder Spike Gauntlet', trail: 'spark', trailColor: '#ffd23f',
        projectile: {
          spin: 'tumble',
          parts: [
            sphere(0.31, '#ffd23f'),
            box(0.08, 0.3, 0.05, C.cyan, [0.12, 0.12, -0.3], { ...glow, rotation: [0, 0, 0.5] }),
            box(0.08, 0.3, 0.05, C.cyan, [-0.05, -0.08, -0.3], { ...glow, rotation: [0, 0, -0.5] }),
            ring(0.36, 0.025, C.cyan, [0, 0, 0], glow),
          ],
        },
        equipment: { parts: pads('#2d3142', C.cyan, [box(0.57, 0.06, 0.4, C.cyan, [0, 0.15, -0.35], glow)]) },
      },
      {
        projectileName: 'Meteor Slam Orb', equipmentName: 'Meteor Slam Cannon', trail: 'fire', trailColor: '#ff8a1f',
        projectile: {
          spin: 'tumble',
          parts: [
            sphere(0.34, '#ff6a1f', undefined, glow),
            sphere(0.12, '#4a2c1a', [0.25, 0.12, -0.05]), sphere(0.1, '#4a2c1a', [-0.22, -0.15, 0.05]),
            sphere(0.11, '#4a2c1a', [0.02, 0.27, 0.12]), sphere(0.09, '#4a2c1a', [-0.1, 0.05, -0.3]),
          ],
        },
        equipment: cyberCannon(C.fire, C.gold, pads(C.gun, C.fire).map((p) => ({ ...p, offset: [p.offset![0], p.offset![1] - 0.4, p.offset![2]] as [number, number, number] }))),
      },
    ],
    [2.5, 3.5, 4.5, 5.5, 7],
    [26, 30, 36, 40, 46],
  ),
  obstacles: [
    {
      id: 'training-pole', name: 'Training Pole', hp: 20,
      model: { parts: [
        cyl(0.12, 0.12, 2.0, '#ff477e', [0, 1.0, 0]),
        box(0.9, 0.5, 0.12, '#00b4d8', [0, 1.75, 0]), cyl(0.45, 0.5, 0.15, C.black, [0, 0.08, 0]),
      ] },
    },
    {
      id: 'ball-cart', name: 'Ball Cart', hp: 8,
      model: { parts: [
        box(0.9, 0.45, 0.6, C.metal, [0, 0.4, 0]),
        sphere(0.2, '#ffffff', [-0.25, 0.78, 0]), sphere(0.2, '#ffd23f', [0.2, 0.78, 0]), sphere(0.2, '#ffffff', [0, 0.85, -0.15]),
      ] },
    },
    {
      id: 'net-barrier', name: 'Net Barrier', hp: 45,
      model: { parts: [
        cyl(0.07, 0.07, 1.9, C.metal, [-1.2, 0.95, 0]), cyl(0.07, 0.07, 1.9, C.metal, [1.2, 0.95, 0]),
        box(2.3, 0.8, 0.04, '#20232e', [0, 1.4, 0], { noOutline: true }),
        box(2.4, 0.12, 0.08, '#ffffff', [0, 1.82, 0]),
      ] },
    },
  ],
  boss: {
    name: 'Triple-Block Titans',
    hp: 1500,
    model: {
      outline: 0.05,
      parts: [
        box(6.0, 1.0, 0.08, '#20232e', [0, 1.6, 0]),
        box(6.2, 0.18, 0.15, '#ffffff', [0, 2.15, 0]),
        cyl(0.12, 0.12, 2.4, C.metal, [-3.1, 1.2, 0]), cyl(0.12, 0.12, 2.4, C.metal, [3.1, 1.2, 0]),
        ...[-1.9, 0, 1.9].flatMap((x): ModelPart[] => [
          box(1.0, 1.4, 0.6, '#ff477e', [x, 1.0, 0.6]),
          sphere(0.38, C.skin, [x, 2.0, 0.6]),
          capsule(0.16, 1.0, C.skin, [x - 0.3, 2.9, 0.3]), capsule(0.16, 1.0, C.skin, [x + 0.3, 2.9, 0.3]),
          sphere(0.22, C.skin, [x - 0.3, 3.55, 0.3], { scale: [1, 1.2, 0.6] }), sphere(0.22, C.skin, [x + 0.3, 3.55, 0.3], { scale: [1, 1.2, 0.6] }),
        ]),
      ],
    },
  },
};
