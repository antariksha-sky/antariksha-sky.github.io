import { CONSTELLATIONS } from '../data/constellations.ts';
import type { BodyId, Height, Place, POINTS, Sky, Where } from '../engine/index.ts';
import {
  asSeen, between, brightness, constellationAt, KM_PER_AU, lightSeconds, lightYears, moonLight, riseSet, STARS_FROM, whereIs, wordsFor,
} from '../engine/index.ts';
import type { Target } from '../sky/scene.ts';
import { clockNear, hours, kilometres, lightTime, whereabouts } from './format.ts';
import { bodyName } from './names.ts';
import { t } from './text.ts';

export interface Card {
  readonly title: string;
  readonly kind: string;
  /** Plain sentences: where it is, and whether it can be seen. */
  readonly lines: readonly string[];
  readonly facts: readonly Fact[];
  /** The exact numbers, one tap further in. */
  readonly exact: readonly Fact[];
}
export type Fact = readonly [name: string, value: string];

const POINT_NAMES: Readonly<Record<(typeof POINTS)[number], string>> = {
  north: t('north'), 'north-east': t('north-east'), east: t('east'), 'south-east': t('south-east'),
  south: t('south'), 'south-west': t('south-west'), west: t('west'), 'north-west': t('north-west'),
};
const HEIGHTS: Readonly<Record<Height, string>> = {
  below: 'Below the horizon', low: 'Low in the {0}', middle: 'Halfway up in the {0}', high: 'High in the {0}', overhead: 'Almost overhead',
};

/** Where to look, such as "Low in the east". */
export function placeInWords(where: Where): string {
  const { height, point } = wordsFor(asSeen(where));
  return t(HEIGHTS[height], POINT_NAMES[point]);
}

const constellationName = (id: string) => t(CONSTELLATIONS.find(([letters]) => letters === id)?.[1] ?? id);

function times(target: Parameters<typeof riseSet>[0], place: Place, instant: number): Fact[] {
  const { up, rise, set } = riseSet(target, place, instant);
  if (rise === undefined && set === undefined) return [[up ? t('Sets') : t('Rises'), up ? t('Never at this place') : t('Not at this place now')]];
  return [
    ...(rise === undefined ? [] : [[up ? t('Rose') : t('Rises'), clockNear(rise, instant)] as const]),
    ...(set === undefined ? [] : [[t('Sets'), clockNear(set, instant)] as const]),
  ];
}

const sunHeight = (sky: Sky) => whereIs('sun', sky).altitude;

/** Whether it can be seen now, in one sentence. */
function seeing(id: BodyId, where: Where, sky: Sky): string {
  const { altitude } = asSeen(where);
  if (id === 'sun') return altitude > 0 ? t('Never look at it directly, or through anything without a proper solar filter.') : t('It is night here.');
  if (altitude < 0) return t('You can’t see it now.');
  if (id === 'moon') return moonLight(sky.instant).lit < 0.02 ? t('It is too close to the Sun to see now.') : t('You can see it with your eyes alone.');
  if (between(where.vector, whereIs('sun', sky).vector) < 10) return t('It is too close to the Sun to see now.');
  if (sunHeight(sky) > STARS_FROM) return t('The sky is too bright to see it well now.');
  if (id === 'uranus') return t('You need binoculars to see it.');
  if (id === 'neptune') return t('You need a telescope to see it.');
  return t('You can see it with your eyes alone.');
}

const exactPlace = (where: Where): Fact[] => {
  const [height, bearing] = whereabouts(asSeen(where));
  const [x, y, z] = where.fixed;
  return [
    [t('Height above the horizon'), height],
    [t('Bearing, from north through east'), bearing],
    [t('Right ascension (J2000)'), hours(((Math.atan2(y, x) / Math.PI) * 12 + 24) % 24)],
    [t('Declination (J2000)'), whereabouts({ altitude: (Math.atan2(z, Math.hypot(x, y)) / Math.PI) * 180, azimuth: 0 })[0]],
  ];
};

function bodyCard(id: BodyId, sky: Sky): Card {
  const where = whereIs(id, sky);
  const { distance = NaN } = where;
  const light = moonLight(sky.instant);
  return {
    title: bodyName(id),
    kind: id === 'sun' ? t('Our star') : id === 'moon' ? t('The Earth’s moon') : t('Planet'),
    lines: [t('{0}.', placeInWords(where)), seeing(id, where, sky)],
    facts: [
      ...(id === 'moon' ? [[t('Lit'), t(light.growing ? '{0}%, and growing' : '{0}%, and shrinking', Math.round(light.lit * 100))] as const] : []),
      ...times(id, sky.place, sky.instant),
      [t('Distance'), kilometres(distance)],
      [t('Its light left'), t('{0} ago', lightTime(lightSeconds(distance)))],
      [t('In front of'), constellationName(constellationAt(where.fixed))],
    ],
    exact: [
      ...exactPlace(where),
      [t('Distance'), id === 'moon' ? t('{0} km', Math.round(distance * KM_PER_AU).toLocaleString('en-IN')) : t('{0} times the Earth to the Sun', distance.toFixed(3))],
      [t('Brightness (magnitude)'), brightness(id, sky.instant).toFixed(1)],
    ],
  };
}

function starCard(star: Extract<Target, { kind: 'star' }>['star'], sky: Sky): Card {
  const where = whereIs(star, sky);
  const years = lightYears(star.parallax, star.parallaxError);
  const far = years?.toLocaleString('en-IN');
  const up = asSeen(where).altitude > 0;
  const dark = sunHeight(sky) <= STARS_FROM;
  return {
    title: star.name ?? t('Star HIP {0}', star.hip),
    kind: t('Star in {0}', constellationName(constellationAt(where.fixed))),
    lines: [
      t('{0}.', placeInWords(where)),
      !up ? t('You can’t see it now.') : !dark ? t('The sky is too bright to see it well now.')
        : star.magnitude < 3 ? t('You can see it with your eyes alone.') : t('You need a dark place, away from town lights, to see it.'),
    ],
    facts: [
      ...times(star, sky.place, sky.instant),
      ...(far === undefined
        ? [[t('Distance'), t('Not well measured')] as const]
        : [[t('Distance'), t('About {0} light years', far)] as const, [t('Its light left'), t('About {0} years ago', far)] as const]),
    ],
    exact: [
      ...exactPlace(where),
      [t('Brightness (magnitude)'), star.magnitude.toFixed(2)],
      [t('Number in the Hipparcos catalogue'), String(star.hip)],
    ],
  };
}

function constellationCard(index: number, sky: Sky, middle: Where): Card {
  const { altitude } = asSeen(middle);
  const dark = sunHeight(sky) <= STARS_FROM;
  return {
    title: t(CONSTELLATIONS[index]?.[1] ?? ''),
    kind: t('Constellation'),
    lines: [
      t('{0}.', placeInWords(middle)),
      altitude < 0 ? t('You can’t see it now.') : !dark ? t('The sky is too bright to see it well now.')
        : CONSTELLATIONS[index]?.[2].includes(' ') ? t('Follow the blue lines from star to star.') : t('Its stars are faint, and our source draws no lines between them.'),
    ],
    facts: [],
    exact: exactPlace(middle),
  };
}

/** What the card says about something in the sky. */
export function describe(target: Target, sky: Sky, middleOf: (index: number) => Where): Card {
  if (target.kind === 'body') return bodyCard(target.id, sky);
  if (target.kind === 'star') return starCard(target.star, sky);
  return constellationCard(target.index, sky, middleOf(target.index));
}
