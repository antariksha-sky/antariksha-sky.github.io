import milkyWayUrl from '../assets/milky-way.webp';
import moonUrl from '../assets/moon.webp';
import { CONSTELLATIONS } from '../data/constellations.ts';
import { NAMES, STARS } from '../data/stars.ts';
import type { ListedStar } from '../data/unpack.ts';
import { unpack } from '../data/unpack.ts';
import type { BodyId, Sky, Turn, Vector } from '../engine/index.ts';
import { add, apply, asSeen, BODIES, brightness, cross, eyeLimit, inverse, moonAxes, moonLight, onSphere, scale, starTrack, toVector, unit, whereIs } from '../engine/index.ts';
import { bodyName } from '../ui/names.ts';
import { t } from '../ui/text.ts';
import type { Drawing, Shape, Uniform } from './gl.ts';
import { Camera, Painter } from './gl.ts';
import * as shaders from './shaders.ts';

const RAD = Math.PI / 180;
/** True angular radius of the Sun and Moon, degrees. */
const TRUE_RADIUS = 0.26;
/** They are never drawn smaller than this, so they are larger than life until you zoom in. */
const MIN_RADIUS_PX = 9;
/** How bright the Moon's map is taken to be, from 0 to 255, until it has loaded. */
const MOON_GREY = 150;
/** The planets, from the back to the front, with their colours to the eye. */
const PLANETS: readonly (readonly [id: BodyId, tint: Vector])[] = [
  ['neptune', [0.70, 0.80, 1]],
  ['uranus', [0.78, 0.95, 1]],
  ['saturn', [1, 0.90, 0.70]],
  ['jupiter', [1, 0.95, 0.85]],
  ['mars', [1, 0.60, 0.38]],
  ['mercury', [1, 0.93, 0.85]],
  ['venus', [1, 0.99, 0.94]],
];
/** Sharpness of a point of light, in pixels. */
const POINT = 0.95;
/** The lines of a figure stop this far short of its stars, in degrees. */
const GAP = 0.55;
const HOUR = 3_600_000;
/** Radius of the ring around what is chosen, in pixels. */
const RING = 19;
/** The Sun and Moon need a wider one. */
const WIDE_RING = 27;
/** Where the bodies are drawn. Everything is so far off that only directions matter. */
const FAR = 60;

const numbers = (size: number, values: Iterable<number>) => [size, new Float32Array(values)] as const;

/** Half a sphere, above (1) or below (-1) the horizon, with its rings closest at the horizon. The lower one reaches up a little, for the trees. */
function dome(side: 1 | -1, radius: number): Shape {
  // The colour of the ground differs only around the horizon, so it needs few rings.
  const [around, up] = [96, side > 0 ? 24 : 8];
  const positions: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= up; j++) {
    const altitude = side > 0 ? 90 * (j / up) ** 2 : 1 - 91 * (j / up) ** 2;
    for (let i = 0; i <= around; i++) {
      positions.push(...scale(toVector({ altitude, azimuth: (i / around) * 360 }), radius));
      const a = j * (around + 1) + i;
      if (j < up && i < around) index.push(a, a + 1, a + around + 1, a + 1, a + around + 2, a + around + 1);
    }
  }
  return { kind: 'triangles', corners: { position: numbers(3, positions) }, order: new Uint16Array(index) };
}

/** A whole sphere, seen from inside, with the place of each corner on a map of it. */
function sphere(radius: number): Shape {
  const [around, up] = [96, 48];
  const positions: number[] = [];
  const places: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= up; j++) {
    for (let i = 0; i <= around; i++) {
      positions.push(...scale(onSphere((i / around) * 360 - 180, (j / up) * 180 - 90), radius));
      places.push(i / around, j / up);
      const a = j * (around + 1) + i;
      if (j < up && i < around) index.push(a, a + 1, a + around + 1, a + 1, a + around + 2, a + around + 1);
    }
  }
  return { kind: 'triangles', corners: { position: numbers(3, positions), uv: numbers(2, places) }, order: new Uint16Array(index) };
}

