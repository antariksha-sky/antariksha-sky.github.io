/**
 * One answer to one question: where is this, from this place, at this time.
 * Everything else in the site is worked out from it. Positions of the Sun, Moon
 * and planets come from astronomy-engine, and those of stars from their lists.
 */
import { BaryState, Body, C_AUDAY, Equator, Observer, Rotation_EQJ_HOR } from 'astronomy-engine';
import type { Direction, Turn, Vector } from './vector.ts';
import { add, apply, cross, direction, onSphere, scale, toVector, unit } from './vector.ts';

const RAD = Math.PI / 180;
/** Thousandths of an arcsecond in a radian. */
const MAS = RAD / 3.6e6;

export const BODIES = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'] as const;
export type BodyId = (typeof BODIES)[number];

/** What the library calls them. */
export const LIBRARY: Readonly<Record<BodyId, Body>> = {
  sun: Body.Sun, moon: Body.Moon, mercury: Body.Mercury, venus: Body.Venus, mars: Body.Mars,
  jupiter: Body.Jupiter, saturn: Body.Saturn, uranus: Body.Uranus, neptune: Body.Neptune,
};

export interface Place { readonly latitude: number; readonly longitude: number }

/** A star as the Hipparcos catalogue gives it: its place in 1991.25, in degrees on the axes of J2000. */
export interface Star {
  readonly ra: number;
  readonly dec: number;
  /** Its own motion, in thousandths of an arcsecond a year, along each axis. */
  readonly motionRa: number;
  readonly motionDec: number;
  /** In thousandths of an arcsecond. Zero if it was not measured. */
  readonly parallax: number;
}

/** A place at a moment, with what every position there needs. */
export interface Sky {
  readonly instant: number;
  readonly place: Place;
  /** From the axes of J2000 (x to the equinox, z to the pole) to the world: x east, y up, z south. */
  readonly turn: Turn;
  /** The Earth's speed as a part of light's, on the axes of J2000. It shifts the stars a little towards where the Earth is going. */
  readonly drift: Vector;
  /** Years since the star catalogue's places. */
  readonly years: number;
}

export interface Where extends Direction {
  /** The direction in the world, with no refraction. */
  readonly vector: Vector;
  /** The same on the axes of J2000. */
  readonly fixed: Vector;
  /** In astronomical units, for the Sun, Moon and planets. */
  readonly distance: number | undefined;
}

export const observerAt = ({ latitude, longitude }: Place) => new Observer(latitude, longitude, 0);

export function skyAt(instant: number, place: Place): Sky {
  const date = new Date(instant);
  // The library's horizon has x north, y west and z up.
  const { rot } = Rotation_EQJ_HOR(date, observerAt(place));
  const axis = (i: number): Vector => [rot[0]?.[i] ?? 0, rot[1]?.[i] ?? 0, rot[2]?.[i] ?? 0];
  const { vx, vy, vz } = BaryState(Body.Earth, date);
  return {
    instant, place,
    turn: [scale(axis(1), -1), axis(2), scale(axis(0), -1)],
    drift: scale([vx, vy, vz], 1 / C_AUDAY),
    years: (instant - Date.UTC(1991, 3, 2, 13, 30)) / (365.25 * 86_400_000),
  };
}

/** Where a star stood in 1991.25, and how far it moves in a year, as vectors. */
export function starTrack({ ra, dec, motionRa, motionDec }: Star): { readonly at: Vector; readonly motion: Vector } {
  const at = onSphere(ra, dec);
  const east: Vector = [-Math.sin(ra * RAD), Math.cos(ra * RAD), 0];
  return { at, motion: add(scale(east, motionRa * MAS), scale(cross(at, east), motionDec * MAS)) };
}

export function whereIs(target: BodyId | Star, sky: Sky): Where {
  let fixed: Vector;
  let distance: number | undefined;
  if (typeof target === 'string') {
    const { vec, dist } = Equator(LIBRARY[target], new Date(sky.instant), observerAt(sky.place), false, true);
    fixed = unit([vec.x, vec.y, vec.z]);
    distance = dist;
  } else {
    const { at, motion } = starTrack(target);
    fixed = unit(add(add(at, scale(motion, sky.years)), sky.drift));
  }
  const vector = apply(sky.turn, fixed);
  return { ...direction(vector), vector, fixed, distance };
}

/**
 * How far the air lifts something, in degrees, by Saemundsson's formula as given
 * by Meeus. Below the horizon it fades out, so that nothing jumps when it sets.
 * The shaders in src/sky do the same for the stars.
 */
export function refraction(altitude: number): number {
  const h = Math.max(-1, altitude);
  const lift = 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * RAD) / 60;
  return altitude < -1 ? (lift * (altitude + 90)) / 89 : lift;
}

/** Where something appears once the air has lifted it. */
export function asSeen({ altitude, azimuth }: Direction): Direction & { readonly vector: Vector } {
  const seen = { altitude: altitude + refraction(altitude), azimuth };
  return { ...seen, vector: toVector(seen) };
}
