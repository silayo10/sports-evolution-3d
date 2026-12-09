import { KITS } from '../kits';
import { SCENERY } from '../scenery';
import type { ModelPart, ModelSpec, SportConfig } from '../types';
import { C, box, capsule, coneBack, coneFwd, cyberCannon, cyl, cylZ, glow, makeTiers, ring, sphere } from './parts';

/** Kicking tee + passing arm launcher: the ball sits on the tee and is fired forward. */
const tee = (color: string, arm: string, extra: ModelPart[] = []): ModelPart[] => [
  cylZ(0.14, 0.18, 0.8, arm, [0, -0.05, -0.2]),
  cyl(0.22, 0.12, 0.22, color, [0, 0.05, -0.75]),
  box(0.45, 0.35, 0.4, arm, [0, 0, 0.25]),
  ...extra,
];

/** Rugby ball: rounder ellipsoid than a football, with panel bands. */
const rball = (r: number, body: string, band: string, extra: ModelPart[] = []): ModelSpec => ({
  spin: 'spiral',
  parts: [
    sphere(r, body, undefined, { scale: [1, 1, 1.45] }),
    ring(r * 0.93, r * 0.09, band, [0, 0, r * 0.45]), ring(r * 0.93, r * 0.09, band, [0, 0, -r * 0.45]),
    ...extra,
  ],
});

export const rugby: SportConfig = {
  id: 'rugby',
  name: 'Rugby',
  icon: '🏉',
  sound: 'thud',
  kit: KITS['rugby'],
  scenery: SCENERY['rugby'],
  surface: 'grass',
  arena: {
    turf: '#4f9a3a', turfAlt: '#468c33', lines: '#ffffff', walls: '#1b1b1b',
    stands: '#333d29', sky: '#b5d6e8', accent: '#0b6e4f', accent2: '#ffbf00',
  },
  tiers: makeTiers(
    [
      {
        projectileName: 'Mini Foam Rugby Ball', equipmentName: 'Backyard Kick Tee', trail: 'none',
        projectile: rball(0.26, '#ff477e', '#ffffff'),
        equipment: { parts: tee('#ffd23f', '#39e639') },
      },
      {
        projectileName: 'Youth Trainer Ball', equipmentName: 'Youth Passing Arm', trail: 'none',
        projectile: rball(0.28, '#ffffff', '#2f7cff'),
        equipment: { parts: tee('#ff7a1a', '#2f7cff') },
      },
      {
        projectileName: 'Pro Match Leather Ball', equipmentName: 'Pro Kicking Boot', trail: 'wind', trailColor: '#f2f0e1',
        projectile: rball(0.3, '#f2e8cf', '#0b6e4f', [ring(0.27, 0.02, '#ffbf00', [0, 0, 0])]),
        equipment: { parts: tee('#ffbf00', '#0b6e4f', [box(0.48, 0.1, 0.9, C.black, [0, -0.25, -0.2])]) },
      },
      {
        projectileName: 'Heavy Rhino-Hide Impact Ball', equipmentName: 'Rhino-Hide Gauntlet', trail: 'spark', trailColor: '#ffbf00',
        projectile: rball(0.33, '#6b7280', '#3f4652', [
          coneFwd(0.1, 0.3, '#f1faee', [0, 0.1, -0.55]),
          sphere(0.05, '#3f4652', [0.25, 0.15, 0], { noOutline: true }), sphere(0.05, '#3f4652', [-0.25, 0.15, 0], { noOutline: true }),
        ]),
        equipment: { parts: tee('#6b7280', '#3f4652', [
          sphere(0.3, '#6b7280', [0, 0, 0.25], { scale: [1.2, 1, 1] }), coneFwd(0.08, 0.25, '#f1faee', [0, 0.25, 0.05]),
        ]) },
      },
      {
        projectileName: 'Rocket-Boosted Scrum Missile', equipmentName: 'Scrum Missile Launcher', trail: 'fire', trailColor: '#ff8a1f',
        projectile: rball(0.34, C.metal, C.red, [
          coneFwd(0.18, 0.3, C.red, [0, 0, -0.6]),
          box(0.6, 0.04, 0.2, C.gun, [0, 0, 0.45]), box(0.04, 0.6, 0.2, C.gun, [0, 0, 0.45]),
          coneBack(0.13, 0.25, C.gun, [0, 0, 0.6]),
          sphere(0.1, C.ember, [0, 0, 0.75], { ...glow, noOutline: true }),
        ]),
        equipment: cyberCannon(C.fire, '#ffbf00'),
      },
    ],
    [2.5, 3.5, 4.5, 5.5, 7],
    [28, 32, 38, 42, 48],
  ),
  obstacles: [
    {
      id: 'tackle-bag', name: 'Tackle Bag', hp: 20,
      model: { parts: [capsule(0.42, 1.0, '#0b6e4f', [0, 0.95, 0]), ring(0.43, 0.06, '#ffbf00', [0, 1.2, 0], { rotation: [Math.PI / 2, 0, 0] })] },
    },
    {
      id: 'corner-flag', name: 'Corner Flag', hp: 8,
      model: { parts: [
        cyl(0.05, 0.05, 1.5, '#ffffff', [0, 0.75, 0]), box(0.5, 0.35, 0.03, '#d62828', [0.27, 1.3, 0]),
        cyl(0.25, 0.3, 0.12, C.black, [0, 0.06, 0]),
      ] },
    },
    {
      id: 'scrum-machine', name: 'Scrum Machine', hp: 45,
      model: { parts: [
        box(2.4, 0.15, 1.4, C.gun, [0, 0.08, 0]),
        box(0.7, 0.9, 0.4, '#0b6e4f', [-0.8, 1.0, -0.4]), box(0.7, 0.9, 0.4, '#0b6e4f', [0, 1.0, -0.4]),
        box(0.7, 0.9, 0.4, '#0b6e4f', [0.8, 1.0, -0.4]),
        box(2.4, 0.12, 0.12, '#ffbf00', [0, 0.55, 0.3]),
      ] },
    },
  ],
  boss: {
    name: 'Scrum Titan',
    hp: 1500,
    model: {
      outline: 0.05,
      parts: [-1, 0, 1].flatMap((i): ModelPart[] => [
        box(1.5, 1.3, 1.6, '#0b6e4f', [i * 1.6, 1.35, 0], { rotation: [-0.25, 0, 0] }),
        sphere(0.45, C.skin, [i * 1.6, 1.6, -0.95]),
        box(0.5, 0.15, 0.45, '#ffbf00', [i * 1.6, 1.95, -0.95], { noOutline: true }),
        capsule(0.22, 0.6, '#ffffff', [i * 1.6 - 0.35, 0.45, 0.4]),
        capsule(0.22, 0.6, '#ffffff', [i * 1.6 + 0.35, 0.45, 0.4]),
      ]).concat([box(4.6, 0.25, 0.25, '#ffbf00', [0, 2.05, 0.1])]),
    },
  },
};
