import { KITS } from '../kits';
import { SCENERY } from '../scenery';
import type { ModelPart, SportConfig } from '../types';
import { C, HP, box, capsule, cone, cyl, cylZ, glow, makeTiers, ring, seamBall, sphere } from './parts';

/** Bat held like a cannon: fat barrel forward, knob at the back. */
const bat = (color: string, grip: string, len = 1.2, extra: ModelPart[] = []): ModelPart[] => [
  cylZ(0.18, 0.07, len, color, [0, 0, -len / 2 + 0.25]),
  sphere(0.1, grip, [0, 0, 0.3]),
  ring(0.085, 0.035, grip, [0, 0, 0.12]),
  ...extra,
];

export const baseball: SportConfig = {
  id: 'baseball',
  name: 'Baseball',
  icon: '⚾',
  sound: 'crack',
  kit: KITS['baseball'],
  scenery: SCENERY['baseball'],
  surface: 'grass',
  arena: {
    turf: '#4caf50', turfAlt: '#43a047', lines: '#ffffff', walls: '#1e4d2b',
    stands: '#24365e', sky: '#8fd0ff', accent: '#1e3a8a', accent2: '#d62828',
  },
  tiers: makeTiers(
    [
      {
        projectileName: 'Wiffle Ball', equipmentName: 'Plastic Bat', trail: 'none',
        projectile: {
          spin: 'tumble',
          parts: [
            sphere(0.26, '#f5f5f5'),
            sphere(0.07, '#9aa5b1', [0, 0.2, -0.13], { noOutline: true }),
            sphere(0.07, '#9aa5b1', [0.2, 0, -0.13], { noOutline: true }),
            sphere(0.07, '#9aa5b1', [-0.2, 0, -0.13], { noOutline: true }),
          ],
        },
        equipment: { parts: bat('#ffd23f', '#d62828') },
      },
      {
        projectileName: 'Little League Ball', equipmentName: 'Wood Bat', trail: 'none',
        projectile: seamBall(0.27, '#ffffff', '#d62828'),
        equipment: { parts: bat(C.wood, C.black) },
      },
      {
        projectileName: 'Corked Ball', equipmentName: 'Alloy Bat', trail: 'wind', trailColor: '#e0f4ff',
        projectile: seamBall(0.28, '#e8d3b0', '#c1121f', 'tumble', [ring(0.2, 0.05, '#8b5a2b', [0, 0, 0])]),
        equipment: { parts: bat('#9aa5b1', '#2f7cff', 1.25, [ring(0.16, 0.03, '#2f7cff', [0, 0, -0.55])]) },
      },
      {
        projectileName: 'Pro Hardball', equipmentName: 'Carbon Composite Bat', trail: 'spark', trailColor: '#ffffff',
        projectile: seamBall(0.3, '#ffffff', '#e00000', 'tumble', [
          ring(0.29, 0.02, '#ff6b6b', [0, 0, 0.06]), ring(0.29, 0.02, '#ff6b6b', [0, 0, -0.06]),
        ]),
        equipment: { parts: bat(C.black, '#ff7a1a', 1.3, [
          ring(0.16, 0.035, '#ff7a1a', [0, 0, -0.45]), ring(0.15, 0.035, '#ff7a1a', [0, 0, -0.75]),
        ]) },
      },
      {
        projectileName: 'Flaming Meteor Ball', equipmentName: 'Plasma Slugger', trail: 'fire', trailColor: '#ff8a1f',
        projectile: {
          spin: 'tumble',
          parts: [
            sphere(0.34, '#ff5a1f', undefined, glow),
            sphere(0.13, '#3a2a20', [0.24, 0.12, 0]),
            sphere(0.11, '#3a2a20', [-0.2, -0.18, 0.1]),
            sphere(0.12, '#3a2a20', [0, 0.25, 0.15]),
            ring(0.33, 0.05, C.gold, [0, 0, 0], glow),
          ],
        },
        equipment: { parts: bat(C.gun, C.cyan, 1.35, [
          ring(0.17, 0.04, C.cyan, [0, 0, -0.35], glow), ring(0.16, 0.04, C.magenta, [0, 0, -0.65], glow),
          cylZ(0.12, 0.12, 0.3, C.cyan, [0, 0, -1.0], glow),
        ]) },
      },
    ],
    [3, 4, 5, 6, 8],
    [32, 36, 42, 46, 52],
  ),
  obstacles: [
    {
      id: 'pitching-machine', name: 'Pitching Machine', hp: 20,
      model: { parts: [
        box(0.9, 0.6, 0.7, '#ffd23f', [0, 1.1, 0]),
        cyl(0.35, 0.35, 0.15, C.black, [0, 1.15, -0.4], { rotation: [HP, 0, 0] }),
        box(0.12, 0.85, 0.12, C.gun, [-0.3, 0.42, 0.2]), box(0.12, 0.85, 0.12, C.gun, [0.3, 0.42, 0.2]),
        box(0.12, 0.85, 0.12, C.gun, [0, 0.42, -0.25]),
      ] },
    },
    {
      id: 'ball-bucket', name: 'Ball Bucket', hp: 8,
      model: { parts: [
        cyl(0.42, 0.34, 0.75, '#ff7a1a', [0, 0.38, 0]),
        sphere(0.16, '#ffffff', [-0.15, 0.82, 0]), sphere(0.16, '#ffffff', [0.16, 0.82, 0.05]), sphere(0.16, '#ffffff', [0, 0.9, -0.12]),
      ] },
    },
    {
      id: 'batting-cage', name: 'Batting Cage Wall', hp: 45,
      model: { parts: [
        box(2.4, 1.7, 0.12, '#2f6b2a', [0, 0.95, 0]),
        box(0.14, 2, 0.14, C.gun, [-1.2, 1, 0]), box(0.14, 2, 0.14, C.gun, [1.2, 1, 0]),
        box(2.5, 0.14, 0.14, C.gun, [0, 1.95, 0]),
      ] },
    },
  ],
  boss: {
    name: 'Mega Catcher',
    hp: 1500,
    model: {
      outline: 0.05,
      parts: [
        box(1.6, 1.4, 1.0, '#1e3a8a', [0, 1.4, 0]),
        box(1.2, 1.1, 0.25, C.black, [0, 1.45, -0.55]),
        sphere(0.55, '#1e3a8a', [0, 2.5, 0]),
        box(0.8, 0.6, 0.12, '#c0c0c0', [0, 2.45, -0.5]),
        box(0.6, 0.9, 0.6, C.black, [-0.65, 0.45, 0]), box(0.6, 0.9, 0.6, C.black, [0.65, 0.45, 0]),
        capsule(0.22, 0.8, '#1e3a8a', [-1.05, 1.5, -0.2], { rotation: [0, 0, 1.1] }),
        sphere(0.85, C.leather, [-1.75, 1.75, -0.45], { scale: [1, 1.1, 0.55] }),
        ring(0.45, 0.08, '#5a2d0c', [-1.75, 1.75, -0.92]),
        capsule(0.22, 0.6, '#1e3a8a', [1.0, 1.3, -0.2], { rotation: [0, 0, -0.8] }),
        cone(0.25, 0.4, '#d62828', [0, 3.15, 0]),
      ],
    },
  },
};
