/** Everything the shaders draw is driven by computed directions. */


/** Every colour ends here. In red night mode only its brightness is kept, as dim red. */
const PAINT = /* glsl */ `
uniform float uRed;
vec4 paint(vec3 color, float alpha) {
  float light = dot(color, vec3(0.30, 0.55, 0.15));
  return vec4(mix(color, vec3(0.62, 0.05, 0.0) * light, uRed), alpha);
}`;

/** Finds where a star is seen. The first part follows whereIs, and the second refraction, both in src/engine/core.ts. */
const SEEN = /* glsl */ `
uniform vec3 uUp;
uniform vec3 uDrift;
uniform float uYears;
attribute vec3 aMotion;
vec4 seen() {
  vec3 p = normalize(position + aMotion * uYears + uDrift);
  float s = clamp(dot(p, uUp), -1.0, 1.0);
  float altitude = degrees(asin(s));
  float h = max(altitude, -1.0);
  float lift = 1.02 / tan(radians(h + 10.3 / (h + 5.11))) / 60.0;
  if (altitude < -1.0) lift *= (altitude + 90.0) / 89.0;
  vec3 up = uUp - s * p;
  float l = length(up);
  if (l > 1e-5) p = p * cos(radians(lift)) + up / l * sin(radians(lift));
  return projectionMatrix * modelViewMatrix * vec4(p * 60.0, 1.0);
}`;

/** The sky is near black at every hour, and a little lighter near the horizon, so that up and down are clear. */
export const HEIGHT_VERTEX = /* glsl */ `
varying vec3 vDirection;
void main() {
  vDirection = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const NOISE = /* glsl */ `
varying vec3 vDirection;
float noise(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`;

export const DOME_FRAGMENT = /* glsl */ `${PAINT}${NOISE}
void main() {
  float low = pow(1.0 - max(normalize(vDirection).y, 0.0), 4.0);
  vec3 color = mix(vec3(0.020, 0.025, 0.036), vec3(0.052, 0.064, 0.088), low);
  gl_FragColor = paint(color + (noise(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

/** The ground is see-through, so that what has set can still be found. */
export const GROUND_FRAGMENT = /* glsl */ `${PAINT}${NOISE}
void main() {
  float down = -normalize(vDirection).y;
  float edge = 1.0 - smoothstep(0.0, fwidth(down) * 1.5, down);
  gl_FragColor = paint(mix(vec3(0.010, 0.012, 0.016), vec3(0.20, 0.23, 0.29), edge), 0.74);
}`;

/** The place on the map is worked out at the corners only, since this covers the whole screen. */
export const MILKY_WAY_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export const MILKY_WAY_FRAGMENT = /* glsl */ `${PAINT}
uniform sampler2D uMap;
varying vec2 vUv;
void main() { gl_FragColor = paint(vec3(0.68, 0.72, 0.84), texture2D(uMap, vUv).r * 0.42); }`;

export const STAR_VERTEX = /* glsl */ `${SEEN}
attribute float aMagnitude;
attribute float aColor;
uniform float uLimit;
uniform float uScale;
varying float vAlpha;
varying vec3 vColor;
void main() {
  gl_Position = seen();
  float shown = clamp((uLimit - aMagnitude) / 1.2, 0.0, 1.0);
  gl_PointSize = uScale * (1.9 + 1.25 * max(0.0, 5.0 - aMagnitude));
  vAlpha = shown * clamp(1.15 - aMagnitude * 0.12, 0.35, 1.0);
  // Colour index: about -0.3 is blue-white, 0.6 is white, 1.6 is orange.
  vColor = mix(vec3(0.70, 0.81, 1.0), vec3(1.0, 0.97, 0.92), clamp((aColor + 0.2) / 0.8, 0.0, 1.0));
  vColor = mix(vColor, vec3(1.0, 0.72, 0.47), clamp((aColor - 0.6) / 1.1, 0.0, 1.0));
  if (shown <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const STAR_FRAGMENT = /* glsl */ `${PAINT}
varying float vAlpha;
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = paint(vColor, smoothstep(1.0, 0.45, r) * vAlpha);
}`;

/** The lines of the constellations. Those of the chosen one stand out. */
export const LINE_VERTEX = /* glsl */ `${SEEN}
attribute float aFigure;
uniform float uChosen;
varying float vChosen;
void main() {
  vChosen = abs(aFigure - uChosen) < 0.5 ? 1.0 : 0.0;
  gl_Position = seen();
}`;

export const LINE_FRAGMENT = /* glsl */ `${PAINT}
varying float vChosen;
void main() { gl_FragColor = paint(mix(vec3(0.62, 0.68, 0.80), vec3(0.48, 0.70, 1.0), vChosen), mix(0.34, 0.95, vChosen)); }`;

export const DISC_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** Discs leave a thin margin in their square, for a smooth edge. */
export const MARGIN = 1.15;
const DISC = /* glsl */ `${PAINT}
varying vec2 vUv;`;

export const SUN_FRAGMENT = /* glsl */ `${DISC}
void main() {
  float r = length(vUv) * ${MARGIN.toFixed(2)};
  float w = fwidth(r);
  gl_FragColor = paint(vec3(1.0, 0.90, 0.62), 1.0 - smoothstep(1.0 - w, 1.0 + w, r));
}`;

/** The Moon's lit part follows from the direction of the Sun, so its phase is the computed one. */
export const MOON_FRAGMENT = /* glsl */ `${DISC}
uniform vec3 uLight;
void main() {
  vec2 p = vUv * ${MARGIN.toFixed(2)};
  float r2 = dot(p, p);
  float r = sqrt(r2);
  float w = fwidth(r);
  vec3 normal = vec3(p, sqrt(max(0.0, 1.0 - r2)));
  float lit = smoothstep(-0.02, 0.08, dot(normal, uLight));
  vec3 color = mix(vec3(0.13, 0.145, 0.175), vec3(0.94, 0.94, 0.91), lit);
  gl_FragColor = paint(color, 1.0 - smoothstep(1.0 - w, 1.0 + w, r));
}`;

/** How far the square of a planet reaches, in radii of its disc, to hold Saturn's ring. */
export const PLANET_REACH = 2.4;

/** Planets as small plain discs in their familiar colours. */
export const PLANET_FRAGMENT = /* glsl */ `${DISC}
uniform vec3 uTint;
uniform float uRing;
void main() {
  vec2 p = vUv * ${PLANET_REACH.toFixed(1)};
  float r = length(p);
  float w = fwidth(r);
  float disc = 1.0 - smoothstep(1.0 - w, 1.0 + w, r);
  // A tilted ring, passing behind the disc above and in front of it below.
  vec2 q = mat2(0.94, 0.34, -0.34, 0.94) * p;
  float e = length(vec2(q.x, q.y * 3.2));
  float ring = smoothstep(1.35 - w, 1.35 + w, e) * (1.0 - smoothstep(2.2 - w, 2.2 + w, e)) * uRing;
  ring *= q.y > 0.0 ? 1.0 - disc : 1.0;
  gl_FragColor = paint(mix(uTint, uTint * 0.8, ring), max(disc, ring * 0.9));
}`;

