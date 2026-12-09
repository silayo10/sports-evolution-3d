import type { ResolvedJersey } from '../config/jerseys';

/** CSS background approximating a jersey pattern, for store cards. Pure. */
export function jerseySwatch(j: ResolvedJersey): string {
  const { primary: a, secondary: b } = j;
  switch (j.pattern) {
    case 'hoops': return `repeating-linear-gradient(0deg, ${a} 0 7px, ${b} 7px 14px)`;
    case 'stripes': return `repeating-linear-gradient(90deg, ${a} 0 7px, ${b} 7px 14px)`;
    case 'pinstripes': return `repeating-linear-gradient(90deg, ${a} 0 7px, ${b} 7px 9px)`;
    case 'sash': return `linear-gradient(135deg, ${a} 0 40%, ${b} 40% 58%, ${a} 58%)`;
    case 'yoke': return `linear-gradient(180deg, ${b} 0 32%, ${a} 32%)`;
    case 'halves': return `linear-gradient(90deg, ${a} 0 50%, ${b} 50%)`;
    case 'gradient': return `linear-gradient(180deg, ${b}, ${a})`;
    case 'solid': return a;
  }
}
