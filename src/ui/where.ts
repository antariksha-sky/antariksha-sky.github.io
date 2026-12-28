import type { Height, POINTS, Where } from '../engine/index.ts';
import { asSeen, wordsFor } from '../engine/index.ts';
import { t } from './text.ts';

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
