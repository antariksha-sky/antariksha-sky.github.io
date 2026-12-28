/** When things rise and set, and when it gets dark. */
import { Body, SearchAltitude, SearchRiseSet } from 'astronomy-engine';
import type { BodyId, Place, Star } from './core.ts';
import { asSeen, LIBRARY, observerAt, skyAt, whereIs } from './core.ts';

const DAY = 86_400_000;

export interface RiseSet {
  readonly up: boolean;
  /** The rise before now if it is up, or else the next one. */
  readonly rise: number | undefined;
  /** The set after that rise. */
  readonly set: number | undefined;
}

/** The moment, forward or back, when something crosses the horizon in the way asked for. */
function crossing(target: BodyId | Star, place: Place, from: number, rising: boolean, days: number): number | undefined {
  if (typeof target === 'string') {
    // The upper edge of the Sun or Moon on a flat horizon, with average refraction.
    return SearchRiseSet(LIBRARY[target], observerAt(place), rising ? 1 : -1, new Date(from), days)?.date.getTime();
  }
  const isUp = (instant: number) => asSeen(whereIs(target, skyAt(instant, place))).altitude > 0;
  const STEP = 10 * 60_000 * Math.sign(days);
  let before = isUp(from);
  for (let t = from; Math.abs(t - from) < Math.abs(days) * DAY; t += STEP) {
    const next = isUp(t + STEP);
    if (next !== before && (days > 0 ? next : before) === rising) {
      let [a, b] = [t, t + STEP];
      while (Math.abs(b - a) > 1000) {
        const middle = (a + b) / 2;
        if (isUp(middle) === before) a = middle;
        else b = middle;
      }
      return b;
    }
    before = next;
  }
  return undefined;
}

export function riseSet(target: BodyId | Star, place: Place, instant: number): RiseSet {
  // The Moon can take almost 25 hours from one rise to the next.
  const REACH = 1.1;
  const rose = crossing(target, place, instant, true, -REACH);
  const setBefore = crossing(target, place, instant, false, -REACH);
  const up = rose === undefined && setBefore === undefined
    ? asSeen(whereIs(target, skyAt(instant, place))).altitude > 0
    : (rose ?? -Infinity) > (setBefore ?? -Infinity);
  const rise = up ? rose : crossing(target, place, instant, true, REACH);
  return { up, rise, set: crossing(target, place, up ? instant : rise ?? instant, false, REACH) };
}

/** The Sun's height, in degrees, below which most stars can be seen. */
export const STARS_FROM = -6;

/** The next moment in the evening when it is properly dark, or as dark as that night gets. Undefined where it stays light. */
export function nextDark(place: Place, instant: number): number | undefined {
  for (const height of [-16, -12, STARS_FROM - 0.2]) {
    const found = SearchAltitude(Body.Sun, observerAt(place), -1, new Date(instant), 1.1, height);
    if (found) return found.date.getTime();
  }
  return undefined;
}
