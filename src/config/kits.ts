import type { KitConfig, ModelPart } from './types';

/**
 * Sport athletes. Gear offsets are from the bone's rest position in athlete space (Y up, front = −Z, metres).
 * The skeleton rests in a T-pose (arms out along ±X), so hand/forearm gear is placed relative to that pose.
 */
const HP = Math.PI / 2;
const s = (r: number, color: string, offset: [number, number, number], x: Partial<ModelPart> = {}): ModelPart =>
  ({ shape: 'sphere', size: [r], color, offset, ...x });
const b = (w: number, h: number, d: number, color: string, offset: [number, number, number], x: Partial<ModelPart> = {}): ModelPart =>
  ({ shape: 'box', size: [w, h, d], color, offset, ...x });
const ring = (r: number, t: number, color: string, offset: [number, number, number], rotation: [number, number, number] = [HP, 0, 0]): ModelPart =>
  ({ shape: 'torus', size: [r, t], color, offset, rotation, noOutline: true });

const helmet = (shell: string, mask: string, cage = false): KitConfig['gear'][number] => ({
  bone: 'Head',
  parts: [
    s(0.16, shell, [0, 0.1, 0.01], { scale: [1, 1.02, 1.12] }),
    b(0.2, 0.03, 0.03, mask, [0, 0.05, -0.15], { noOutline: true }),
    b(0.2, 0.03, 0.03, mask, [0, 0.0, -0.15], { noOutline: true }),
    ...(cage ? [b(0.03, 0.12, 0.03, mask, [0, 0.03, -0.16], { noOutline: true })] : []),
  ],
});
const gloves = (color: string): KitConfig['gear'] => [
  { bone: 'hand_l', parts: [s(0.06, color, [0.05, 0, 0], { scale: [1.4, 0.7, 1] })] },
  { bone: 'hand_r', parts: [s(0.06, color, [-0.05, 0, 0], { scale: [1.4, 0.7, 1] })] },
];
const wristbands = (color: string): KitConfig['gear'] => [
  { bone: 'hand_l', parts: [ring(0.045, 0.02, color, [-0.02, 0, 0], [0, HP, 0])] },
  { bone: 'hand_r', parts: [ring(0.045, 0.02, color, [0.02, 0, 0], [0, HP, 0])] },
];
const shinGuards = (color: string): KitConfig['gear'] => [
  { bone: 'calf_l', parts: [b(0.09, 0.2, 0.04, color, [0, -0.18, -0.06])] },
  { bone: 'calf_r', parts: [b(0.09, 0.2, 0.04, color, [0, -0.18, -0.06])] },
];
const kneePads = (color: string): KitConfig['gear'] => [
  { bone: 'calf_l', parts: [s(0.07, color, [0, -0.02, -0.05], { scale: [1, 1, 0.7] })] },
  { bone: 'calf_r', parts: [s(0.07, color, [0, -0.02, -0.05], { scale: [1, 1, 0.7] })] },
];
const headband = (color: string): KitConfig['gear'][number] => ({
  bone: 'Head', parts: [ring(0.105, 0.02, color, [0, 0.1, 0])],
});
const cap = (crown: string, brim: string): KitConfig['gear'][number] => ({
  bone: 'Head',
  parts: [
    s(0.12, crown, [0, 0.14, 0.01], { scale: [1, 0.75, 1.08] }),
    b(0.16, 0.015, 0.11, brim, [0, 0.12, -0.13]),
  ],
});

