import type { ModelPart, ModelSpec, SceneryConfig } from './types';
import { box, cone, cyl, sphere, ring, ringFlat, glow, decal } from './sports/parts';

/**
 * Themed worlds around the track. Props are authored with front = −Z (they get turned to face the track).
 * Edge segments are authored lengthwise along Z with "outward" = +X (the left side is turned 180°).
 * Sizes are metres; the athlete is ~2 m tall and the track is 8 m wide.
 */
const HP = Math.PI / 2;
const spec = (parts: ModelPart[], outline = 0.06): ModelSpec => ({ parts, outline, lowPoly: true });

// ── prop library ────────────────────────────────────────────
const tree = (leaf: string, trunk = '#7a4a2a') => spec([
  cyl(0.28, 0.36, 2.4, trunk, [0, 1.2, 0]),
  sphere(1.5, leaf, [0, 3.2, 0]),
  sphere(1.1, leaf, [0.6, 4.2, 0.2]),
  sphere(1.0, leaf, [-0.7, 3.9, -0.3]),
]);
const pine = (leaf: string, snow?: string) => spec([
  cyl(0.25, 0.3, 1.4, '#6b4226', [0, 0.7, 0]),
  cone(1.6, 2.2, leaf, [0, 2.2, 0]), cone(1.25, 1.9, leaf, [0, 3.4, 0]), cone(0.85, 1.6, leaf, [0, 4.5, 0]),
  ...(snow ? [cone(0.5, 0.7, snow, [0, 5.05, 0], decal), cone(0.95, 0.5, snow, [0, 3.95, 0], decal)] : []),
]);
const palm = () => spec([
  cyl(0.22, 0.28, 2.2, '#a0724a', [0, 1.1, 0]),
  cyl(0.19, 0.22, 2.0, '#a0724a', [0.25, 3.0, 0], { rotation: [0, 0, -0.18] }),
  cyl(0.16, 0.19, 1.6, '#a0724a', [0.6, 4.6, 0], { rotation: [0, 0, -0.32] }),
  ...[0, 1, 2, 3, 4].map((i): ModelPart => box(2.6, 0.08, 0.6, '#2fa84f', [0.75 + Math.cos(i * 1.26) * 1.1, 5.3, Math.sin(i * 1.26) * 1.1],
    { rotation: [0, -i * 1.26, -0.45] })),
  sphere(0.2, '#6b4226', [0.8, 5.15, 0.2]), sphere(0.2, '#6b4226', [0.6, 5.1, -0.2]),
]);
const floodlight = (pole: string) => spec([
  cyl(0.22, 0.32, 13, pole, [0, 6.5, 0]),
  box(3.4, 1.8, 0.5, '#2d3142', [0, 13.6, 0]),
  box(3.0, 1.4, 0.1, '#fff6c8', [0, 13.6, -0.3], { ...glow, noOutline: true }),
]);
const building = (w: number, h: number, d: number, color: string, windows = '#ffe9a8', rows = 4) => spec([
  box(w, h, d, color, [0, h / 2, 0]),
  ...Array.from({ length: rows }, (_, i): ModelPart =>
    box(w * 0.8, h * 0.06, 0.05, windows, [0, h * (0.2 + (0.7 * i) / rows), -d / 2 - 0.03], { ...glow, noOutline: true })),
  box(w * 1.04, 0.4, d * 1.04, '#2d3142', [0, h + 0.2, 0]),
], 0.12);
/** Distant stadium tiers: rows of colour bands rising away from the track (no per-seat crowd). */
const stand = (frame: string, bands: string[]) => spec([
  ...bands.map((c, i): ModelPart => box(14, 1.6, 2.6, c, [0, 0.8 + i * 1.6, i * 2.2])),
  box(14.4, 0.6, 2.6 * bands.length, frame, [0, bands.length * 1.6 + 0.3, (bands.length - 1) * 1.1]),
  box(0.6, bands.length * 1.6 + 1.2, 2.6 * bands.length, frame, [-7.2, (bands.length * 1.6 + 1.2) / 2, (bands.length - 1) * 1.1]),
  box(0.6, bands.length * 1.6 + 1.2, 2.6 * bands.length, frame, [7.2, (bands.length * 1.6 + 1.2) / 2, (bands.length - 1) * 1.1]),
], 0.12);
const hill = (color: string) => spec([sphere(10, color, [0, 0, 0], { scale: [1.6, 0.45, 1] })], 0.15);
const mountain = (rock: string, snow: string) => spec([
  cone(14, 20, rock, [0, 10, 0]), cone(5.2, 7.4, snow, [0, 16.4, 0], decal),
], 0.2);
const bench = (seat: string) => spec([
  box(2.4, 0.12, 0.5, seat, [0, 0.55, 0]), box(2.4, 0.5, 0.1, seat, [0, 0.9, 0.24]),
  box(0.1, 0.55, 0.45, '#4a5568', [-1.0, 0.27, 0]), box(0.1, 0.55, 0.45, '#4a5568', [1.0, 0.27, 0]),
]);
const streetlamp = () => spec([
  cyl(0.09, 0.12, 5, '#2d3142', [0, 2.5, 0]), box(1.2, 0.12, 0.12, '#2d3142', [0.5, 4.95, 0]),
  sphere(0.24, '#fff3b0', [1.05, 4.75, 0], glow),
]);
const hydrant = () => spec([
  cyl(0.22, 0.26, 0.8, '#d62828', [0, 0.4, 0]), sphere(0.24, '#d62828', [0, 0.85, 0]),
  cyl(0.1, 0.1, 0.5, '#d62828', [0, 0.55, 0], { rotation: [0, 0, HP] }),
]);
const umbrella = (a: string, b: string) => spec([
  cyl(0.05, 0.05, 2.6, '#ffffff', [0, 1.3, 0]),
  cone(1.6, 0.8, a, [0, 2.6, 0]), ringFlat(1.35, 0.08, b, [0, 2.32, 0]),
  box(1.0, 0.04, 2.0, b, [1.2, 0.02, 0.3]),
]);
const flag = (pole: string, cloth: string) => spec([
  cyl(0.05, 0.05, 2.4, pole, [0, 1.2, 0]), box(0.04, 0.5, 0.75, cloth, [0, 2.1, 0.38]),
]);
const goalposts = (color: string) => spec([
  cyl(0.15, 0.15, 3.2, color, [0, 1.6, 0]), box(5.6, 0.2, 0.2, color, [0, 3.2, 0]),
  cyl(0.12, 0.12, 6, color, [-2.8, 6.2, 0]), cyl(0.12, 0.12, 6, color, [2.8, 6.2, 0]),
]);
const soccerGoal = () => spec([
  box(0.2, 2.4, 0.2, '#ffffff', [-3.6, 1.2, 0]), box(0.2, 2.4, 0.2, '#ffffff', [3.6, 1.2, 0]),
  box(7.4, 0.2, 0.2, '#ffffff', [0, 2.4, 0]), box(7.2, 2.3, 0.05, '#dfe6ee', [0, 1.15, 1.2], decal),
]);
const scoreboard = (frame: string) => spec([
  cyl(0.3, 0.3, 6, '#4a5568', [-3, 3, 0]), cyl(0.3, 0.3, 6, '#4a5568', [3, 3, 0]),
  box(8.4, 4.6, 0.6, frame, [0, 8.2, 0]),
  box(3.4, 1.6, 0.1, '#ffd23f', [-2, 8.9, -0.35], { ...glow, noOutline: true }),
  box(3.4, 1.6, 0.1, '#ff477e', [2, 8.9, -0.35], { ...glow, noOutline: true }),
  box(7.4, 1.2, 0.1, '#2fd46b', [0, 7.0, -0.35], { ...glow, noOutline: true }),
], 0.1);
const cabin = (wall: string, roof: string) => spec([
  box(4, 2.6, 3.4, wall, [0, 1.3, 0]),
  box(4.4, 0.25, 2.5, roof, [0, 3.0, -0.85], { rotation: [0.6, 0, 0] }),
  box(4.4, 0.25, 2.5, roof, [0, 3.0, 0.85], { rotation: [-0.6, 0, 0] }),
  box(0.9, 1.6, 0.06, '#5a3a22', [0, 0.8, -1.73]),
  box(0.7, 0.6, 0.06, '#ffe9a8', [1.2, 1.6, -1.73], { ...glow, noOutline: true }),
  box(0.5, 1.4, 0.5, '#6b7280', [1.2, 3.4, 0.6]),
]);
const snowman = () => spec([
  sphere(0.6, '#ffffff', [0, 0.55, 0]), sphere(0.45, '#ffffff', [0, 1.4, 0]), sphere(0.32, '#ffffff', [0, 2.05, 0]),
  cone(0.07, 0.4, '#ff7a1a', [0, 2.05, -0.45], { rotation: [-HP, 0, 0] }),
  cyl(0.2, 0.24, 0.35, '#20232e', [0, 2.45, 0]),
]);
const hayBale = () => spec([
  cyl(0.7, 0.7, 1.4, '#e8c55a', [0, 0.7, 0], { rotation: [0, 0, HP] }),
  ring(0.71, 0.04, '#b5893a', [-0.35, 0.7, 0], { rotation: [0, HP, 0] }), ring(0.71, 0.04, '#b5893a', [0.35, 0.7, 0], { rotation: [0, HP, 0] }),
]);
const rugbyPosts = () => spec([
  cyl(0.14, 0.14, 9, '#ffffff', [-2.8, 4.5, 0]), cyl(0.14, 0.14, 9, '#ffffff', [2.8, 4.5, 0]),
  box(5.6, 0.18, 0.18, '#ffffff', [0, 3, 0]),
  box(0.6, 1.8, 0.6, '#d62828', [-2.8, 0.9, 0]), box(0.6, 1.8, 0.6, '#d62828', [2.8, 0.9, 0]),
]);
const bleachers = (seat: string) => spec([
  ...[0, 1, 2, 3].map((i): ModelPart => box(8, 0.5, 1.1, seat, [0, 0.5 + i * 0.6, i * 1.0])),
  box(8.2, 0.12, 4.4, '#4a5568', [0, 0.1, 1.5]),
], 0.08);
const umpireChair = () => spec([
  box(0.12, 2.4, 0.12, '#1b5e3c', [-0.5, 1.2, -0.4]), box(0.12, 2.4, 0.12, '#1b5e3c', [0.5, 1.2, -0.4]),
  box(0.12, 2.4, 0.12, '#1b5e3c', [-0.5, 1.2, 0.4]), box(0.12, 2.4, 0.12, '#1b5e3c', [0.5, 1.2, 0.4]),
  box(1.2, 0.15, 1.0, '#1b5e3c', [0, 2.45, 0]), box(1.2, 0.9, 0.12, '#1b5e3c', [0, 2.9, 0.45]),
  cone(0.9, 0.5, '#ffffff', [0, 3.6, 0]),
]);
const beachBall = () => spec([
  sphere(0.4, '#ffffff', [0, 0.4, 0]),
  ring(0.4, 0.08, '#ff477e', [0, 0.4, 0]), ring(0.4, 0.08, '#2f9bff', [0, 0.4, 0], { rotation: [0, HP, 0] }),
]);
const surfboard = (c: string) => spec([sphere(0.9, c, [0, 1.0, 0], { scale: [0.32, 1.25, 0.06] })]);
const dugout = (roof: string) => spec([
  box(6, 0.2, 2.2, roof, [0, 2.4, 0.2]), box(6, 2.4, 0.2, '#4a5568', [0, 1.2, 1.2]),
  box(0.2, 2.4, 2.2, '#4a5568', [-3, 1.2, 0.2]), box(0.2, 2.4, 2.2, '#4a5568', [3, 1.2, 0.2]),
  box(5.6, 0.5, 0.6, '#2d3142', [0, 0.5, 0.7]),
]);
const golfCart = () => spec([
  box(1.6, 0.6, 2.4, '#ffffff', [0, 0.7, 0]), box(1.6, 0.08, 2.6, '#2f9bff', [0, 2.1, 0]),
  box(0.08, 1.4, 0.08, '#4a5568', [-0.7, 1.4, -1.1]), box(0.08, 1.4, 0.08, '#4a5568', [0.7, 1.4, -1.1]),
  box(0.08, 1.4, 0.08, '#4a5568', [-0.7, 1.4, 1.1]), box(0.08, 1.4, 0.08, '#4a5568', [0.7, 1.4, 1.1]),
  cyl(0.3, 0.3, 0.2, '#20232e', [-0.85, 0.3, -0.8], { rotation: [0, 0, HP] }), cyl(0.3, 0.3, 0.2, '#20232e', [0.85, 0.3, -0.8], { rotation: [0, 0, HP] }),
]);
const bunker = () => spec([sphere(2.2, '#f2dc9b', [0, -0.12, 0], { scale: [1.4, 0.08, 1] })], 0.04);

