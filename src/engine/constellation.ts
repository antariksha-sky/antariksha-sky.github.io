/** Kept apart from the rest because its table of borders is long, and only the cards need it. */
import { Constellation } from 'astronomy-engine';
import type { Vector } from './vector.ts';

/** The IAU's constellation behind a direction on the axes of J2000, by its three letters. */
export function constellationAt([x, y, z]: Vector): string {
  const ra = (Math.atan2(y, x) / Math.PI * 12 + 24) % 24;
  return Constellation(ra, (Math.atan2(z, Math.hypot(x, y)) / Math.PI) * 180).symbol;
}
