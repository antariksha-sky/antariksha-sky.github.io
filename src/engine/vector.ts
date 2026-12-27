/** Directions, and turnings of space. */

const RAD = Math.PI / 180;

export type Vector = readonly [x: number, y: number, z: number];

/** A turning of space, as its three rows. Its inverse is its transpose. */
export type Turn = readonly [Vector, Vector, Vector];

export const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const add = (a: Vector, b: Vector): Vector => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (v: Vector, by: number): Vector => [v[0] * by, v[1] * by, v[2] * by];
export const unit = (v: Vector): Vector => scale(v, 1 / Math.hypot(...v));
export const apply = (t: Turn, v: Vector): Vector => [dot(t[0], v), dot(t[1], v), dot(t[2], v)];
export const inverse = ([a, b, c]: Turn): Turn => [[a[0], b[0], c[0]], [a[1], b[1], c[1]], [a[2], b[2], c[2]]];
/** First the second turn, then the first. */
export const after = (a: Turn, b: Turn): Turn => {
  const [x, y, z] = inverse(b);
  const row = (r: Vector): Vector => [dot(r, x), dot(r, y), dot(r, z)];
  return [row(a[0]), row(a[1]), row(a[2])];
};
/** The angle between two directions, in degrees. It stays exact for small ones. */
export const between = (a: Vector, b: Vector) => Math.atan2(Math.hypot(...cross(a, b)), dot(a, b)) / RAD;

/** Unit vector to a longitude and latitude in degrees, z to the pole. */
export function onSphere(longitude: number, latitude: number): Vector {
  const c = Math.cos(latitude * RAD);
  return [c * Math.cos(longitude * RAD), c * Math.sin(longitude * RAD), Math.sin(latitude * RAD)];
}

export interface Direction {
  /** Degrees above the horizon. */
  readonly altitude: number;
  /** Degrees from north through east. */
  readonly azimuth: number;
}

/** From world axes: x east, y up, z south. */
export function direction([x, y, z]: Vector): Direction {
  return {
    altitude: Math.atan2(y, Math.hypot(x, z)) / RAD,
    azimuth: (Math.atan2(x, -z) / RAD + 360) % 360,
  };
}

export function toVector({ altitude, azimuth }: Direction): Vector {
  const c = Math.cos(altitude * RAD);
  return [c * Math.sin(azimuth * RAD), Math.sin(altitude * RAD), -c * Math.cos(azimuth * RAD)];
}
