import { describe, expect, it } from 'vitest';
import { clock, clockNear, coordinates, dateOf, degrees, elsewhere, fullDate, hours, inZone, kilometres, lightTime, onDate, startOf, zoneName } from '../../src/ui/format.ts';

const at = (text: string) => Date.parse(text);

describe('times', () => {
  it('are those of the place’s own clocks', () => {
    const instant = at('2026-12-27T16:30:00Z');
    inZone('Asia/Kolkata', () => {
      expect(clock(instant)).toBe('10:00\u00a0pm');
      expect(fullDate(instant)).toBe('Sun, 27 Dec 2026');
      expect(zoneName(instant)).toBe('GMT+5:30');
      expect(clockNear(at('2026-12-27T23:15:40Z'), instant)).toBe('4:45\u00a0am, Mon 28 Dec');
    });
    inZone('America/New_York', () => { expect(clock(instant)).toBe('11:30\u00a0am'); });
    inZone('UTC', () => {
      expect(clock(at('2026-12-27T00:05:00Z'))).toBe('12:05\u00a0am');
      expect(clock(at('2026-12-27T12:05:00Z'))).toBe('12:05\u00a0pm');
      expect(elsewhere(instant)).toBe(inZone(undefined, () => zoneName(instant)) !== 'GMT+0');
    });
  });

  it('find the start of a day, also where clocks change', () => {
    inZone('Australia/Sydney', () => {
      const day = dateOf(at('2027-04-04T00:00:00Z'));
      expect((startOf(day + 1) - startOf(day)) / 3_600_000).toBe(25);
      expect(clock(startOf(day))).toBe('12:00\u00a0am');
      expect(clock(onDate(day, at('2027-01-01T04:30:00Z')))).toBe('3:30\u00a0pm');
    });
    // Before 1970 as well, when counting goes backwards.
    inZone('Asia/Kolkata', () => { expect(fullDate(startOf(dateOf(at('1950-08-15T12:00:00Z'))))).toBe('Tue, 15 Aug 1950'); });
  });
});

describe('numbers', () => {
  it('are written plainly', () => {
    expect(degrees(-0.5)).toBe('-0°30′');
    expect(degrees(17.999)).toBe('18°00′');
    expect(hours(5.5)).toBe('5h 30.0m');
    expect(hours(23.99999)).toBe('0h 0.0m');
    expect(coordinates(-33.87, 151.21)).toBe('33.87° S, 151.21° E');
    expect(kilometres(0.0026)).toBe('3.89 lakh km');
    expect(kilometres(4.66)).toBe('69.7 crore km');
    expect(kilometres(30)).toBe('449 crore km');
    expect(lightTime(1.28)).toBe('1.3 seconds');
    expect(lightTime(2330)).toBe('39 minutes');
    expect(lightTime(3600)).toBe('1 hour');
    expect(lightTime(14_520)).toBe('4 hours 2 minutes');
  });
});
