import { KITS } from '../kits';
import { SCENERY } from '../scenery';
import type { ModelPart, SportConfig } from '../types';
import { C, HP, box, capsule, capsuleZ, cone, coneBack, coneFwd, cyberCannon, cyl, glow, makeTiers, ringFlat, sphere } from './parts';

/** Stick held forward: shaft along Z, blade at the front low. */
const stick = (shaft: string, blade: string, tape: string, extra: ModelPart[] = []): ModelPart[] => [
  capsuleZ(0.06, 1.1, shaft, [0, 0, -0.3]),
  box(0.45, 0.16, 0.08, blade, [0.12, -0.12, -0.95], { rotation: [0, 0.35, 0] }),
  box(0.3, 0.17, 0.09, tape, [0.15, -0.12, -0.96], { rotation: [0, 0.35, 0], noOutline: true }),
  ...extra,
];

const puck = (body: string, extra: ModelPart[] = []) => ({
  spin: 'flat' as const,
  parts: [cyl(0.28, 0.28, 0.14, body), ...extra],
});

export const iceHockey: SportConfig = {
  id: 'ice-hockey',
  name: 'Ice Hockey',
  icon: '🏒',
  sound: 'clack',
  kit: KITS['ice-hockey'],
  scenery: SCENERY['ice-hockey'],
  surface: 'ice',
  arena: {
    turf: '#e8f6ff', turfAlt: '#d6eefc', lines: '#d62828', walls: '#ffffff',
    stands: '#22314f', sky: '#1f2a44', accent: '#d62828', accent2: '#1f3a93',
  },
  tiers: makeTiers(
    [
      {
        projectileName: 'Foam Street Puck', equipmentName: 'Wood Stick', trail: 'none',
        projectile: puck('#ff7a1a'),
        equipment: { parts: stick(C.wood, C.wood, '#ffffff') },
      },
      {
        projectileName: 'Standard Vulcanized Puck', equipmentName: 'Curved Wood Stick', trail: 'none',
        projectile: puck('#20232e', [ringFlat(0.28, 0.02, '#4a5568', [0, 0, 0])]),
        equipment: { parts: stick('#a8743f', '#a8743f', C.black) },
      },
      {
        projectileName: 'Weighted Pro Puck', equipmentName: 'Composite Stick', trail: 'wind', trailColor: '#e0f4ff',
        projectile: puck('#20232e', [ringFlat(0.285, 0.03, '#d62828', [0, 0, 0])]),
        equipment: { parts: stick(C.gun, C.black, '#ffffff', [box(0.13, 0.13, 0.2, '#ffffff', [0, 0, 0.15], { noOutline: true })]) },
      },
      {
        projectileName: 'Cryo-Freeze Puck', equipmentName: 'Titanium Stick', trail: 'spark', trailColor: '#bff4ff',
        projectile: puck('#bff4ff', [
          cone(0.08, 0.3, '#ffffff', [0.2, 0.15, 0], glow), cone(0.08, 0.3, '#ffffff', [-0.2, 0.15, 0], glow),
          cone(0.08, 0.3, '#ffffff', [0, 0.15, 0.2], glow),
        ]),
        equipment: { parts: stick(C.metal, '#bff4ff', C.cyan, [box(0.45, 0.04, 0.08, C.cyan, [0.12, -0.02, -0.95], { ...glow, rotation: [0, 0.35, 0] })]) },
      },
      {
        projectileName: 'Rocket-Thruster Slapshot Puck', equipmentName: 'Plasma Blade Stick', trail: 'fire', trailColor: '#ff8a1f',
        projectile: {
          spin: 'none',
          parts: [
            cyl(0.3, 0.3, 0.16, '#20232e'),
            coneFwd(0.12, 0.25, C.red, [0, 0, -0.35]),
            coneBack(0.1, 0.28, C.gun, [0.14, 0, 0.32]), coneBack(0.1, 0.28, C.gun, [-0.14, 0, 0.32]),
            sphere(0.08, C.ember, [0.14, 0, 0.48], { ...glow, noOutline: true }),
            sphere(0.08, C.ember, [-0.14, 0, 0.48], { ...glow, noOutline: true }),
          ],
        },
        equipment: cyberCannon(C.cyan, C.fire, [
          box(0.5, 0.18, 0.1, C.cyan, [0.1, -0.35, -1.0], { ...glow, rotation: [0, 0.35, 0] }),
        ]),
      },
    ],
    [3, 4, 5, 6, 8],
    [34, 38, 44, 50, 56],
  ),
  obstacles: [
    {
      id: 'goalie-pads', name: 'Training Goalie Pads', hp: 20,
      model: { parts: [
        box(0.42, 1.3, 0.3, '#ffffff', [-0.24, 0.65, 0]), box(0.42, 1.3, 0.3, '#ffffff', [0.24, 0.65, 0]),
        box(0.44, 0.12, 0.32, '#d62828', [-0.24, 0.9, 0], { noOutline: true }), box(0.44, 0.12, 0.32, '#d62828', [0.24, 0.9, 0], { noOutline: true }),
      ] },
    },
    {
      id: 'practice-cone', name: 'Practice Cone', hp: 8,
      model: { parts: [cone(0.38, 0.85, '#d62828', [0, 0.47, 0]), box(0.85, 0.08, 0.85, '#d62828', [0, 0.04, 0])] },
    },
    {
      id: 'dasher-board', name: 'Dasher Board', hp: 45,
      model: { parts: [
        box(2.4, 1.0, 0.2, '#ffffff', [0, 0.5, 0]), box(2.42, 0.18, 0.22, '#ffd23f', [0, 0.1, 0]),
        box(2.3, 0.8, 0.05, '#bfe6ff', [0, 1.4, 0]),
      ] },
    },
  ],
  boss: {
    name: 'Mega Zamboni',
    hp: 1500,
    model: {
      outline: 0.05,
      parts: [
        box(3.4, 1.6, 2.4, '#ffffff', [0, 1.1, 0]),
        box(3.42, 0.35, 2.42, '#1f3a93', [0, 0.55, 0]),
        box(1.2, 0.9, 0.9, '#d62828', [0, 2.35, 0.4]),
        sphere(0.35, C.skin, [0, 3.0, 0.4]),
        cyl(0.4, 0.4, 3.0, C.gun, [0, 0.4, -1.3], { rotation: [0, 0, HP] }),
        box(0.5, 0.5, 0.1, '#ffd23f', [-1.0, 1.4, -1.22]), box(0.5, 0.5, 0.1, '#ffd23f', [1.0, 1.4, -1.22]),
        cyl(0.4, 0.4, 0.3, C.black, [-1.75, 0.4, 0.6], { rotation: [0, 0, HP] }),
        cyl(0.4, 0.4, 0.3, C.black, [1.75, 0.4, 0.6], { rotation: [0, 0, HP] }),
        capsule(0.1, 0.5, '#d62828', [-0.45, 2.4, -0.1], { rotation: [0.6, 0, 0] }),
      ],
    },
  },
};