function points(stars: readonly ListedStar[]): Shape {
  const tracks = stars.map(starTrack);
  return {
    kind: 'points',
    corners: {
      position: numbers(3, tracks.flatMap(({ at }) => at)),
      aMotion: numbers(3, tracks.flatMap(({ motion }) => motion)),
      aMagnitude: numbers(1, stars.map(({ magnitude }) => magnitude)),
      aColor: numbers(1, stars.map(({ color }) => color)),
    },
  };
}

/** A square facing the eye, for discs. */
const SQUARE: Shape = {
  kind: 'triangles',
  corners: { position: numbers(3, [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), uv: numbers(2, [0, 0, 1, 0, 1, 1, 0, 1]) },
  order: new Uint16Array([0, 1, 2, 0, 2, 3]),
};

/** Anything in the sky that can be chosen. */
export type Target =
  | { readonly kind: 'body'; readonly id: BodyId }
  | { readonly kind: 'star'; readonly star: ListedStar }
  | { readonly kind: 'constellation'; readonly index: number };

export const sameTarget = (a: Target | undefined, b: Target | undefined) => a?.kind === b?.kind
  && (a?.kind === 'body' ? a.id === (b as typeof a).id : a?.kind === 'star' ? a.star === (b as typeof a).star : a?.index === (b as typeof a)?.index);

/** The figure of a constellation, and the middle of it. */
interface Figure { readonly paths: readonly (readonly ListedStar[])[]; readonly middle: Vector }

/** A name on the sky. Its element is made when it is first shown. */
interface Label {
  readonly text: string;
  readonly kind: string;
  readonly offsetY: number;
  at: Vector;
  element: HTMLElement | undefined;
  shown: boolean;
}
const label = (text: string, kind: string, offsetY = 0): Label => ({ text, kind, offsetY, at: [0, -1, 0], element: undefined, shown: false });

export interface View {
  readonly azimuth: number;
  readonly altitude: number;
  /** Vertical field of view, degrees. */
  readonly fov: number;
  /** How far it is tipped clockwise, degrees. */
  readonly roll: number;
}

interface Disc { middle: Vector; size: number }
const WORLD: Turn = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x));

export class SkyScene {
  private readonly painter: Painter;
  private readonly drawings: readonly Drawing[];
  private readonly camera = new Camera();
  private turn: Turn = WORLD;
  private readonly red = { value: 0 };
  /** What the shaders need to find where a star is seen. */
  private readonly seen = { uUp: { value: [0, 0, 1] } as Uniform, uDrift: { value: [0, 0, 0] } as Uniform, uYears: { value: 0 } };
  private readonly limit = { value: 6 };
  private readonly starScale = { value: 1 };
  private readonly chosenFigure = { value: -1 };
  /** What the shaders need to colour the air. */
  private readonly air = { uSun: { value: [0, -1, 0] } as Uniform, uDaylight: { value: 0 }, uExposure: { value: 1 }, uMoonlight: { value: 0 } };
  private readonly dark = { value: 1 };
  private readonly milkyWay: Uniform = { value: null };
  private readonly ground = { value: 1 };
  private readonly moon = { uLight: { value: [0, 0, 1] } as Uniform, uFront: { value: [0, 0, 1] } as Uniform, uEast: { value: [1, 0, 0] } as Uniform, uNorth: { value: [0, 1, 0] } as Uniform, uDay: { value: 0 } };
  private readonly sunLow = { value: 0 };
  private readonly planets = new Map(PLANETS.map(([id]) => [id, { light: { value: 1 }, reach: { value: 1 }, magnitude: 0 }]));
  /** When the planets' brightness was last worked out. */
  private measured = -Infinity;
  /** Whether the sky brightens with the Sun. */
  private daylight = true;
  /** The faintest that the light of the sky lets through, when the view is wide. */
  private eye = 6.5;
  private readonly discs = Object.fromEntries(BODIES.map((id): [string, Disc] => [id, { middle: [0, -FAR, 0], size: 1 }])) as Record<BodyId, Disc>;
  /** From the Moon to the Sun, in the world. */
  private sunward: Vector = [0, 1, 0];
  private moonTurned: { readonly front: Vector; readonly east: Vector; readonly north: Vector } = { front: [0, 0, 1], east: [1, 0, 0], north: [0, 1, 0] };
  private stars: readonly ListedStar[] = unpack(STARS, NAMES);
  private readonly figures: readonly Figure[];
  private readonly bodyLabels = Object.fromEntries(BODIES.map((id) => [id, label(bodyName(id), 'body', id === 'sun' || id === 'moon' ? 24 : 18)])) as Record<BodyId, Label>;
  private readonly compass: readonly Label[];
  private readonly figureLabels: readonly Label[];
  private starLabels: { readonly star: ListedStar; readonly label: Label }[] = [];
  private readonly marker = label('', 'marker');
  private chosen: Target | undefined;
  private sky: Sky | undefined;
  private width = 1;
  private height = 1;
  private covered = 0;
  private coveredLeft = 0;
  private topRow = 64;
  private sharpness = 2;
  private ratio = 1;

