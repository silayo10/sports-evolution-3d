/** Compact number for HP / damage / coins: 950, 12.3K, 4.5M. */
export function fmt(n: number): string {
  const a = Math.abs(n);
  if (a < 1000) return String(Math.round(n));
  if (a < 1e6) return `${(n / 1e3).toFixed(a < 1e4 ? 1 : 0)}K`;
  return `${(n / 1e6).toFixed(a < 1e7 ? 1 : 0)}M`;
}
