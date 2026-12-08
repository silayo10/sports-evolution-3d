import { describe, expect, it } from 'vitest';
import { dragToLateral } from '../src/input/DragInput';
import { fitPortrait } from '../src/render/Renderer';

describe('dragToLateral', () => {
  it('no movement keeps position', () => {
    expect(dragToLateral(1, 0, 400, 4)).toBe(1);
  });
  it('dragging right moves right, proportional to frame width', () => {
    expect(dragToLateral(0, 100, 400, 4, 1)).toBeCloseTo(2);
  });
  it('clamps to track edges', () => {
    expect(dragToLateral(0, 5000, 400, 4)).toBe(4);
    expect(dragToLateral(0, -5000, 400, 4)).toBe(-4);
  });
  it('ignores zero-width frames', () => {
    expect(dragToLateral(2, 50, 0, 4)).toBe(2);
  });
});

describe('fitPortrait', () => {
  it('letterboxes a wide desktop window to 9:16', () => {
    expect(fitPortrait(1920, 1080)).toEqual({ width: 608, height: 1080 });
  });
  it('uses full width on a tall phone', () => {
    expect(fitPortrait(390, 844)).toEqual({ width: 390, height: 693 });
  });
});
