/** Per-key minimum-gap limiter (pure; caller supplies the clock). Keeps busy SFX/haptics from stacking. */
export class Throttle {
  private readonly last = new Map<string, number>();

  /** True (and records `now`) if at least `gap` has passed since the key last fired. */
  allow(key: string, now: number, gap: number): boolean {
    const prev = this.last.get(key);
    if (prev !== undefined && now - prev < gap) return false;
    this.last.set(key, now);
    return true;
  }

  reset(): void {
    this.last.clear();
  }
}