// ── track edge segments (length along Z, outward = +X) ─────
const rail = (pad: string, cap: string) => spec([
  box(0.35, 0.8, 3.9, pad, [0, 0.4, 0]), box(0.42, 0.14, 3.9, cap, [0, 0.86, 0]),
], 0.05);
const warningTrack = () => spec([
  box(1.3, 0.06, 4, '#b5763c', [0.2, 0.03, 0], decal), box(0.3, 1.3, 4, '#1e3a8a', [1.0, 0.65, 0]),
  box(0.34, 0.1, 4, '#ffd23f', [1.0, 1.32, 0], decal),
], 0.05);
const chainLink = () => spec([
  cyl(0.06, 0.06, 2.6, '#6b7280', [0.3, 1.3, -1.9]),
  box(0.04, 2.4, 3.8, '#a9b3bf', [0.3, 1.3, 0], decal),
  box(0.08, 0.08, 4, '#6b7280', [0.3, 2.55, 0], decal),
], 0.04);
const fringe = () => spec([
  box(0.9, 0.12, 4, '#3f8f34', [0.2, 0.06, 0], decal), box(0.08, 0.4, 0.08, '#ffffff', [0.6, 0.2, 0]),
], 0.04);
const adBoards = () => spec([
  box(0.25, 0.9, 1.95, '#1f6feb', [0.2, 0.45, -1]), box(0.25, 0.9, 1.95, '#ffd23f', [0.2, 0.45, 1]),
  box(0.27, 0.25, 1.2, '#ffffff', [0.2, 0.5, -1], decal), box(0.27, 0.25, 1.2, '#20232e', [0.2, 0.5, 1], decal),
], 0.04);
const hedge = () => spec([
  box(1.0, 1.4, 4, '#2f7d3a', [0.4, 0.7, 0]), box(1.04, 0.2, 4, '#3f9a4a', [0.4, 1.45, 0], decal),
], 0.05);
const snowbank = () => spec([
  sphere(0.9, '#f4f9ff', [0.5, 0.1, -1.2], { scale: [1, 0.55, 1.2] }), sphere(1.0, '#eef6fb', [0.6, 0.1, 0.8], { scale: [1, 0.6, 1.3] }),
], 0.05);
const lowFence = (post: string, railC: string) => spec([
  box(0.12, 1.0, 0.12, post, [0.3, 0.5, -1.8]),
  box(0.08, 0.1, 3.8, railC, [0.3, 0.85, 0]), box(0.08, 0.1, 3.8, railC, [0.3, 0.45, 0]),
], 0.04);
const panelFence = (panel: string) => spec([
  cyl(0.06, 0.06, 2.2, '#4a5568', [0.3, 1.1, -1.9]), box(0.05, 1.9, 3.8, panel, [0.3, 1.1, 0], decal),
], 0.04);
const ropePosts = () => spec([
  cyl(0.08, 0.1, 1.0, '#a0724a', [0.3, 0.5, -1.9]), box(0.04, 0.05, 3.9, '#ffd23f', [0.3, 0.9, 0], decal),
], 0.04);

