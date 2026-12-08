/** Fixed-timestep update (60 Hz) with per-frame render. */
export class Loop {
  private last = 0;
  private acc = 0;
  private running = false;
  static readonly STEP = 1 / 60;

  constructor(
    private readonly update: (dt: number) => void,
    private readonly render: (frameDt: number) => void,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    if (!this.running) return;
    // Clamp long gaps (tab switch) so the sim doesn't spiral.
    const frameDt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.acc += frameDt;
    while (this.acc >= Loop.STEP) {
      this.update(Loop.STEP);
      this.acc -= Loop.STEP;
    }
    this.render(frameDt);
    requestAnimationFrame(this.tick);
  };
}
