/** What the cards tell about the bodies and stars, as plain numbers. */
import { Body, Illumination, MoonPhase, RotationAxis } from 'astronomy-engine';
import type { BodyId } from './core.ts';
import { LIBRARY } from './core.ts';
import type { Direction, Vector } from './vector.ts';
import { add, cross, scale, unit } from './vector.ts';

export const KM_PER_AU = 149_597_870.7;
const LIGHT_KM_S = 299_792.458;
const LIGHT_YEARS_PER_PARSEC = 3.261_563_8;

/** How long light takes over a distance in astronomical units, in seconds. */
export const lightSeconds = (distance: number) => (distance * KM_PER_AU) / LIGHT_KM_S;

/** How bright a body looks from the Earth. Smaller is brighter. */
export const brightness = (body: BodyId, instant: number) => Illumination(LIBRARY[body], new Date(instant)).mag;

/** The Moon's lit part, from 0 to 1, and whether it is growing. */
export function moonLight(instant: number): { readonly lit: number; readonly growing: boolean } {
  const date = new Date(instant);
  return { lit: Illumination(LIBRARY.moon, date).phase_fraction, growing: MoonPhase(date) < 180 };
}

/**
 * How the Moon is turned, on the axes of J2000: from its centre to the middle of the side we see (its longitude 0),
 * to its own east, and to its north.
 */
export function moonAxes(instant: number): { readonly front: Vector; readonly east: Vector; readonly north: Vector } {
  const { north: { x, y, z }, spin } = RotationAxis(Body.Moon, new Date(instant));
  const north = unit([x, y, z]);
  // Spin is counted along the Moon's equator from where that rises through the Earth's equator of J2000.
  const node = unit(cross([0, 0, 1], north));
  const angle = (spin * Math.PI) / 180;
  const front = add(scale(node, Math.cos(angle)), scale(cross(north, node), Math.sin(angle)));
  return { front, east: cross(north, front), north };
}

/**
 * The faintest magnitude that an eye far from town lights can see, by the Sun's height in degrees. By day not even
 * Venus counts. Round numbers after the usual limits: the brightest stars at the end of civil twilight (6° down),
 * most of the figures at the end of nautical twilight (12°), and everything at the end of twilight (18°).
 */
export function eyeLimit(sunHeight: number): number {
  const STEPS = [[0, -7], [-3, -4.5], [-6, 0.8], [-9, 3], [-12, 4.8], [-15, 6], [-18, 6.5]] as const;
  const next = STEPS.findIndex(([height]) => sunHeight > height);
  if (next === 0) return -7;
  const [a, b] = [STEPS[next - 1], STEPS[next]];
  return a && b ? a[1] + ((b[1] - a[1]) * (a[0] - sunHeight)) / (a[0] - b[0]) : 6.5;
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
