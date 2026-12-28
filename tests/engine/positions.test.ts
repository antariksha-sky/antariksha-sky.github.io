import { readFileSync } from 'node:fs';
import { Refraction } from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import type { Place, Star, Vector } from '../../src/engine/index.ts';
import { Body, GeoVector, Libration } from 'astronomy-engine';
import { constellationAt } from '../../src/engine/constellation.ts';
import { asSeen, between, BODIES, direction, eyeLimit, KM_PER_AU, lightSeconds, lightYears, moonAxes, moonLight, nextDark, refraction, riseSet, skyAt, toVector, unit, whereIs, wordsFor } from '../../src/engine/index.ts';

// Reference places are our own results from JPL's DE440, worked out with Skyfield, with no refraction.
// They share no code with the site. See docs/SOURCES.md, "Used only for testing".
type Pair = readonly [altitude: number, azimuth: number];
const read = <T>(name: string) => JSON.parse(readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), 'utf8')) as T;
const bodies = read<{ places: Pair[]; rows: [instant: number, place: number, seen: Pair[]][] }>('bodies');
const stars = read<{ instants: number[]; stars: (Star & { hip: number; seen: Pair[] })[] }>('stars');
const placeOf = (i: number): Place => ({ latitude: bodies.places[i]?.[0] ?? NaN, longitude: bodies.places[i]?.[1] ?? NaN });

/** Arcminutes between a place of ours and the reference. */
const apart = (ours: Parameters<typeof toVector>[0], [altitude, azimuth]: Pair) => between(toVector(ours), toVector({ altitude, azimuth })) * 60;

const HOME: Place = { latitude: 22.96, longitude: 88.43 };
const at = (text: string) => Date.parse(`${text}+05:30`);
/** Minutes from a clock time of the owner's source. */
const minutesFrom = (instant: number | undefined, text: string) => Math.abs((instant ?? NaN) - at(text)) / 60_000;

describe('the Sun, Moon and planets', () => {
  it('stand where the owner’s own source has them on 2 January 2027 at 5:00 am', () => {
    const sky = skyAt(at('2027-01-02T05:00'), HOME);
    const expected = { sun: [-17.41, 108.12], moon: [38.21, 141.8], mercury: [-18.24, 109.78], venus: [27.22, 123.12], mars: [67.79, 240.33], jupiter: [57.04, 259.4], saturn: [-65.2, 344.76] } as const;
    for (const id of BODIES.slice(0, 7)) {
      const { altitude, azimuth } = whereIs(id, sky);
      const [height, bearing] = expected[id as keyof typeof expected];
      expect(Math.abs(altitude - height), id).toBeLessThan(0.012);
      expect(Math.abs(azimuth - bearing), id).toBeLessThan(0.02);
    }
  });

  it('stay within half an arcminute of JPL’s from 1900 to 2039, and the Moon within 1.2 to 2100, at four places', () => {
    expect(bodies.rows.length).toBeGreaterThan(900);
    for (const [instant, place, seen] of bodies.rows) {
      const sky = skyAt(instant, placeOf(place));
      const late = new Date(instant).getUTCFullYear() >= 2040;
      BODIES.forEach((id, i) => {
        const off = apart(whereIs(id, sky), seen[i] ?? [NaN, NaN]);
        expect(off, `${id} ${new Date(instant).toISOString()} at place ${String(place)}`).toBeLessThan(late && id === 'moon' ? 1.2 : 0.5);
      });
    }
  });

  it('see the Moon from where the visitor stands, not from the middle of the Earth', () => {
    const instant = at('2027-01-02T05:00');
    const [here, there] = [HOME, { latitude: -33.87, longitude: 151.21 }].map((p) => whereIs('moon', skyAt(instant, p)).fixed);
    expect(between(here ?? [0, 0, 1], there ?? [0, 0, 1])).toBeGreaterThan(0.5);
  });
});

describe('the stars', () => {
  it('stay within 0.1 arcminute of Skyfield’s from 1900 to 2100, the fastest ones too', () => {
    expect(stars.stars.length).toBeGreaterThan(12);
    for (const star of stars.stars) {
      stars.instants.forEach((instant, i) => {
        const off = apart(whereIs(star, skyAt(instant, placeOf(i % 4))), star.seen[i] ?? [NaN, NaN]);
        expect(off, `HIP ${String(star.hip)} ${new Date(instant).toISOString()}`).toBeLessThan(0.1);
      });
    }
  });
});

describe('the air', () => {
  it('lifts things as the library does, half a degree at the horizon, and nothing jumps', () => {
    for (let altitude = -90; altitude <= 90; altitude += 0.25) expect(refraction(altitude)).toBeCloseTo(Refraction('normal', altitude), 9);
    expect(refraction(0)).toBeCloseTo(0.48, 1);
    expect(asSeen({ altitude: -0.4, azimuth: 10 }).altitude).toBeGreaterThan(0);
  });
});

