import type { Direction } from '../engine/index.ts';
import { KM_PER_AU } from '../engine/index.ts';
import { t } from './text.ts';

const DAY = 86_400_000;

type Formats = Readonly<Record<'day' | 'full' | 'fields', Intl.DateTimeFormat>>;
const made = new Map<string | undefined, Formats>();

/** The zone in which times are shown. Undefined means the device's own. */
let shown: string | undefined;

function formats(zone = shown): Formats {
  let found = made.get(zone);
  if (!found) {
    const make = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { ...options, ...(zone && { timeZone: zone }) });
    found = {
      day: make({ weekday: 'short', day: 'numeric', month: 'short' }),
      full: make({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }),
      fields: make({ year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }),
    };
    made.set(zone, found);
  }
  return found;
}

/** Whether this browser knows a zone by this name. */
export function knowsZone(zone: string): boolean {
  try {
    return formats(zone) !== undefined;
  } catch {
    return false;
  }
}

/** Shows times in this zone from now on, or in the device's own. */
export function showZone(zone: string | undefined): void {
  shown = zone !== undefined && knowsZone(zone) ? zone : undefined;
}

/** Does some work with times shown in another zone. */
export function inZone<T>(zone: string | undefined, work: () => T): T {
  const before = shown;
  shown = zone;
  try {
    return work();
  } finally {
    shown = before;
  }
}

/** The date and time on a clock in the zone, as if it were UTC. */
function onClock(instant: number, zone = shown): number {
  const field: Record<string, number> = {};
  for (const { type, value } of formats(zone).fields.formatToParts(instant)) field[type] = Number(value);
  const { year = 0, month = 1, day = 1, hour = 0, minute = 0, second = 0 } = field;
  return Date.UTC(year, month - 1, day, hour, minute, second);
}

/** How far the zone's clocks are ahead of UTC, in milliseconds. */
export const offsetAt = (instant: number, zone = shown) => onClock(instant, zone) - Math.floor(instant / 1000) * 1000;

/** The moment when clocks in the zone show this, given as if it were UTC. */
function fromClock(written: number): number {
  // The offset is that of the answer, which the first guess can miss when clocks change nearby.
  const guess = written - offsetAt(written);
  return written - offsetAt(guess);
}

/** A date as the clocks show it, counted from 1 January 1970, and when it begins. */
export const dateOf = (instant: number) => Math.floor(onClock(instant) / DAY);
export const startOf = (date: number) => fromClock(date * DAY);

/** The same time of day on another date. */
export function onDate(date: number, instant: number): number {
  const clock = onClock(instant);
  return fromClock(date * DAY + clock - Math.floor(clock / DAY) * DAY);
}

export function clock(instant: number): string {
  const [hour = 0, minute = ''] = new Date(onClock(instant)).toISOString().slice(11, 16).split(':').map((part, i) => (i ? part : Number(part)));
  return `${String(Number(hour) % 12 || 12)}:${String(minute)}\u00a0${Number(hour) < 12 ? 'am' : 'pm'}`;
}
export const fullDate = (instant: number) => formats().full.format(instant);

/** A time, with its date when that differs from the date of `beside`. It is the minute a clock would show then. */
export function clockNear(instant: number, beside: number): string {
  return dateOf(instant) === dateOf(beside) ? clock(instant) : `${clock(instant)}, ${formats().day.format(instant)}`;
}

export function zoneName(instant: number): string {
  const minutes = Math.round(offsetAt(instant) / 60_000);
  const [h, m] = [Math.floor(Math.abs(minutes) / 60), Math.abs(minutes) % 60];
  return `GMT${minutes < 0 ? '-' : '+'}${String(h)}${m ? `:${String(m).padStart(2, '0')}` : ''}`;
}

/** Whether the clocks shown stand apart from those of the device. */
export const elsewhere = (instant: number) => shown !== undefined && offsetAt(instant) !== inZone(undefined, () => offsetAt(instant));

export function degrees(value: number): string {
  const minutes = Math.round(Math.abs(value) * 60);
  return `${value < 0 && minutes ? '-' : ''}${String(Math.floor(minutes / 60))}°${String(minutes % 60).padStart(2, '0')}′`;
}

export function whereabouts({ altitude, azimuth }: Direction): readonly [height: string, bearing: string] {
  return [degrees(altitude), degrees(azimuth % 360)];
}

/** Right ascension, in hours. */
export function hours(value: number): string {
  const minutes = Math.round(value * 600) % 14_400;
  return `${String(Math.floor(minutes / 600))}h ${((minutes % 600) / 10).toFixed(1)}m`;
}

/** Two decimals are about a kilometre, and five about a metre. */
export function coordinates(latitude: number, longitude: number, decimals = 2): string {
  const one = (value: number, positive: string, negative: string) => `${Math.abs(value).toFixed(decimals)}° ${value < 0 ? negative : positive}`;
  return `${one(latitude, 'N', 'S')}, ${one(longitude, 'E', 'W')}`;
}

/** Kilometres counted as in India. */
export function kilometres(distance: number): string {
  const km = distance * KM_PER_AU;
  if (km < 1e7) return t('{0} lakh km', (km / 1e5).toFixed(2));
  const crore = km / 1e7;
  return t('{0} crore km', crore < 100 ? crore.toFixed(1) : Math.round(crore));
}

const many = (count: number, one: string, more: string) => t(count === 1 ? one : more, count);

/** How long ago the light left. */
export function lightTime(seconds: number): string {
  if (seconds < 10) return t('{0} seconds', seconds.toFixed(1));
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return many(minutes, '{0} minute', '{0} minutes');
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return m ? `${many(h, '{0} hour', '{0} hours')} ${many(m, '{0} minute', '{0} minutes')}` : many(h, '{0} hour', '{0} hours');
}