export const SCENERY: Record<string, SceneryConfig> = {
  football: {
    ground: '#2f8f3a', patch: '#277a31', skyTop: '#3f8fd8', bed: '#1f6e29',
    edge: { segment: rail('#d62828', '#ffffff'), spacing: 4, x: 4.4 },
    props: [
      { model: goalposts('#ffd23f'), every: 70, xMin: 9, xMax: 9 },
      { model: floodlight('#9aa5b1'), every: 36, xMin: 14, xMax: 16 },
      { model: bench('#d62828'), every: 18, xMin: 6.5, xMax: 7.5 },
      { model: stand('#1b2a4a', ['#2b3b63', '#d62828', '#2b3b63', '#ffd23f']), every: 16, xMin: 24, xMax: 24 },
    ],
  },
  baseball: {
    ground: '#3f9a45', patch: '#b5763c', skyTop: '#4aa3ea', bed: '#2f7d36',
    edge: { segment: warningTrack(), spacing: 4, x: 4.3 },
    props: [
      { model: scoreboard('#1e3a8a'), every: 120, xMin: 18, xMax: 18, side: 'right' },
      { model: spec([cyl(0.22, 0.22, 14, '#ffd23f', [0, 7, 0])]), every: 90, xMin: 9, xMax: 9 }, // foul poles
      { model: dugout('#d62828'), every: 60, xMin: 9, xMax: 10, side: 'left' },
      { model: stand('#1b2a4a', ['#1e3a8a', '#ffffff', '#1e3a8a']), every: 16, xMin: 26, xMax: 26 },
      { model: tree('#2f8a3a'), every: 14, xMin: 36, xMax: 44, yaw: true, scale: [1.2, 1.8] },
    ],
  },
  basketball: {
    ground: '#3d3f4a', patch: '#4a4d59', skyTop: '#1b1640', bed: '#2d2f38',
    edge: { segment: chainLink(), spacing: 4, x: 4.4 },
    props: [
      { model: streetlamp(), every: 18, xMin: 6, xMax: 6.5 },
      { model: hydrant(), every: 26, xMin: 7, xMax: 8 },
      { model: bench('#7b2cbf'), every: 30, xMin: 7, xMax: 8 },
      { model: building(10, 16, 8, '#6b3a5a'), every: 14, xMin: 16, xMax: 18 },
      { model: building(12, 26, 10, '#3b4a6b', '#9fe8ff', 6), every: 22, xMin: 28, xMax: 34 },
    ],
  },
  golf: {
    ground: '#5aa845', patch: '#f2dc9b', skyTop: '#5fb4f2', bed: '#4a9a3a',
    edge: { segment: fringe(), spacing: 4, x: 4.3 },
    props: [
      { model: tree('#3f9a3a'), every: 9, xMin: 9, xMax: 20, yaw: true, scale: [0.9, 1.4] },
      { model: flag('#ffffff', '#d62828'), every: 40, xMin: 7, xMax: 12 },
      { model: bunker(), every: 22, xMin: 7, xMax: 14, yaw: true },
      { model: golfCart(), every: 60, xMin: 6.5, xMax: 7.5, side: 'left' },
      { model: hill('#4f9a3a'), every: 30, xMin: 34, xMax: 46, yaw: true, scale: [0.8, 1.4] },
    ],
  },
  soccer: {
    ground: '#2b8a3e', patch: '#247a35', skyTop: '#3e86d6', bed: '#1f6b30',
    edge: { segment: adBoards(), spacing: 4, x: 4.4 },
    props: [
      { model: soccerGoal(), every: 80, xMin: 10, xMax: 10 },
      { model: flag('#ffffff', '#ffd23f'), every: 40, xMin: 6, xMax: 6 },
      { model: floodlight('#cfd8dc'), every: 40, xMin: 15, xMax: 17 },
      { model: stand('#14213d', ['#263a63', '#1f6feb', '#ffffff', '#1f6feb']), every: 16, xMin: 23, xMax: 23 },
    ],
  },
  tennis: {
    ground: '#2e7d4f', patch: '#d2693c', skyTop: '#5fb4f2', bed: '#a8532c',
    edge: { segment: hedge(), spacing: 4, x: 4.5 },
    props: [
      { model: umpireChair(), every: 50, xMin: 7, xMax: 7, side: 'right' },
      { model: bench('#1b5e3c'), every: 24, xMin: 7, xMax: 8, side: 'left' },
      { model: tree('#2f8a3a'), every: 10, xMin: 10, xMax: 22, yaw: true, scale: [1.0, 1.5] },
      { model: building(14, 7, 9, '#f2e8cf', '#9fdc2a', 2), every: 90, xMin: 26, xMax: 30 },
    ],
  },
  'ice-hockey': {
    ground: '#eef6fb', patch: '#cfe8f7', skyTop: '#6f8fc4', bed: '#bcd9ee',
    edge: { segment: snowbank(), spacing: 4, x: 4.6 },
    props: [
      { model: pine('#1f5e3a', '#ffffff'), every: 8, xMin: 8, xMax: 22, yaw: true, scale: [0.9, 1.6] },
      { model: snowman(), every: 40, xMin: 6.5, xMax: 8 },
      { model: cabin('#8a5a3a', '#d62828'), every: 70, xMin: 13, xMax: 16, yaw: true },
      { model: mountain('#7d8fa8', '#ffffff'), every: 40, xMin: 50, xMax: 70, yaw: true, scale: [1.0, 1.8] },
    ],
  },
  lacrosse: {
    ground: '#3a9a4e', patch: '#33894a', skyTop: '#4b9ae0', bed: '#2c7a3d',
    edge: { segment: lowFence('#ffffff', '#7209b7'), spacing: 4, x: 4.4 },
    props: [
      { model: bleachers('#c0c6cf'), every: 30, xMin: 9, xMax: 10 },
      { model: tree('#2f8a3a'), every: 12, xMin: 16, xMax: 24, yaw: true, scale: [1.0, 1.5] },
      { model: building(16, 10, 10, '#a3412e', '#ffe9a8', 3), every: 40, xMin: 32, xMax: 36 },
      { model: bench('#7209b7'), every: 26, xMin: 6.5, xMax: 7 },
    ],
  },
  rugby: {
    ground: '#5aa142', patch: '#4d8f37', skyTop: '#7fb8e0', bed: '#468c33',
    edge: { segment: lowFence('#8a5a3a', '#a0724a'), spacing: 4, x: 4.4 },
    props: [
      { model: rugbyPosts(), every: 80, xMin: 10, xMax: 10 },
      { model: hayBale(), every: 14, xMin: 7, xMax: 14, yaw: true },
      { model: tree('#3f8a3a'), every: 16, xMin: 14, xMax: 26, yaw: true, scale: [1.0, 1.7] },
      { model: cabin('#f2e8cf', '#6b4226'), every: 80, xMin: 24, xMax: 30, yaw: true },
      { model: hill('#4d9a3a'), every: 26, xMin: 36, xMax: 50, yaw: true, scale: [0.9, 1.6] },
    ],
  },
  'field-hockey': {
    ground: '#8e99a8', patch: '#7d8899', skyTop: '#4a8fd6', bed: '#174f9a',
    edge: { segment: panelFence('#1a63bd'), spacing: 4, x: 4.4 },
    props: [
      { model: dugout('#ff006e'), every: 50, xMin: 8, xMax: 9 },
      { model: floodlight('#cfd8dc'), every: 34, xMin: 12, xMax: 14 },
      { model: building(12, 18, 9, '#5a6a80', '#bfe6ff', 5), every: 16, xMin: 22, xMax: 28 },
      { model: building(10, 30, 9, '#3b4a6b', '#ffe9a8', 7), every: 30, xMin: 34, xMax: 40 },
    ],
  },
  volleyball: {
    ground: '#f2d16b', patch: '#e6c25a', skyTop: '#2fa3e8', bed: '#e0b84f',
    edge: { segment: ropePosts(), spacing: 4, x: 4.4 },
    water: { side: 'left', color: '#1fb3d6', from: 14 },
    props: [
      { model: palm(), every: 10, xMin: 7, xMax: 12, side: 'right', yaw: true, scale: [0.9, 1.3] },
      { model: umbrella('#ff477e', '#ffffff'), every: 14, xMin: 6.5, xMax: 11, yaw: true },
      { model: beachBall(), every: 24, xMin: 6, xMax: 9, yaw: true },
      { model: surfboard('#00b4d8'), every: 30, xMin: 6.5, xMax: 8, side: 'right' },
      { model: building(9, 6, 7, '#ffffff', '#ff8a1f', 2), every: 45, xMin: 20, xMax: 26, side: 'right' },
    ],
  },
};
