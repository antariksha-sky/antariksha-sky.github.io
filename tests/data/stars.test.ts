import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONSTELLATIONS } from '../../src/data/constellations.ts';
import * as faint from '../../src/data/faint-stars.ts';
import * as first from '../../src/data/stars.ts';
import { unpack } from '../../src/data/unpack.ts';
import type { Star } from '../../src/engine/index.ts';
import { constellationAt } from '../../src/engine/constellation.ts';
import { onSphere, starTrack } from '../../src/engine/index.ts';

const stars = [first, faint].map((list) => unpack(list.STARS, list.NAMES));
const all = stars.flat();
const byNumber = new Map(all.map((star) => [star.hip, star]));

describe('the star lists', () => {
  it('hold every star to magnitude 6.5 once, brightest first', () => {
    expect(all).toHaveLength(8871);
    expect(byNumber.size).toBe(8871);
    for (const list of stars) list.forEach((star, i) => { expect(star.magnitude).toBeGreaterThanOrEqual(list[i - 1]?.magnitude ?? -2); });
    expect(all.filter(({ name }) => name !== undefined)).toHaveLength(536);
    expect(all[0]).toMatchObject({ hip: 32349, name: 'Sirius', magnitude: -1.44, parallaxError: 0 });
  });

  it('keep the catalogue’s numbers through the packing', () => {
    const { stars: given } = JSON.parse(readFileSync(new URL('../fixtures/stars.json', import.meta.url), 'utf8')) as { stars: (Star & { hip: number })[] };
    let compared = 0;
    for (const star of given) {
      const ours = byNumber.get(star.hip);
      if (!ours) continue;
      compared++;
      expect(Math.abs(ours.ra - star.ra), `HIP ${String(star.hip)}`).toBeLessThan(3e-5);
      expect(Math.abs(ours.dec - star.dec)).toBeLessThan(3e-5);
      expect(Math.abs(ours.motionRa - star.motionRa)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(ours.motionDec - star.motionDec)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(ours.parallax - star.parallax)).toBeLessThan(0.011);
    }
    expect(compared).toBeGreaterThan(8);
  });

  it('put well-known names on the right stars', () => {
    for (const [name, constellation] of [['Betelgeuse', 'Ori'], ['Polaris', 'UMi'], ['Antares', 'Sco'], ['Canopus', 'Car'], ['Vega', 'Lyr'], ['Alkaid', 'UMa'], ['Alula Australis', 'UMa'], ['Fomalhaut', 'PsA']] as const) {
      const star = all.find((s) => s.name === name);
      expect(star && constellationAt(starTrack(star).at), name).toBe(constellation);
    }
  });
});

describe('the constellations', () => {
  it('are the 88 of the IAU, each once', () => {
    expect(CONSTELLATIONS).toHaveLength(88);
    expect(new Set(CONSTELLATIONS.map(([id]) => id)).size).toBe(88);
    // Every one that a place in the sky can belong to has its name here.
    const known = new Set(CONSTELLATIONS.map(([id]) => id));
    for (let ra = 0; ra < 360; ra += 5) for (let dec = -90; dec <= 90; dec += 5) expect(known).toContain(constellationAt(onSphere(ra, dec)));
  });

  it('are drawn between stars of the first list, nearly all their own', () => {
    const numbers = new Set(stars[0]?.map(({ hip }) => hip));
    for (const [id, , lines] of CONSTELLATIONS) {
      const used = [...new Set(lines.match(/\d+/g)?.map(Number))];
      for (const hip of used) expect(numbers, `${id} ${String(hip)}`).toContain(hip);
      const own = used.filter((hip) => { const star = byNumber.get(hip); return star && constellationAt(starTrack(star).at) === id; });
      expect(own.length / used.length, id).toBeGreaterThan(0.6);
      // The IAU's charts of these two have no lines, only a name.
      if (['Men', 'Mic'].includes(id)) { expect(used).toHaveLength(1); continue; }
      for (const path of lines.split(',')) expect(path.trim().split(' ').length, `${id}: ${path}`).toBeGreaterThan(1);
    }
  });
});
