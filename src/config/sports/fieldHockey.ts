import { KITS } from '../kits';
import { SCENERY } from '../scenery';
import type { ModelPart, SportConfig } from '../types';
import { C, box, capsule, capsuleZ, cone, cyberCannon, glow, makeTiers, ring, sphere } from './parts';

/** Field hockey stick: shaft forward, J-hook toe at the front. */
const fhStick = (shaft: string, head: string, grip: string, extra: ModelPart[] = []): ModelPart[] => [
  capsuleZ(0.055, 1.0, shaft, [0, 0, -0.25]),
  box(0.12, 0.13, 0.2, grip, [0, 0, 0.28]),
  { shape: 'torus', size: [0.13, 0.06], color: head, offset: [0.08, -0.12, -0.92], rotation: [0, Math.PI / 2, 0] },
  ...extra,
];

const holes = (r: number, color: string): ModelPart[] =>
  [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([x, y]) => sphere(r * 0.2, color, [x * r * 0.9, y * r * 0.9, -r * 0.3], { noOutline: true }));

export const fieldHockey: SportConfig = {
  id: 'field-hockey',
  name: 'Field Hockey',
  icon: '🏑',
  sound: 'clack',
  kit: KITS['field-hockey'],
  scenery: SCENERY['field-hockey'],
  surface: 'turf',
  arena: {
    turf: '#1f6fd1', turfAlt: '#1a63bd', lines: '#ffffff', walls: '#0b2545',
    stands: '#13315c', sky: '#8fd3ff', accent: '#ff006e', accent2: '#ffd23f',
  },
  tiers: makeTiers(
    [
      {
        projectileName: 'Hollow Plastic Ball', equipmentName: 'Wood Stick', trail: 'none',
        projectile: { spin: 'tumble', parts: [sphere(0.21, '#ffffff'), ...holes(0.21, '#9aa5b1')] },
        equipment: { parts: fhStick(C.wood, C.wood, C.black) },
      },
      {
        projectileName: 'Dimpled Turf Ball', equipmentName: 'Fiberglass Stick', trail: 'none',
        projectile: { spin: 'tumble', parts: [sphere(0.22, '#ff7a1a'), ...holes(0.22, '#d9620f')] },
        equipment: { parts: fhStick('#2f9bff', '#2f9bff', '#ffffff') },
      },
      {
        projectileName: 'Pro Match Ball', equipmentName: 'Carbon Stick', trail: 'wind', trailColor: '#e0f4ff',
        projectile: { spin: 'tumble', parts: [sphere(0.23, '#ffffff'), ...holes(0.23, '#c9ced6'), ring(0.225, 0.02, '#ff006e', [0, 0, 0])] },
        equipment: { parts: fhStick(C.black, '#ff006e', '#ff006e') },
      },
      {
        projectileName: 'Shockwave Turf Ball', equipmentName: 'Titanium Stick', trail: 'spark', trailColor: '#ffd23f',
        projectile: { spin: 'tumble', parts: [sphere(0.25, '#ffd23f'), ring(0.32, 0.035, C.cyan, [0, 0, 0], glow), ring(0.4, 0.02, C.cyan, [0, 0, 0.1], glow)] },
        equipment: { parts: fhStick(C.metal, C.metal, C.cyan, [ring(0.07, 0.025, C.cyan, [0, 0, -0.5], glow)]) },
      },
      {
        projectileName: 'Plasma-Core Orb', equipmentName: 'Laser Stick', trail: 'plasma', trailColor: '#ff006e',
        projectile: {
          spin: 'tumble',
          parts: [
            sphere(0.27, C.magenta, undefined, glow),
            ring(0.36, 0.03, C.cyan, [0, 0, 0], { ...glow, rotation: [0.6, 0.6, 0] }),
            ring(0.36, 0.03, C.gold, [0, 0, 0], { ...glow, rotation: [-0.6, 0.6, 0] }),
          ],
        },
        equipment: cyberCannon(C.magenta, C.cyan, [
          { shape: 'torus', size: [0.14, 0.05], color: C.magenta, offset: [0, -0.35, -1.0], rotation: [0, Math.PI / 2, 0], emissive: true },
        ]),
      },
    ],
    [3.5, 4.5, 5.5, 6.5, 8],
    [32, 36, 42, 46, 52],
  ),
  obstacles: [
    {
      id: 'training-dummy', name: 'Training Dummy', hp: 20,
      model: { parts: [
        box(0.8, 1.5, 0.12, '#ffd23f', [0, 0.95, 0]), sphere(0.22, '#ffd23f', [0, 1.9, 0]),
        box(0.12, 0.25, 0.6, C.gun, [-0.3, 0.12, 0]), box(0.12, 0.25, 0.6, C.gun, [0.3, 0.12, 0]),
      ] },
    },
    {
      id: 'turf-cone', name: 'Turf Cone', hp: 8,
      model: { parts: [cone(0.36, 0.8, '#ff006e', [0, 0.45, 0]), box(0.8, 0.08, 0.8, '#ff006e', [0, 0.04, 0])] },
    },
    {
      id: 'brick-wall', name: 'Brick Wall', hp: 45,
      model: { parts: [
        box(2.4, 1.4, 0.5, '#b5442b', [0, 0.7, 0]),
        box(2.42, 0.05, 0.52, '#e8d8c3', [0, 0.47, 0], { noOutline: true }),
        box(2.42, 0.05, 0.52, '#e8d8c3', [0, 0.94, 0], { noOutline: true }),
        box(0.05, 0.45, 0.52, '#e8d8c3', [-0.4, 0.24, 0], { noOutline: true }),
        box(0.05, 0.45, 0.52, '#e8d8c3', [0.6, 0.71, 0], { noOutline: true }),
        box(0.05, 0.45, 0.52, '#e8d8c3', [-0.2, 1.18, 0], { noOutline: true }),
      ] },
    },
  ],
  boss: {
    name: 'Padded Keeper Giant',
    hp: 1500,
    model: {
      outline: 0.05,
      parts: [
        box(1.6, 1.4, 1.1, '#ff006e', [0, 2.0, 0], { scale: [1, 1, 1] }),
        sphere(0.5, '#20232e', [0, 3.05, 0]),
        box(0.7, 0.5, 0.1, '#ffd23f', [0, 3.0, -0.48]),
        box(0.8, 1.5, 0.7, '#ffffff', [-0.55, 0.75, -0.1]), box(0.8, 1.5, 0.7, '#ffffff', [0.55, 0.75, -0.1]),
        box(0.82, 0.15, 0.72, '#ff006e', [-0.55, 0.9, -0.1], { noOutline: true }),
        box(0.82, 0.15, 0.72, '#ff006e', [0.55, 0.9, -0.1], { noOutline: true }),
        capsule(0.24, 0.8, '#ff006e', [-1.25, 2.1, 0], { rotation: [0, 0, 1.1] }),
        capsule(0.24, 0.8, '#ff006e', [1.25, 2.1, 0], { rotation: [0, 0, -1.1] }),
        box(0.7, 0.9, 0.5, '#ffffff', [-1.9, 2.4, -0.1]), box(0.7, 0.9, 0.5, '#ffffff', [1.9, 2.4, -0.1]),
      ],
    },
  },
};
