/** Global time scale + hit-stop (brief freeze frames for impact juice). */
export class Time {
  scale = 1;
  private hitStop = 0;
  private slowTimer = 0;
  private slowScale = 1;

  /** Slow motion for `seconds` of real time (e.g. boss knockout). */
  slowMo(scale: number, seconds: number): void {
    this.slowScale = scale;
    this.slowTimer = seconds;
  }

  /** Freeze gameplay for `seconds` of real time. Longest request wins. */
  freeze(seconds: number): void {
    this.hitStop = Math.max(this.hitStop, seconds);
  }

  /** Converts a real delta into the gameplay delta. */
  step(realDt: number): number {
    if (this.hitStop > 0) {
      this.hitStop -= realDt;
      return 0;
    }
    if (this.slowTimer > 0) {
      this.slowTimer -= realDt;
      return realDt * this.scale * this.slowScale;
    }
    return realDt * this.scale;
  }
}