  /** Throws if WebGL is not available. */
  constructor(canvas: HTMLCanvasElement, private readonly labelLayer: HTMLElement, onReady: () => void) {
    // Screens this fine need no smoothing of edges, and phones draw faster without it.
    this.painter = new Painter(canvas, window.devicePixelRatio < 2);
    const { red: uRed, seen } = this;
    const world = () => WORLD;
    const turning = () => this.turn;

    const byNumber = new Map(this.stars.map((star) => [star.hip, star]));
    this.figures = CONSTELLATIONS.map(([id, , lines]) => {
      const paths = lines.split(',').map((path) => path.trim().split(' ').flatMap((hip) => byNumber.get(Number(hip)) ?? []));
      // Serpens lies on both sides of Ophiuchus, so its name goes with its head, the first line.
      const all = [...new Set((id === 'Ser' ? paths.slice(0, 1) : paths).flat())];
      return { paths, middle: unit(all.map((star) => starTrack(star).at).reduce(add, [0, 0, 1e-9])) };
    });
    this.compass = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].map((name, i) => {
      const point = label(t(name), i % 2 ? 'compass minor' : 'compass');
      point.at = toVector({ altitude: -2.2, azimuth: i * 45 });
      return point;
    });
    this.figureLabels = CONSTELLATIONS.map(([, name]) => label(t(name), 'figure'));
    this.nameStars();

    const map: Uniform = { value: null };
    this.painter.picture(milkyWayUrl, map, onReady);
    const starsOf = (shape: Shape): Drawing => ({
      shape, glows: true, place: turning, uniforms: { uRed, ...seen, uLimit: this.limit, uScale: this.starScale },
      vertex: shaders.STAR_VERTEX, fragment: shaders.STAR_FRAGMENT,
    });
    const faint = starsOf(points([]));
    // The sky is there without them, so they come after it.
    void import('../data/faint-stars.ts').then((list) => {
      const more = unpack(list.STARS, list.NAMES);
      faint.shape = points(more);
      this.stars = [...this.stars, ...more];
      this.nameStars();
      onReady();
    }).catch(() => {
      // Without a connection the brighter ones are what there is.
    });

