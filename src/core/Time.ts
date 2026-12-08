/** Global time scale + hit-stop (brief freeze frames for impact juice). */
export class Time {
  scale = 1;
  private hitStop = 0;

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
    return realDt * this.scale;
  }
}