export const KITS: Record<string, KitConfig> = {
  football: {
    body: 'm', build: { width: 1.12, height: 1.02 }, hair: 'buzzed', hairColor: '#2b1d14', skin: 'dark', hideHair: true, shorts: 'pants', pattern: 'stripes',
    socks: '#ffffff', shoes: '#20232e', throwStyle: 'overhand', hold: 'ball',
    gear: [
      helmet('#d62828', '#c0c0c0'),
      ...gloves('#20232e'),
    ],
  },
  baseball: {
    body: 'm', build: { width: 1.02, height: 1.0 }, hair: 'simpleparted', hairColor: '#5a3a22', skin: 'light', hideHair: true, shorts: 'pants', pattern: 'pinstripes',
    socks: '#1e3a8a', shoes: '#20232e', throwStyle: 'swing',
    gear: [cap('#1e3a8a', '#1e3a8a'), ...gloves('#f2f2f2')],
  },
  basketball: {
    body: 'm', build: { width: 0.96, height: 1.08 }, hair: 'buzzed', hairColor: '#1b1410', skin: 'dark', shorts: 'long', pattern: 'solid',
    socks: '#ffffff', shoes: '#ff7a1a', throwStyle: 'shot', hold: 'ball', arc: 1.3,
    gear: [headband('#ffffff'), ...wristbands('#ffffff')],
  },
  golf: {
    body: 'f', build: { width: 0.97, height: 1.0 }, hair: 'buns', hairColor: '#d9b26a', skin: 'light', shorts: 'long', pattern: 'yoke',
    socks: '#ffffff', shoes: '#ffffff', throwStyle: 'overhead',
    gear: [cap('#ffffff', '#2f9bff'), { bone: 'hand_l', parts: [s(0.06, '#ffffff', [0.05, 0, 0], { scale: [1.4, 0.7, 1] })] }],
  },
  soccer: {
    body: 'f', build: { width: 0.97, height: 1.0 }, hair: 'long', hairColor: '#2b1d14', skin: 'dark', shorts: 'short', pattern: 'halves',
    socks: '#1f6feb', shoes: '#ffd23f', throwStyle: 'kick',
    gear: [...shinGuards('#ffffff')],
  },
  tennis: {
    body: 'f', build: { width: 0.94, height: 1.02 }, hair: 'buns', hairColor: '#c98a3a', skin: 'light', shorts: 'short', pattern: 'solid',
    socks: '#ffffff', shoes: '#ffffff', throwStyle: 'swing',
    gear: [headband('#9fdc2a'), ...wristbands('#9fdc2a')],
  },
  'ice-hockey': {
    body: 'm', build: { width: 1.1, height: 1.0 }, hair: 'simpleparted', hairColor: '#6b4a2a', skin: 'light', hideHair: true, shorts: 'long', pattern: 'hoops',
    socks: '#d62828', shoes: '#20232e', throwStyle: 'swingLow',
    gear: [
      helmet('#1f3a93', '#c0c0c0', true),
      ...gloves('#1f3a93'),
      { bone: 'foot_l', parts: [b(0.02, 0.05, 0.3, '#c0c0c0', [0, -0.08, -0.04])] },
      { bone: 'foot_r', parts: [b(0.02, 0.05, 0.3, '#c0c0c0', [0, -0.08, -0.04])] },
    ],
  },
  lacrosse: {
    body: 'm', build: { width: 1.0, height: 1.02 }, hair: 'buzzed', hairColor: '#3b2416', skin: 'dark', hideHair: true, shorts: 'long', pattern: 'yoke',
    socks: '#ffffff', shoes: '#20232e', throwStyle: 'overhand',
    gear: [helmet('#ffffff', '#20232e', true), ...gloves('#7209b7')],
  },
  rugby: {
    body: 'm', build: { width: 1.14, height: 1.0 }, hair: 'buzzed', hairColor: '#8a5a2b', skin: 'light', shorts: 'short', pattern: 'hoops',
    socks: '#0b6e4f', shoes: '#20232e', throwStyle: 'jab',
    gear: [{ bone: 'Head', parts: [s(0.155, '#20232e', [0, 0.1, 0.02], { scale: [1, 0.8, 1.05] })] }],
  },
  'field-hockey': {
    body: 'f', build: { width: 0.96, height: 1.0 }, hair: 'long', hairColor: '#1b1410', skin: 'dark', shorts: 'short', pattern: 'sash',
    socks: '#ff006e', shoes: '#ffffff', throwStyle: 'swingLow',
    gear: [...shinGuards('#ffd23f')],
  },
  volleyball: {
    body: 'f', build: { width: 0.95, height: 1.04 }, hair: 'buzzedfemale', hairColor: '#b0472a', skin: 'light', shorts: 'short', pattern: 'gradient',
    socks: '#ffffff', shoes: '#00b4d8', throwStyle: 'overhand', hold: 'ball', holdHand: 'left',
    gear: [...kneePads('#20232e')],
  },
};
