/**
 * Relative horizontal drag (touch + mouse via Pointer Events).
 * Output `target` is the desired lateral position in world units, clamped to ±halfWidth.
 */

/** Pure mapping from a drag gesture to a lateral target. Unit tested. */
export function dragToLateral(
  startLateral: number,
  dxPx: number,
  frameWidthPx: number,
  halfWidth: number,
  sensitivity = 1.6,
): number {
  if (frameWidthPx <= 0) return startLateral;
  const next = startLateral + (dxPx / frameWidthPx) * halfWidth * 2 * sensitivity;
  return Math.max(-halfWidth, Math.min(halfWidth, next));
}

export class DragInput {
  target = 0;
  active = false;
  /** Fires once on the first touch/click (used to start a run / unlock audio later). */
  onFirstTouch: (() => void) | null = null;
  private pointerId: number | null = null;
  private startX = 0;
  private startTarget = 0;
  private touched = false;

  constructor(
    private readonly el: HTMLElement,
    private readonly halfWidth: number,
  ) {
    el.addEventListener('pointerdown', this.down);
    el.addEventListener('pointermove', this.move);
    el.addEventListener('pointerup', this.up);
    el.addEventListener('pointercancel', this.up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private down = (e: PointerEvent): void => {
    if (this.pointerId !== null) return;
    this.pointerId = e.pointerId;
    this.el.setPointerCapture?.(e.pointerId);
    this.startX = e.clientX;
    this.startTarget = this.target;
    this.active = true;
    if (!this.touched) {
      this.touched = true;
      this.onFirstTouch?.();
    }
  };

  private move = (e: PointerEvent): void => {
    if (e.pointerId !== this.pointerId) return;
    const w = this.el.getBoundingClientRect().width;
    this.target = dragToLateral(this.startTarget, e.clientX - this.startX, w, this.halfWidth);
  };

  private up = (e: PointerEvent): void => {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = null;
    this.active = false;
  };
}
