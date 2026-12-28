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
float height;
vec4 seen() {
  vec3 p = normalize(position + aMotion * uYears + uDrift);
  float s = clamp(dot(p, uUp), -1.0, 1.0);
  float altitude = degrees(asin(s));
  height = s;
  float h = max(altitude, -1.0);
  float lift = 1.02 / tan(radians(h + 10.3 / (h + 5.11))) / 60.0;
  if (altitude < -1.0) lift *= (altitude + 90.0) / 89.0;
  vec3 up = uUp - s * p;
  float l = length(up);
  if (l > 1e-5) p = p * cos(radians(lift)) + up / l * sin(radians(lift));
  return projectionMatrix * modelViewMatrix * vec4(p * 60.0, 1.0);
}`;

/**
 * Daylight: sunlight scattered once by the air, worked out along each line of
 * sight at the corners of the dome and blended between them. The air is thin
 * gas (Rayleigh), a little haze (Mie) and ozone, with values for a very clear
 * day, and twice the usual ozone, which keeps dusk blue. Lengths are in kilometres.
 */
const AIR = /* glsl */ `
uniform vec3 uSun;
uniform float uDaylight;
varying vec3 vDirection;
varying vec3 vGas;
varying vec3 vHaze;

const float EARTH = 6360.0;
const float TOP = 6440.0;
const vec3 GAS = vec3(5.8e-3, 13.5e-3, 33.1e-3);
const float HAZE = 1.8e-3;
const vec3 OZONE = vec3(1.3e-3, 3.76e-3, 0.17e-3);

