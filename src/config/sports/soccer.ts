import { KITS } from '../kits';
import { SCENERY } from '../scenery';
import type { ModelPart, SportConfig } from '../types';
import { C, HP, box, capsule, cone, coneBack, cyberCannon, glow, makeTiers, ring, ringFlat, ringSide, sphere } from './parts';

/** Striker boot launcher: the ball is kicked off the toe. */
const boot = (body: string, sole: string, stripe: string, extra: ModelPart[] = []): ModelPart[] => [
  box(0.42, 0.4, 0.75, body, [0, 0, -0.1]),
  sphere(0.24, body, [0, -0.06, -0.55], { scale: [0.9, 0.75, 1.2] }),
  box(0.46, 0.1, 1.05, sole, [0, -0.24, -0.25]),
  box(0.44, 0.06, 0.12, stripe, [0, 0.05, -0.05], { noOutline: true }),
  box(0.44, 0.06, 0.12, stripe, [0, 0.05, 0.15], { noOutline: true }),
  ...extra,
];

/** Black/white patch ball. */
const patches = (r: number, color: string): ModelPart[] =>
  [[0, 1, 0], [0.95, 0.3, 0], [-0.95, 0.3, 0], [0.6, -0.8, 0], [-0.6, -0.8, 0], [0, 0, -1]].map(([x, y, z]) =>
    sphere(r * 0.32, color, [x * r * 0.78, y * r * 0.78, z * r * 0.78], { noOutline: true }));

