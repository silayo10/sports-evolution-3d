import * as THREE from 'three';

export const ASPECT = 9 / 16;

/** Largest 9:16 rectangle that fits inside the window. Pure — unit tested. */
export function fitPortrait(winW: number, winH: number): { width: number; height: number } {
  if (winW / winH > ASPECT) return { width: Math.round(winH * ASPECT), height: winH };
  return { width: winW, height: Math.round(winW / ASPECT) };
}

/** WebGL renderer locked to a letterboxed 9:16 portrait frame. */
export class Renderer {
  readonly three: THREE.WebGLRenderer;
  readonly camera: THREE.PerspectiveCamera;
  width = 0;
  height = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly frame: HTMLElement,
  ) {
    this.three = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.three.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.camera = new THREE.PerspectiveCamera(60, ASPECT, 0.1, 250);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
  }

  resize(): void {
    const vw = window.visualViewport?.width ?? window.innerWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    const { width, height } = fitPortrait(vw, vh);
    this.width = width;
    this.height = height;
    this.frame.style.width = `${width}px`;
    this.frame.style.height = `${height}px`;
    this.three.setSize(width, height, false);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  render(scene: THREE.Scene): void {
    this.three.render(scene, this.camera);
  }
}
