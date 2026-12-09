const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

/** Compact number for HP / damage / coins: 950, 12.3K, 4.5M, 7.1B, 2.0Qa … */
export function fmt(n: number): string {
  const a = Math.abs(n);
  if (a < 1000) return String(Math.round(n));
  const tier = Math.min(SUFFIXES.length - 1, Math.floor(Math.log10(a) / 3));
  const v = n / Math.pow(1000, tier);
  return `${v.toFixed(Math.abs(v) < 10 ? 1 : 0)}${SUFFIXES[tier]}`;
}
