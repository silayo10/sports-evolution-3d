import * as THREE from 'three';

/** A plane showing bold outlined text from a canvas. Redraw with `set()` (no-op if unchanged). */
export class CanvasLabel {
  readonly mesh: THREE.Mesh;
  private readonly canvas = document.createElement('canvas');
  private readonly texture: THREE.CanvasTexture;
  private text = '';

  constructor(
    width: number,
    height: number,
    private readonly opts: { pill?: string; color?: string; px?: number } = {},
  ) {
    this.canvas.width = 256;
    this.canvas.height = Math.round((256 * height) / width);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false }),
    );
  }

  set(text: string): void {
    if (text === this.text) return;
    this.text = text;
    const ctx = this.canvas.getContext('2d')!;
    const { width: W, height: H } = this.canvas;
    ctx.clearRect(0, 0, W, H);
    if (this.opts.pill) {
      const r = H / 2 - 4;
      ctx.fillStyle = this.opts.pill;
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.roundRect(4, 4, W - 8, H - 8, r);
      ctx.fill();
      ctx.stroke();
    }
    ctx.font = `900 ${this.opts.px ?? Math.round(H * 0.62)}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#111';
    ctx.strokeText(text, W / 2, H / 2 + 2);
    ctx.fillStyle = this.opts.color ?? '#fff';
    ctx.fillText(text, W / 2, H / 2 + 2);
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.geometry.dispose();
  }
}