describe('rising and setting', () => {
  it('matches the owner’s source for Kanchrapara on 27 December 2026', () => {
    const noon = at('2026-12-27T12:00');
    const sun = riseSet('sun', HOME, noon);
    expect(sun.up).toBe(true);
    expect(minutesFrom(sun.rise, '2026-12-27T06:15')).toBeLessThan(1);
    expect(minutesFrom(sun.set, '2026-12-27T16:59')).toBeLessThan(1);
    const moon = riseSet('moon', HOME, noon);
    expect(moon.up).toBe(false);
    expect(minutesFrom(moon.rise, '2026-12-27T20:42')).toBeLessThan(1);
    expect(moon.set).toBeGreaterThan(moon.rise ?? NaN);
  });

  it('has stars cross the horizon when they do, and knows those that never do', () => {
    const [sirius, , , , polaris] = stars.stars;
    if (!sirius || !polaris) throw new Error('No stars');
    const noon = at('2026-12-27T12:00');
    const { up, rise, set } = riseSet(sirius, HOME, noon);
    expect(up).toBe(false);
    for (const [instant, sign] of [[rise, 1], [set, -1]] as const) {
      const height = (t: number) => asSeen(whereIs(sirius, skyAt(t, HOME))).altitude;
      expect(Math.abs(height(instant ?? NaN))).toBeLessThan(0.01);
      expect(Math.sign(height((instant ?? NaN) + 600_000))).toBe(sign);
    }
    expect(riseSet(polaris, HOME, noon)).toEqual({ up: true, rise: undefined, set: undefined });
    expect(riseSet(polaris, { latitude: -33.87, longitude: 151.21 }, noon)).toEqual({ up: false, rise: undefined, set: undefined });
    expect(riseSet('sun', { latitude: 78, longitude: 15 }, noon)).toEqual({ up: false, rise: undefined, set: undefined });
  });

  it('finds when it is dark, and says when it never is', () => {
    const dark = nextDark(HOME, at('2026-12-27T12:00')) ?? NaN;
    expect(whereIs('sun', skyAt(dark, HOME)).altitude).toBeCloseTo(-16, 1);
    expect(dark).toBeLessThan(at('2026-12-27T19:00'));
    // Midsummer in Reykjavik and in Svalbard.
    expect(nextDark({ latitude: 78, longitude: 15 }, Date.UTC(2026, 5, 21))).toBeUndefined();
  });
});

describe('what the cards tell', () => {
  it('matches the plan’s drawing of Jupiter at 10 pm on 27 December 2026', () => {
    const { distance = NaN, fixed } = whereIs('jupiter', skyAt(at('2026-12-27T22:00'), HOME));
    expect((distance * KM_PER_AU) / 1e7).toBeCloseTo(69.7, 1);
    expect(Math.round(lightSeconds(distance) / 60)).toBe(39);
    expect(constellationAt(fixed)).toBe('Leo');
    expect(riseSet('jupiter', HOME, at('2026-12-27T22:00')).up).toBe(true);
    expect(minutesFrom(riseSet('jupiter', HOME, at('2026-12-27T22:00')).rise, '2026-12-27T20:42')).toBeLessThan(15);
    const { lit, growing } = moonLight(at('2026-12-27T22:00'));
    expect(Math.round(lit * 100)).toBe(82);
    expect(growing).toBe(false);
  });

  it('turns the Moon’s face as its libration says', () => {
    // The library's Libration comes from Meeus and its RotationAxis from the IAU, so they share no formulas.
    const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (let month = 0; month < 240; month += 7) {
      const instant = Date.UTC(2015, month, 3 + (month % 25), 5);
      const { front, east, north } = moonAxes(instant);
      // From the Moon to the Earth's centre.
      const { x, y, z } = GeoVector(Body.Moon, new Date(instant), false);
      const earth = unit([-x, -y, -z]);
      const { elat, elon } = Libration(new Date(instant));
      expect((Math.asin(dot(earth, north)) * 180) / Math.PI).toBeCloseTo(elat, 0);
      const longitude = (Math.atan2(dot(earth, east), dot(earth, front)) * 180) / Math.PI;
      expect(Math.abs(longitude - ((elon + 540) % 360 - 180)), new Date(instant).toISOString()).toBeLessThan(0.2);
    }
  });

  it('lets stars through as the Sun sinks', () => {
    expect(eyeLimit(40)).toBe(-7);
    expect(eyeLimit(0)).toBe(-7);
    expect(eyeLimit(-6)).toBeCloseTo(0.8, 9);
    expect(eyeLimit(-10.5)).toBeCloseTo(3.9, 9);
    expect(eyeLimit(-18)).toBeCloseTo(6.5, 9);
    expect(eyeLimit(-50)).toBe(6.5);
    for (let h = 5; h > -20; h -= 0.1) expect(eyeLimit(h - 0.1)).toBeGreaterThanOrEqual(eyeLimit(h));
  });

  it('leaves a distance out when it was not measured well', () => {
    expect(lightYears(379.21, 0)).toBe(8.6);
    expect(lightYears(7.63, 21)).toBeUndefined();
    expect(lightYears(0, 255)).toBeUndefined();
    expect(lightYears(12, 5)).toBe(270);
  });

  it('puts directions into words', () => {
    expect(wordsFor({ altitude: 17, azimuth: 82 })).toEqual({ height: 'low', point: 'east' });
    expect(wordsFor({ altitude: 85, azimuth: 350 })).toEqual({ height: 'overhead', point: 'north' });
    expect(wordsFor({ altitude: -3, azimuth: 200 })).toEqual({ height: 'below', point: 'south' });
    expect(direction([0, 1, 0]).altitude).toBe(90);
  });
});