float exitAt(vec3 p, vec3 d) {
  float b = dot(p, d);
  return -b + sqrt(max(0.0, b * b - dot(p, p) + TOP * TOP));
}
/** Density of gas, haze and ozone at a height. */
vec3 airAt(float h) {
  return vec3(exp(-h / 8.0), exp(-h / 1.2), max(0.0, 1.0 - abs(h - 25.0) / 15.0));
}
vec3 thinning(vec3 depth) {
  return exp(-(GAS * depth.x + HAZE * 1.1 * depth.y + OZONE * depth.z));
}
void scatter(vec3 d) {
  vGas = vec3(0.0);
  vHaze = vec3(0.0);
  if (uDaylight < 0.5) return;
  vec3 eye = vec3(0.0, EARTH + 0.2, 0.0);
  float far = exitAt(eye, d);
  vec3 depth = vec3(0.0);
  float before = 0.0;
  for (int i = 1; i <= 20; i++) {
    // Short steps near the eye, where the air is thickest.
    float t = far * pow(float(i) / 20.0, 2.0);
    float stride = t - before;
    vec3 p = eye + d * (before + stride * 0.5);
    before = t;
    vec3 here = airAt(length(p) - EARTH) * stride;
    depth += here;
    // Nothing reaches air that is in the shadow of the Earth. The edge of the shadow is softened.
    float along = dot(p, uSun);
    float clear = along > 0.0 ? 1.0 : smoothstep(EARTH - 12.0, EARTH + 6.0, sqrt(max(0.0, dot(p, p) - along * along)));
    if (clear <= 0.0) continue;
    float reach = exitAt(p, uSun) / 8.0;
    vec3 inward = vec3(0.0);
    for (int j = 0; j < 8; j++) inward += airAt(max(0.0, length(p + uSun * reach * (float(j) + 0.5)) - EARTH)) * reach;
    vec3 light = thinning(depth + inward) * clear;
    vGas += light * here.x;
    vHaze += light * here.y;
  }
  // Light scattered more than once is mostly blue and fills the shadows. This share is a rough stand-in for it.
  vGas = (vGas + 0.16 * depth.x * thinning(depth * 0.5 + vec3(1.0, 0.2, 25.0) * (1.5 - uSun.y)) * smoothstep(-0.17, 0.12, uSun.y)) * GAS;
  vHaze *= HAZE;
}`;

export const SKY_VERTEX = /* glsl */ `${AIR}
void main() {
  vDirection = position;
  scatter(normalize(vec3(position.x, max(position.y, 0.001), position.z)));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** The ground needs the colour of the sky at the horizon above it, for its haze. */
export const GROUND_VERTEX = /* glsl */ `${AIR}
void main() {
  vDirection = position;
  scatter(normalize(vec3(position.x, 0.03 * length(position.xz) + 0.001, position.z)));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const TONE = /* glsl */ `${PAINT}
uniform vec3 uSun;
uniform float uDaylight;
uniform float uExposure;
uniform float uMoonlight;
varying vec3 vDirection;
varying vec3 vGas;
varying vec3 vHaze;

float noise(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

/** Light scattered toward the eye, given the cosine of the angle from the Sun. */
vec3 scattered(float c) {
  float gas = 0.0597 * (1.0 + c * c);
  float g = 0.78;
  float haze = 0.1194 * (1.0 - g * g) * (1.0 + c * c) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * c, 1.5));
  return vGas * gas + vHaze * haze;
}
vec3 tone(vec3 light) {
  // Between day and night the light that is left overhead is bluer than one scattering makes it.
  vec3 dusk = mix(vec3(0.76, 1.0, 1.12), vec3(1.0), clamp(uSun.y * 5.0 + 0.2, 0.0, 1.0));
  return pow(1.0 - exp(-light * dusk * uExposure), vec3(1.0 / 2.2));
}
/** Even the darkest night has a faint light of its own, more of it near the horizon, and more under the Moon. */
vec3 night(float y) {
  float low = 1.0 - max(y, 0.0);
  low *= low;
  low *= low;
  return mix(vec3(0.012, 0.016, 0.027), vec3(0.046, 0.056, 0.080), low) + uMoonlight * mix(vec3(0.012, 0.022, 0.048), vec3(0.030, 0.042, 0.066), low);
}
/** The air above a direction. Laid over the night like a second light, so that dusk ends with no step. */
vec3 air(float y, float c) {
  vec3 dark = night(y);
  return uDaylight > 0.5 ? 1.0 - (1.0 - dark) * (1.0 - tone(scattered(c))) : dark;
}`;

export const DOME_FRAGMENT = /* glsl */ `${TONE}
void main() {
  vec3 d = normalize(vDirection);
  gl_FragColor = paint(air(d.y, dot(d, uSun)) + (noise(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

/**
 * Open land with a far line of trees. It is only a drawing, the same everywhere, and the trees stand less than
 * half a degree high, so that they hide next to nothing. While something below the horizon is chosen, it is see-through.
 */
export const GROUND_FRAGMENT = /* glsl */ `${TONE}
uniform float uClear;
float smoothNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(noise(i), noise(i + vec2(1.0, 0.0)), f.x), mix(noise(i + vec2(0.0, 1.0)), noise(i + 1.0), f.x), f.y);
}
void main() {
  vec3 d = normalize(vDirection);
  float w = fwidth(d.y);
  float trees = 0.0;
  if (d.y > -2.0 * w) {
    vec2 around = normalize(d.xz);
    trees = 0.0055 * (0.55 * smoothNoise(around * 14.0) * smoothNoise(around * 60.0 + 9.0) * 1.6 + 0.30 * smoothNoise(around * 260.0) + 0.15 * smoothNoise(around * 900.0));
  }
  float land = 1.0 - smoothstep(trees - w, trees + w, d.y);
  if (land <= 0.0) discard;

  float sun = uDaylight * smoothstep(-0.10, 0.40, uSun.y);
  float down = max(-d.y, 0.0);
  // The land as a flat plain, with fields that blur into each other far away.
  vec2 at = d.xz / (down + 0.02);
  float fields = 0.5;
  if (sun > 0.0) fields = mix(0.5, smoothNoise(at * 1.7) * 0.55 + smoothNoise(at * 5.3) * 0.30 + smoothNoise(at * 17.0) * 0.15, smoothstep(0.0, 0.22, down));
  vec3 grass = mix(vec3(0.15, 0.185, 0.095), vec3(0.33, 0.34, 0.19), fields);
  vec3 tree = vec3(0.10, 0.135, 0.085);
  float far = smoothstep(0.004, -0.004, d.y);
  vec3 dark = vec3(0.012, 0.014, 0.017) * (1.0 + 0.8 * fields + 1.6 * uMoonlight);
  vec3 color = mix(dark, mix(tree, grass, far), sun);
  // What is far off fades into the colour of the air in front of it.
  vec3 level = normalize(vec3(d.x, 0.03, d.z));
  float haze = exp(-down * 9.0);
  color = mix(color, air(0.03, dot(level, uSun)), mix(haze * 0.30, haze * 0.52, sun));
  gl_FragColor = paint(color + (noise(gl_FragCoord.xy) - 0.5) / 255.0, land * uClear);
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
uniform float uGlow;
varying vec2 vUv;
void main() { gl_FragColor = paint(texture2D(uMap, vUv).rgb, uGlow); }`;

/** How far the light of a point spreads on the screen, in units of its sharpness, for its strength. The same as in scene.ts. */
export const spread = (light: number) => Math.sqrt(2 * Math.log(Math.max(1.5, light * 40))) * (1 + 2.2 * Math.min(1, Math.max(0, Math.log(light / 2) / 5)));

/**
 * A point of light as an eye or a camera sees it: a small sharp core that is dimmer or brighter,
 * never a disc. Bright ones burn white in the middle, keep their colour at the rim, and have a faint halo.
 */
const SHINE = /* glsl */ `
vec3 shine(vec3 tint, float light, float reach, float r) {
  float strong = clamp(log(max(light, 0.001) / 2.0) / 5.0, 0.0, 1.0);
  float x = r * reach / (1.0 + 0.8 * strong);
  float edge = 1.0 - r;
  float halo = 0.45 * strong * edge * edge * edge * edge;
  return 1.0 - exp(-tint * (light / (1.0 + light / 14.0) * exp(-0.5 * x * x) + halo));
}`;

export const STAR_VERTEX = /* glsl */ `${SEEN}
attribute float aMagnitude;
attribute float aColor;
uniform float uLimit;
uniform float uScale;
varying float vLight;
varying float vReach;
varying vec3 vColor;
void main() {
  gl_Position = seen();
  // Near the horizon light comes through more air, which dims it.
  float air = min(12.0, 1.0 / (max(height, 0.0) + 0.025 * exp(-11.0 * max(height, 0.0)))) - 1.0;
  float magnitude = aMagnitude + 0.10 * air;
  float shown = clamp((uLimit - magnitude) / 1.2, 0.0, 1.0);
  vLight = shown * pow(10.0, 0.38 * (uLimit - 2.2 - magnitude));
  vReach = sqrt(2.0 * log(max(1.5, vLight * 40.0))) * (1.0 + 2.2 * clamp(log(max(vLight, 0.001) / 2.0) / 5.0, 0.0, 1.0));
  gl_PointSize = 2.0 * uScale * vReach;
  // Colour index: about -0.3 is blue-white, 0.6 is white, 1.6 is orange. To the eye the colours are faint.
  vColor = mix(vec3(0.74, 0.84, 1.0), vec3(1.0, 0.97, 0.93), clamp((aColor + 0.2) / 0.8, 0.0, 1.0));
  vColor = mix(vColor, vec3(1.0, 0.74, 0.50), clamp((aColor - 0.6) / 1.1, 0.0, 1.0));
  vColor *= mix(vec3(1.0), vec3(1.0, 0.82, 0.62), air / 11.0);
  if (shown <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const STAR_FRAGMENT = /* glsl */ `${PAINT}${SHINE}
varying float vLight;
varying float vReach;
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r >= 1.0) discard;
  gl_FragColor = paint(shine(vColor, vLight, vReach, r), 1.0);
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
uniform float uDark;
varying float vChosen;
void main() { gl_FragColor = paint(mix(vec3(0.60, 0.70, 0.88), vec3(0.48, 0.70, 1.0), vChosen), mix(0.22 * uDark, 0.80, vChosen)); }`;

export const DISC_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const DISC = /* glsl */ `${PAINT}
varying vec2 vUv;`;

/** How far the squares of the Sun and Moon reach, in radii, to hold the glare around them. */
export const SUN_REACH = 7;
export const MOON_REACH = 5;

/** Too bright to look at: a white disc that melts into its own glare, and turns golden as it sinks. */
export const SUN_FRAGMENT = /* glsl */ `${DISC}
uniform float uLow;
void main() {
  float r = length(vUv) * ${SUN_REACH.toFixed(1)};
  float w = fwidth(r) + 0.06;
  float edge = max(0.0, 1.0 - r / ${SUN_REACH.toFixed(1)});
  float disc = 1.0 - smoothstep(1.0 - w, 1.0 + w, r);
  float glare = 0.75 * exp(-max(r - 1.0, 0.0) * 1.5) + 0.22 * edge * edge;
  vec3 color = mix(vec3(1.0, 0.99, 0.95), vec3(1.0, 0.93, 0.74), uLow);
  gl_FragColor = paint(mix(mix(color, vec3(1.0, 0.66, 0.32), uLow), color, disc), max(disc, glare));
}`;

/**
 * The Moon's own face, from a map, lit from where the Sun is. Which side faces us, and which way is up, are computed.
 * By day only the lit part shows, and the sky in front of it washes out the rest.
 */
export const MOON_FRAGMENT = /* glsl */ `${DISC}
uniform sampler2D uMap;
uniform vec3 uLight;
uniform vec3 uFront;
uniform vec3 uEast;
uniform vec3 uNorth;
uniform float uDay;
void main() {
  vec2 p = vUv * ${MOON_REACH.toFixed(1)};
  float r2 = dot(p, p);
  float r = sqrt(r2);
  float w = fwidth(r);
  float disc = 1.0 - smoothstep(1.0 - w, 1.0 + w * 0.5, r);
  vec3 normal = vec3(p, sqrt(max(0.0, 1.0 - r2)));
  vec3 on = vec3(dot(normal, uFront), dot(normal, uEast), dot(normal, uNorth));
  vec2 place = vec2(atan(on.y, max(on.x, 0.001)) / radians(200.0), asin(clamp(on.z, -1.0, 1.0)) / radians(180.0)) + 0.5;
  vec3 ground = texture2D(uMap, place).rgb;
  // The Moon has no soft edges like a ball: its dust sends light back the way it came.
  float lit = smoothstep(-0.03, 0.22, dot(normal, uLight));
  vec3 face = pow(ground, vec3(1.25)) * 1.55;
  vec3 color = face * (lit + 0.045);
  float alpha = mix(disc, disc * lit * clamp(face.g * 0.95, 0.0, 1.0), uDay);
  color = mix(color, vec3(0.97, 0.98, 1.0), uDay);
  // The light around it at night, by how much of it is lit.
  float edge = max(0.0, 1.0 - r / ${MOON_REACH.toFixed(1)});
  float glow = (1.0 - uDay) * (0.5 + 0.5 * uLight.z) * 0.20 * edge * edge * edge;
  gl_FragColor = paint(mix(vec3(0.75, 0.82, 0.95), color, disc), max(alpha, glow));
}`;

/** To the eye a planet is a point like a star, only steadier. It does not grow into a globe here. */
export const PLANET_FRAGMENT = /* glsl */ `${PAINT}${SHINE}
varying vec2 vUv;
uniform vec3 uTint;
uniform float uLightOf;
uniform float uReach;
void main() {
  float r = length(vUv);
  if (r >= 1.0) discard;
  gl_FragColor = paint(shine(uTint, uLightOf, uReach, r), 1.0);
}`;
