/** What the cards tell about the bodies and stars, as plain numbers. */
import { Constellation, Illumination, MoonPhase } from 'astronomy-engine';
import type { BodyId } from './core.ts';
import { LIBRARY } from './core.ts';
import type { Direction, Vector } from './vector.ts';

export const KM_PER_AU = 149_597_870.7;
const LIGHT_KM_S = 299_792.458;
const LIGHT_YEARS_PER_PARSEC = 3.261_563_8;

/** How long light takes over a distance in astronomical units, in seconds. */
export const lightSeconds = (distance: number) => (distance * KM_PER_AU) / LIGHT_KM_S;

/** The IAU's constellation behind a direction on the axes of J2000, by its three letters. */
export function constellationAt([x, y, z]: Vector): string {
  const ra = (Math.atan2(y, x) / Math.PI * 12 + 24) % 24;
  return Constellation(ra, (Math.atan2(z, Math.hypot(x, y)) / Math.PI) * 180).symbol;
}

/** How bright a body looks from the Earth. Smaller is brighter. */
export const brightness = (body: BodyId, instant: number) => Illumination(LIBRARY[body], new Date(instant)).mag;

/** The Moon's lit part, from 0 to 1, and whether it is growing. */
export function moonLight(instant: number): { readonly lit: number; readonly growing: boolean } {
  const date = new Date(instant);
  return { lit: Illumination(LIBRARY.moon, date).phase_fraction, growing: MoonPhase(date) < 180 };
}

/** A larger error than this, in percent, and the distance is not told. */
const SURE = 10;

/** A star's distance in light years, to two figures, or undefined if it was not measured well enough. */
export function lightYears(parallax: number, error: number): number | undefined {
  if (parallax <= 0 || error > SURE) return undefined;
  const years = (1000 / parallax) * LIGHT_YEARS_PER_PARSEC;
  return years < 10 ? Math.round(years * 10) / 10 : Number(years.toPrecision(2));
}

export type Height = 'below' | 'low' | 'middle' | 'high' | 'overhead';
export const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] as const;

/** Where to look, in words. */
export function wordsFor({ altitude, azimuth }: Direction): { readonly height: Height; readonly point: (typeof POINTS)[number] } {
  const height = altitude < 0 ? 'below' : altitude < 25 ? 'low' : altitude < 55 ? 'middle' : altitude < 80 ? 'high' : 'overhead';
  return { height, point: POINTS[Math.round(azimuth / 45) % 8] ?? 'north' };
}