export const soccer: SportConfig = {
  id: 'soccer',
  name: 'Soccer',
  icon: '⚽',
  sound: 'thud',
  kit: KITS['soccer'],
  scenery: SCENERY['soccer'],
  surface: 'pitch',
  arena: {
    turf: '#2e9e4a', turfAlt: '#278a40', lines: '#ffffff', walls: '#14213d',
    stands: '#263a63', sky: '#87cefa', accent: '#1f6feb', accent2: '#ffffff',
  },
  tiers: makeTiers(
    [
      {
        projectileName: 'Lightweight Beach Ball', equipmentName: 'Foam Cleat Launcher', trail: 'none',
        projectile: {
          spin: 'wobble',
          parts: [
            sphere(0.32, '#ffffff'),
            ring(0.32, 0.07, '#ff3b3b', [0, 0, 0]), ringSide(0.32, 0.07, '#2f9bff', [0, 0, 0]),
            ringFlat(0.32, 0.07, '#ffd23f', [0, 0, 0]),
          ],
        },
        equipment: { parts: boot('#39e639', '#ff7a1a', '#ffffff') },
      },
      {
        projectileName: 'Youth Training Ball', equipmentName: 'Youth Striker Boot', trail: 'none',
        projectile: { spin: 'tumble', parts: [sphere(0.28, '#ffffff'), ...patches(0.28, '#20232e')] },
        equipment: { parts: boot('#2f7cff', '#ffffff', '#ffffff') },
      },
      {
        projectileName: 'Pro Match Hex Ball', equipmentName: 'Pro Striker Boot', trail: 'wind', trailColor: '#e0f4ff',
        projectile: { spin: 'tumble', parts: [sphere(0.3, '#ffffff'), ...patches(0.3, '#1f6feb'), ring(0.3, 0.02, '#20232e', [0, 0, 0])] },
        equipment: { parts: boot('#d62828', '#20232e', '#ffffff', [
          cone(0.05, 0.12, '#ffffff', [0.12, -0.33, -0.45], { rotation: [Math.PI, 0, 0] }),
          cone(0.05, 0.12, '#ffffff', [-0.12, -0.33, -0.45], { rotation: [Math.PI, 0, 0] }),
        ]) },
      },
      {
        projectileName: 'Golden Striker Ball', equipmentName: 'Golden Boot Launcher', trail: 'spark', trailColor: '#ffd23f',
        projectile: { spin: 'tumble', parts: [sphere(0.31, C.gold), ...patches(0.31, '#ffffff')] },
        equipment: { parts: boot(C.gold, '#20232e', '#ffffff', [ring(0.25, 0.04, '#ffffff', [0, 0.25, 0.05], { rotation: [HP, 0, 0] })]) },
      },
      {
        projectileName: 'Supersonic Fireball', equipmentName: 'Rocket Cleat Cannon', trail: 'fire', trailColor: '#ff8a1f',
        projectile: {
          spin: 'tumble',
          parts: [
            sphere(0.33, '#ff5a1f', undefined, glow),
            ...patches(0.33, C.gold).map((p) => ({ ...p, emissive: true })),
            coneBack(0.2, 0.5, C.ember, [0, 0, 0.45], glow),
          ],
        },
        equipment: cyberCannon(C.fire, C.cyan, [
          ...boot(C.gun, C.black, C.cyan).map((p) => ({ ...p, offset: [p.offset![0], p.offset![1] - 0.45, p.offset![2]] as [number, number, number] })),
          coneBack(0.12, 0.25, C.fire, [0, -0.45, 0.4], glow),
        ]),
      },
    ],
    [3, 4, 5, 6, 7],
    [30, 34, 40, 44, 50],
  ),
  obstacles: [
    {
      id: 'free-kick-mannequin', name: 'Free-Kick Mannequin', hp: 20,
      model: { parts: [
        capsule(0.32, 1.1, '#ffd23f', [0, 1.0, 0]), sphere(0.25, '#ffd23f', [0, 1.95, 0]),
        box(0.12, 0.8, 0.12, C.gun, [-0.2, 0.3, 0]), box(0.12, 0.8, 0.12, C.gun, [0.2, 0.3, 0]),
      ] },
    },
    {
      id: 'training-cone', name: 'Training Cone', hp: 8,
      model: { parts: [cone(0.4, 0.9, '#ff7a1a', [0, 0.5, 0]), box(0.9, 0.08, 0.9, '#ff7a1a', [0, 0.04, 0])] },
    },
    {
      id: 'mini-goal', name: 'Mini Goal', hp: 45,
      model: { parts: [
        box(0.12, 1.3, 0.12, '#ffffff', [-1.15, 0.65, 0]), box(0.12, 1.3, 0.12, '#ffffff', [1.15, 0.65, 0]),
        box(2.42, 0.12, 0.12, '#ffffff', [0, 1.3, 0]),
        box(2.2, 1.2, 0.05, '#cfd8dc', [0, 0.65, 0.45], { noOutline: true }),
      ] },
    },
  ],
  boss: {
    name: 'Giant Goalie',
    hp: 1500,
    model: {
      outline: 0.05,
      parts: [
        box(1.3, 1.4, 0.8, '#39e639', [0, 2.0, 0]),
        box(1.2, 0.6, 0.75, C.black, [0, 1.05, 0]),
        capsule(0.24, 0.8, C.black, [-0.4, 0.45, 0], { rotation: [0, 0, 0.3] }),
        capsule(0.24, 0.8, C.black, [0.4, 0.45, 0], { rotation: [0, 0, -0.3] }),
        sphere(0.42, C.skin, [0, 3.05, 0]),
        capsule(0.2, 1.1, '#39e639', [-1.25, 2.4, 0], { rotation: [0, 0, 1.2] }),
        capsule(0.2, 1.1, '#39e639', [1.25, 2.4, 0], { rotation: [0, 0, -1.2] }),
        sphere(0.42, '#ffffff', [-2.05, 2.75, 0], { scale: [1, 1.2, 0.6] }),
        sphere(0.42, '#ffffff', [2.05, 2.75, 0], { scale: [1, 1.2, 0.6] }),
        box(1.0, 0.08, 0.1, '#20232e', [0, 2.3, -0.42], { noOutline: true }),
      ],
    },
  },
};
