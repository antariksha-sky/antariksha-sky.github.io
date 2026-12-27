import type { Star } from '../engine/index.ts';

/** Bytes for each star. */
const EACH = 18;

/** A star as the lists hold it. */
export interface ListedStar extends Star {
  /** Its number in the Hipparcos catalogue. */
  readonly hip: number;
  readonly name: string | undefined;
  /** How bright it looks. Smaller is brighter. */
  readonly magnitude: number;
  /** Colour index B-V: about -0.3 is blue-white, 0.6 is white, 1.6 is orange. */
  readonly color: number;
  /** Error of the parallax, in percent of it. 255 stands for that and more. */
  readonly parallaxError: number;
}

/** Reads a list made by scripts/stars.py. */
export function unpack(packed: string, names: string): ListedStar[] {
  const bytes = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0));
  const data = new DataView(bytes.buffer);
  const named = new Map(names.split('|').map((entry) => {
    const space = entry.indexOf(' ');
    return [Number(entry.slice(0, space)), entry.slice(space + 1)] as const;
  }));
  return Array.from({ length: bytes.length / EACH }, (_, i) => {
    const at = i * EACH;
    // The star's number is spread over the spare bits of three others.
    const [ra, dec, magnitude] = [data.getUint32(at, true), data.getUint32(at + 4, true), data.getUint16(at + 16, true)];
    return {
      hip: (ra >>> 24) | ((dec >>> 24) << 8) | ((magnitude >>> 12) << 16),
      name: named.get(i),
      ra: ((ra & 0xffffff) / 2 ** 24) * 360,
      dec: ((dec & 0xffffff) / (2 ** 24 - 1)) * 180 - 90,
      motionRa: data.getInt16(at + 8, true),
      motionDec: data.getInt16(at + 10, true),
      parallax: data.getUint16(at + 12, true) / 50,
      parallaxError: data.getUint8(at + 14),
      color: data.getUint8(at + 15) / 80 - 0.5,
      magnitude: (magnitude & 0xfff) / 100 - 2,
    };
  });
}