    const ends = this.figures.flatMap(({ paths }, figure) => paths.flatMap((path) => path.slice(1).flatMap((star, i) => {
      const [a, b] = [starTrack(path[i] ?? star), starTrack(star)];
      const long = Math.hypot(...add(a.at, scale(b.at, -1))) / RAD;
      const along = (part: number) => ({
        figure,
        at: add(scale(a.at, 1 - part), scale(b.at, part)),
        motion: add(scale(a.motion, 1 - part), scale(b.motion, part)),
      });
      const gap = Math.min(0.3, GAP / long);
      return [along(gap), along(1 - gap)];
    })));
    const lines: Shape = {
      kind: 'lines',
      corners: {
        position: numbers(3, ends.flatMap(({ at }) => at)),
        aMotion: numbers(3, ends.flatMap(({ motion }) => motion)),
        aFigure: numbers(1, ends.map(({ figure }) => figure)),
      },
    };
    const disc = (id: BodyId, fragment: string, uniforms: Drawing['uniforms'] = {}): Drawing => ({
      shape: SQUARE, place: () => this.discs[id], uniforms: { uRed, ...uniforms }, vertex: shaders.DISC_VERTEX, fragment,
    });
    const moonMap: Uniform = { value: null };
    this.painter.picture(moonUrl, moonMap, onReady, MOON_GREY);
    const planet = ([id, tint]: (typeof PLANETS)[number]): Drawing => {
      const looks = this.planets.get(id);
      return { ...disc(id, shaders.PLANET_FRAGMENT, { uTint: { value: tint }, uLightOf: looks?.light ?? { value: 0 }, uReach: looks?.reach ?? { value: 1 } }), glows: true };
    };
    const air = { uRed, ...this.air };
    // From the back to the front, by distance.
    this.drawings = [
      { shape: dome(1, 100), place: world, uniforms: air, vertex: shaders.SKY_VERTEX, fragment: shaders.DOME_FRAGMENT },
      { shape: sphere(90), glows: true, place: turning, uniforms: { uRed, uMap: map, uGlow: this.milkyWay }, vertex: shaders.MILKY_WAY_VERTEX, fragment: shaders.MILKY_WAY_FRAGMENT },
      { shape: lines, place: turning, uniforms: { uRed, ...seen, uChosen: this.chosenFigure, uDark: this.dark }, vertex: shaders.LINE_VERTEX, fragment: shaders.LINE_FRAGMENT },
      faint,
      starsOf(points(this.stars)),
      ...PLANETS.slice(0, 5).map(planet),
      disc('sun', shaders.SUN_FRAGMENT, { uLow: this.sunLow }),
      ...PLANETS.slice(5).map(planet),
      disc('moon', shaders.MOON_FRAGMENT, { uMap: moonMap, ...this.moon }),
      { shape: dome(-1, 10), place: world, uniforms: { ...air, uClear: this.ground }, vertex: shaders.GROUND_VERTEX, fragment: shaders.GROUND_FRAGMENT },
    ];
  }

  private nameStars(): void {
    const known = new Map(this.starLabels.map((entry) => [entry.star, entry]));
    this.starLabels = this.stars.filter(({ name }) => name !== undefined)
      .map((star) => known.get(star) ?? { star, label: label(star.name ?? '', 'star', 15) })
      .sort((a, b) => a.star.magnitude - b.star.magnitude);
    if (this.sky) this.setSky(this.sky);
  }

  /** Every star that has a name, brightest first. */
  get namedStars(): readonly ListedStar[] {
    return this.starLabels.map(({ star }) => star);
  }

  /** Red night mode. */
  setRed(on: boolean): void {
    this.red.value = on ? 1 : 0;
    if (this.sky) this.setSky(this.sky);
  }

  /** With daylight off, the sky stays dark while the Sun is up, so that the stars behind it show. */
  setDaylight(on: boolean): void {
    this.daylight = on;
    if (this.sky) this.setSky(this.sky);
  }

  /** Whether something this bright shows through the light of the sky. */
  private shows(magnitude: number): boolean {
    return magnitude < this.limit.value;
  }
  private bodyShows(id: BodyId): boolean {
    return this.shows(this.planets.get(id)?.magnitude ?? -Infinity);
  }
  /** What has set lies behind the ground, unless that is see-through. */
  private inTheOpen(at: Vector): boolean {
    return at[1] > -0.005 || this.ground.value < 1;
  }

  /** Marks one thing in the sky. */
  choose(target: Target | undefined): void {
    this.chosen = target;
    this.chosenFigure.value = target?.kind === 'constellation' ? target.index : -1;
  }

  /** Where something is seen now, as a direction from the visitor. */
  vectorOf(target: Target): Vector {
    if (target.kind === 'body') return this.bodyLabels[target.id].at;
    if (target.kind === 'constellation') return this.figureLabels[target.index]?.at ?? [0, 0, -1];
    return this.sky ? asSeen(whereIs(target.star, this.sky)).vector : [0, 0, -1];
  }

  /** The middle of a constellation on the axes of J2000. */
  middleOf(index: number): Vector {
    return this.figures[index]?.middle ?? [0, 0, 1];
  }

  /** What is at a point on the screen, if anything. With only names, stars that have none are passed over. */
  pick(x: number, y: number, onlyNames: boolean): Target | undefined {
    const distance = (at: Vector) => {
      const p = this.project(at);
      return p ? Math.hypot(p.x - x, p.y - y) : Infinity;
    };
    const body = BODIES.map((id) => ({ id, far: distance(this.bodyShows(id) && this.inTheOpen(this.bodyLabels[id].at) ? this.bodyLabels[id].at : [0, 0, 0]) })).sort((a, b) => a.far - b.far)[0];
    if (body && body.far < 28) return { kind: 'body', id: body.id };

    // The brighter of two stars close together is the one that was meant.
    let best: { star: ListedStar; score: number } | undefined;
    for (const star of this.stars) {
      if (!this.shows(star.magnitude + 0.3) || (onlyNames && (star.name === undefined || star.magnitude > 3))) continue;
      const at = this.vectorOf({ kind: 'star', star });
      if (!this.inTheOpen(at)) continue;
      // Under the ground only those with names can be told apart.
      if (at[1] < 0 && star.name === undefined) continue;
      const far = distance(at);
      const score = far + 3 * star.magnitude;
      if (far < (star.name === undefined ? 14 : 24) && score < (best?.score ?? Infinity)) best = { star, score };
    }
    const figure = this.figureLabels.map((l, index) => ({ index, far: l.shown ? distance(l.at) : Infinity })).sort((a, b) => a.far - b.far)[0];
    if (figure && figure.far < 24 && !(best && best.star.magnitude < 3)) return { kind: 'constellation', index: figure.index };
    return best && { kind: 'star', star: best.star };
  }

  /** Pixels at the bottom and left that are hidden. The view is centred on the rest. */
  cover(below: number, left: number): void {
    this.covered = below;
    this.coveredLeft = left;
  }

  /** Height at the top where names would be unreadable. */
  setTop(height: number): void {
    this.topRow = height;
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.ratio = Math.min(window.devicePixelRatio, this.sharpness);
    this.painter.resize(width * this.ratio, height * this.ratio);
  }

  /** Sets the most device pixels to draw for each CSS pixel. */
  setSharpness(limit: number): void {
    this.sharpness = limit;
    this.resize(this.width, this.height);
  }

  setSky(sky: Sky): void {
    this.sky = sky;
    this.turn = sky.turn;
    // The way up on the stars' own axes is the middle row of the turning.
    this.seen.uUp.value = sky.turn[1];
    this.seen.uDrift.value = sky.drift;
    this.seen.uYears.value = sky.years;
    const far: Partial<Record<BodyId, Vector>> = {};
    for (const id of BODIES) {
      const where = whereIs(id, sky);
      const { vector } = asSeen(where);
      far[id] = scale(where.vector, where.distance ?? 1);
      this.bodyLabels[id].at = vector;
      this.discs[id].middle = scale(vector, FAR);
    }
    if (far.sun && far.moon) this.sunward = unit(add(far.sun, scale(far.moon, -1)));
    const turned = moonAxes(sky.instant);
    this.moonTurned = { front: apply(sky.turn, turned.front), east: apply(sky.turn, turned.east), north: apply(sky.turn, turned.north) };
    this.light();
    for (const { star, label: l } of this.starLabels) l.at = asSeen(whereIs(star, sky)).vector;
    this.figureLabels.forEach((l, i) => { l.at = apply(sky.turn, this.middleOf(i)); });
  }

  /** Works out how light the sky is, and so what shows in it. */
  private light(): void {
    const { sky } = this;
    if (!sky) return;
    const sun = this.bodyLabels.sun.at;
    const height = Math.asin(sun[1]) / RAD;
    // At night the red is for eyes used to the dark, so then there is no daylight.
    const day = this.daylight && this.red.value === 0;
    this.eye = day ? eyeLimit(height) : 6.5;
    this.dark.value = clamp((this.eye - 2.5) / 3.5, 0, 1);
    this.air.uDaylight.value = day && height > -19 ? 1 : 0;
    this.air.uSun.value = day ? sun : [0, -1, 0];
    // An eye, or a camera, opens up as the light goes.
    this.air.uExposure.value = 14 + 86 * clamp((0.2 - sun[1]) / 0.4, 0, 1) ** 1.5;
    this.air.uMoonlight.value = moonLight(sky.instant).lit * clamp(this.bodyLabels.moon.at[1] * 3, 0, 1) * this.dark.value;
    this.milkyWay.value = this.dark.value > 0.02 ? 0.62 * this.dark.value ** 2 * (1 - 0.65 * this.air.uMoonlight.value) : null;
    this.moon.uDay.value = day ? clamp((height + 8) / 9, 0, 1) : 0;
    this.sunLow.value = clamp(1 - height / 14, 0, 1) ** 1.5;
    if (Math.abs(sky.instant - this.measured) > 12 * HOUR) {
      this.measured = sky.instant;
      for (const [id, looks] of this.planets) looks.magnitude = brightness(id, sky.instant);
    }
  }

  render(view: View): void {
    const { camera, width, height } = this;
    // Centre the view on the part of the canvas that the panel leaves free.
    camera.aim(toVector(view), view.fov, width, height, -this.coveredLeft / 2, this.covered / 2, view.roll);

    const perPixel = view.fov / height;
    const point = POINT * clamp((0.09 / perPixel) ** 0.3, 1, 1.5);
    this.starScale.value = this.ratio * point;
    // Fainter stars come as the view gets finer, and as the sky gets darker.
    this.limit.value = clamp(5.6 + 2.2 * Math.log2(0.11 / perPixel), 5.6, 8.2) - (6.5 - this.eye);
    this.ground.value = this.chosen && this.vectorOf(this.chosen)[1] < 0 ? 0.72 : 1;
    const radius = Math.max(TRUE_RADIUS, MIN_RADIUS_PX * perPixel) * RAD * FAR;
    this.discs.sun.size = radius * shaders.SUN_REACH;
    this.discs.moon.size = radius * shaders.MOON_REACH;
    for (const [id, { magnitude, light, reach }] of this.planets) {
      light.value = this.shows(magnitude) ? 10 ** (0.38 * (this.limit.value - 2.2 - magnitude)) : 0;
      reach.value = shaders.spread(light.value);
      this.discs[id].size = point * reach.value * perPixel * RAD * FAR;
    }
    // The Moon's face as seen along the line to it, with the top of the screen as up.
    const toward = scale(this.bodyLabels.moon.at, -1);
    const up = apply(inverse(camera.turn), [0, 1, 0]);
    const right = unit(cross(up, toward));
    const facing = (v: Vector): Vector => apply([right, cross(toward, right), toward], v);
    this.moon.uLight.value = facing(this.sunward);
    this.moon.uFront.value = facing(this.moonTurned.front);
    this.moon.uEast.value = facing(this.moonTurned.east);
    this.moon.uNorth.value = facing(this.moonTurned.north);
    this.painter.paint(this.drawings, camera);
    this.placeLabels(perPixel);
  }

  /** Where a direction falls on the screen, or undefined if it is behind the viewer. */
  private project(at: Vector): { x: number; y: number } | undefined {
    const p = this.camera.project(at);
    return p && { x: (p.x * 0.5 + 0.5) * this.width, y: (0.5 - p.y * 0.5) * this.height };
  }

  /** Whether something is in sight now, clear of the panels. */
  inSight(target: Target): boolean {
    const p = this.project(this.vectorOf(target));
    return p !== undefined && p.x > this.coveredLeft + 20 && p.x < this.width - 20 && p.y > this.topRow && p.y < this.height - this.covered - 20;
  }

  private placeLabels(perPixel: number): void {
    const free = this.height - this.covered;
    const taken: { x: number; y: number; half: number }[] = [];
    const show = (l: Label, at: { x: number; y: number } | undefined) => {
      if (at && !l.element) {
        l.element = document.createElement('span');
        l.element.className = `label ${l.kind}`;
        l.element.textContent = l.text;
        this.labelLayer.append(l.element);
      }
      if (at && l.element) {
        l.element.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -50%)`;
        if (l !== this.marker) l.element.classList.toggle('below', l.at[1] < 0 && !l.kind.startsWith('compass'));
      }
      if (l.element && l.shown !== Boolean(at)) l.element.hidden = !at;
      l.shown = Boolean(at);
    };
    /** Writes a name below or above its place, or nowhere if both are taken. */
    const place = (l: Label, wanted: boolean, must = false, offset = l.offsetY) => {
      const p = wanted ? this.project(l.at) : undefined;
      if (!p) { show(l, undefined); return; }
      const half = l.text.length * 4 + 6;
      const inside = (y: number) => p.x > this.coveredLeft + half - 30 && p.x < this.width - half + 30 && y > this.topRow && y < free - 10;
      const room = (y: number) => inside(y) && !taken.some((o) => Math.abs(o.x - p.x) < o.half + half && Math.abs(o.y - y) < 18);
      const options = offset ? [p.y + offset, p.y - offset] : [p.y];
      const y = options.find(room) ?? (must ? options.find(inside) : undefined);
      show(l, y === undefined ? undefined : { x: p.x, y });
      if (y !== undefined) taken.push({ x: p.x, y, half });
    };
    const { chosen } = this;
    for (const id of BODIES) {
      const p = this.project(this.bodyLabels[id].at);
      if (p) taken.push({ x: p.x, y: p.y, half: 4 });
    }
    this.compass.forEach((l, i) => { place(l, perPixel < 0.085 || i % 2 === 0, true); });
    const wide = chosen?.kind === 'body' && (chosen.id === 'sun' || chosen.id === 'moon');
    const ringed = (l: Label) => Math.max(l.offsetY, (wide ? WIDE_RING : RING) + 10);
    for (const id of BODIES) {
      const l = this.bodyLabels[id];
      const told = chosen?.kind === 'body' && chosen.id === id;
      place(l, told || (this.bodyShows(id) && this.inTheOpen(l.at)), true, told ? ringed(l) : undefined);
    }
    for (const { star, label: l } of this.starLabels) if (chosen?.kind === 'star' && chosen.star === star) place(l, true, true, ringed(l));
    // Only a few names at first, and more as the view gets finer.
    const finer = Math.log2(0.11 / perPixel);
    const nameTo = 1.3 + 2 * Math.max(0, finer);
    this.figureLabels.forEach((l, i) => { if (chosen?.kind === 'constellation' && chosen.index === i) place(l, true, true); });
    for (const { star, label: l } of this.starLabels) {
      if (chosen?.kind === 'star' && chosen.star === star) continue;
      place(l, star.magnitude < nameTo && this.shows(star.magnitude + 0.8) && this.inTheOpen(l.at) && (l.at[1] > 0 || star.magnitude < nameTo - 1.5));
    }
    this.figureLabels.forEach((l, i) => {
      if (chosen?.kind === 'constellation' && chosen.index === i) return;
      place(l, l.at[1] > 0 && finer > 0.1 && this.dark.value > 0.4);
    });
    const marked = chosen && chosen.kind !== 'constellation';
    if (marked) this.marker.at = this.vectorOf(chosen);
    const at = marked ? this.project(this.marker.at) : undefined;
    show(this.marker, at && at.y < free + 30 ? at : undefined);
    this.marker.element?.classList.toggle('wide', wide);
  }

  /** What is behind a point on the screen, on the axes of J2000. */
  behind(x: number, y: number): Vector {
    return apply(inverse(this.turn), this.camera.through((x / this.width) * 2 - 1, 1 - (y / this.height) * 2));
  }
}
