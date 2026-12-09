import { KITS } from '../kits';
import { SCENERY } from '../scenery';
import type { ModelPart, SportConfig } from '../types';
import { C, HP, box, cone, cyberCannon, cyl, cylZ, glow, makeTiers, ring, sphere } from './parts';

/** Club held forward: long shaft, head at the front. */
const club = (shaft: string, head: ModelPart[], grip = C.black): ModelPart[] => [
  cylZ(0.04, 0.06, 1.2, shaft, [0, 0, -0.35]),
  cylZ(0.07, 0.07, 0.3, grip, [0, 0, 0.3]),
  ...head,
];

const dimples = (r: number, color: string): ModelPart[] =>
  [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, -1, 0], [0.7, 0.7, 0], [-0.7, 0.7, 0]].map(([x, y]) =>
    sphere(r * 0.18, color, [x * r * 0.92, y * r * 0.92, -r * 0.3], { noOutline: true }));

export const golf: SportConfig = {
  id: 'golf',
  name: 'Golf',
  icon: '⛳',
  sound: 'pock',
  kit: KITS['golf'],
  scenery: SCENERY['golf'],
  surface: 'grass',
  arena: {
    turf: '#7cc95a', turfAlt: '#6dbb4c', lines: '#f6f1d1', walls: '#2f6b2a',
    stands: '#3d7a35', sky: '#a8dcff', accent: '#2f9bff', accent2: '#ffd23f',
  },
  tiers: makeTiers(
    [
      {
        projectileName: 'Foam Practice Ball', equipmentName: 'Plastic Club', trail: 'none',
        projectile: { spin: 'tumble', parts: [sphere(0.22, '#ffe066'), ...dimples(0.22, '#e6c34d')] },
        equipment: { parts: club('#2f9bff', [box(0.3, 0.2, 0.22, '#2f9bff', [0, -0.08, -1.0])]) },
      },
      {
        projectileName: 'Range Ball', equipmentName: 'Iron', trail: 'none',
        projectile: { spin: 'tumble', parts: [sphere(0.22, '#ffffff'), ring(0.215, 0.04, '#d62828', [0, 0, 0]), ...dimples(0.22, '#dddddd')] },
        equipment: { parts: club(C.metal, [box(0.36, 0.26, 0.08, C.metal, [0, -0.08, -1.0], { rotation: [0.3, 0, 0] })]) },
      },
      {
        projectileName: 'Pro Tour Dimpled Ball', equipmentName: 'Titanium Driver', trail: 'wind', trailColor: '#ffffff',
        projectile: { spin: 'tumble', parts: [sphere(0.23, '#ffffff'), ...dimples(0.23, '#c9ced6'), ...dimples(0.23, '#c9ced6').map((p) => ({ ...p, offset: [-(p.offset![0]), p.offset![1], 0.05] as [number, number, number] }))] },
        equipment: { parts: club(C.black, [sphere(0.25, C.gun, [0, -0.05, -1.05], { scale: [1.3, 0.8, 1] }), box(0.4, 0.22, 0.04, C.metal, [0, -0.05, -1.3])]) },
      },
      {
        projectileName: 'Solid Gold Trophy Ball', equipmentName: 'Cyber-Driver', trail: 'spark', trailColor: '#ffd23f',
        projectile: { spin: 'tumble', parts: [sphere(0.25, C.gold), ring(0.245, 0.035, '#ffffff', [0, 0, 0]), ...dimples(0.25, '#e0b020')] },
        equipment: { parts: club(C.black, [
          sphere(0.27, C.black, [0, -0.05, -1.05], { scale: [1.3, 0.8, 1] }),
          box(0.42, 0.05, 0.05, C.cyan, [0, 0.12, -1.05], glow),
        ]) },
      },
      {
        projectileName: 'Laser-Guided Plasma Ball', equipmentName: 'Railgun Putter', trail: 'plasma', trailColor: '#00f0ff',
        projectile: {
          spin: 'tumble',
          parts: [
            sphere(0.27, C.cyan, undefined, glow),
            ring(0.36, 0.03, C.magenta, [0, 0, 0], glow),
            ring(0.36, 0.03, C.magenta, [0, 0, 0], { ...glow, rotation: [0, HP, 0] }),
          ],
        },
        equipment: cyberCannon(C.cyan, C.magenta, [
          box(0.06, 0.06, 1.4, C.metal, [0.28, 0.2, -0.6]), box(0.06, 0.06, 1.4, C.metal, [-0.28, 0.2, -0.6]),
          box(0.6, 0.12, 0.18, C.gun, [0, -0.2, -1.2]),
        ]),
      },
    ],
    [2, 2.5, 3, 4, 5],
    [38, 42, 48, 54, 60],
  ),
  obstacles: [
    {
      id: 'golf-bag', name: 'Golf Bag', hp: 20,
      model: { parts: [
        cyl(0.35, 0.4, 1.3, '#d62828', [0, 0.65, 0]), ring(0.36, 0.05, '#ffffff', [0, 0.9, 0], { rotation: [HP, 0, 0] }),
        cyl(0.04, 0.04, 0.6, C.metal, [-0.15, 1.5, 0]), cyl(0.04, 0.04, 0.5, C.metal, [0.12, 1.45, 0.1]),
        box(0.18, 0.1, 0.12, C.gun, [-0.15, 1.82, 0]), sphere(0.13, C.black, [0.12, 1.75, 0.1]),
      ] },
    },
    {
      id: 'tee-marker', name: 'Tee Marker', hp: 8,
      model: { parts: [
        box(0.9, 0.35, 0.5, '#2f6b2a', [0, 0.18, 0]), sphere(0.38, '#ffffff', [0, 0.65, 0]),
        cone(0.06, 0.25, '#ffd23f', [0, 1.05, 0], { rotation: [Math.PI, 0, 0] }),
      ] },
    },
    {
      id: 'golf-cart', name: 'Golf Cart', hp: 45,
      model: { parts: [
        box(2.0, 0.7, 1.1, '#ffffff', [0, 0.6, 0]), box(2.0, 0.08, 1.2, '#2f9bff', [0, 1.75, 0]),
        box(0.08, 0.9, 0.08, C.gun, [-0.9, 1.3, -0.5]), box(0.08, 0.9, 0.08, C.gun, [0.9, 1.3, -0.5]),
        box(0.08, 0.9, 0.08, C.gun, [-0.9, 1.3, 0.5]), box(0.08, 0.9, 0.08, C.gun, [0.9, 1.3, 0.5]),
        cyl(0.25, 0.25, 0.15, C.black, [-0.7, 0.25, -0.6], { rotation: [HP, 0, HP] }),
        cyl(0.25, 0.25, 0.15, C.black, [0.7, 0.25, -0.6], { rotation: [HP, 0, HP] }),
      ] },
    },
  ],
  boss: {
    name: 'Colossal Windmill',
    hp: 1500,
    model: {
      outline: 0.05,
      parts: [
        box(2.0, 2.6, 1.6, '#d62828', [0, 1.3, 0]),
        cone(1.6, 1.2, '#2d3142', [0, 3.2, 0], { rotation: [0, Math.PI / 4, 0] }),
        box(0.7, 1.0, 0.1, '#20232e', [0, 0.5, -0.82]),
        sphere(0.25, C.gold, [0, 2.6, -0.95]),
        box(0.4, 2.4, 0.08, '#f6f1d1', [0, 3.7, -1.05], { rotation: [0, 0, 0.4] }),
        box(0.4, 2.4, 0.08, '#f6f1d1', [0, 1.5, -1.05], { rotation: [0, 0, 0.4] }),
        box(2.4, 0.4, 0.08, '#f6f1d1', [1.05, 2.6, -1.05], { rotation: [0, 0, 0.4] }),
        box(2.4, 0.4, 0.08, '#f6f1d1', [-1.05, 2.6, -1.05], { rotation: [0, 0, 0.4] }),
        box(3.4, 0.25, 2.2, '#7cc95a', [0, 0.12, 0]),
      ],
    },
  },
};
