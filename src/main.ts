import './style.css';
import type { Sky, Where } from './engine/index.ts';
import { asSeen, BODIES, direction, nextDark, riseSet, skyAt, STARS_FROM, whereIs } from './engine/index.ts';
import { LocationSession } from './location/session.ts';
import { Look } from './sky/look.ts';
import type { Target } from './sky/scene.ts';
import { sameTarget, SkyScene } from './sky/scene.ts';
import type { Fact } from './ui/card.ts';
import { closeDialog, showDialog } from './ui/dialog.ts';
import { byId } from './ui/dom.ts';
import { clock, clockNear, dateOf, elsewhere, fullDate, onDate, showZone, startOf, zoneName } from './ui/format.ts';
import { make } from './ui/make.ts';
import { bodyName } from './ui/names.ts';
import { Pace, SETTLED } from './ui/pace.ts';
import { drawPlaceButton, setUpPlaceDialog } from './ui/place-dialog.ts';
import { t } from './ui/text.ts';
import { placeInWords } from './ui/where.ts';

const DAY = 86_400_000;
const MINUTE = 60_000;
/** The years in which the positions have been checked. */
const [FIRST_YEAR, LAST_YEAR] = [1900, 2100];
const EARLIEST = Date.UTC(FIRST_YEAR, 0, 2);
const LATEST = Date.UTC(LAST_YEAR, 11, 30);
const LIVE_REFRESH_MS = 10_000;
/** Rising and setting take some working out, so while the time slides they follow only this often. */
const CARD_EVERY_MS = 200;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => reducedMotion.matches;

let instant = Date.now();
/** Whether the time shown follows the clock. */
let live = true;
/** Whether the sky brightens with the Sun. */
let daylight = true;
let sky: Sky;
let stale = true;
let scheduled = false;
let scene: SkyScene | undefined;
let chosen: Target | undefined;
let cardAt = -Infinity;
/** Pixels of the sky hidden at the bottom and at the left. They follow the panels smoothly. */
let covered: readonly [below: number, left: number] = [0, 0];
let coverTo = covered;
let coveredAt = 0;
const pace = new Pace();
let settling: ReturnType<typeof setTimeout> | undefined;

const view = byId('view', HTMLCanvasElement);
const slider = byId('slider', HTMLInputElement);
const card = byId('card');
const searchDialog = byId('search-dialog');
const dateDialog = byId('date-dialog');

const session = new LocationSession('geolocation' in navigator ? navigator.geolocation : undefined, Date.now, () => {
  showZone(session.state.place.zone);
  drawPlaceButton(session);
  drawPlace();
  refresh();
});
const drawPlace = setUpPlaceDialog(session);

function schedule(): void {
  if (scheduled || document.hidden) return;
  scheduled = true;
  requestAnimationFrame(frame);
}

/** Marks everything computed as out of date. */
function refresh(): void {
  stale = true;
  schedule();
}

function setTime(to: number | undefined): void {
  live = to === undefined;
  instant = to === undefined ? Date.now() : Math.max(EARLIEST, Math.min(LATEST, to));
  refresh();
}

const text = (id: string, value: string) => {
  const element = byId(id);
  if (element.textContent !== value) element.textContent = value;
};

/** Says why there are no stars, or few. */
function drawDayNote(): void {
  const sun = whereIs('sun', sky).altitude;
  const daytime = sun > -0.8;
  const moon = daytime && asSeen(whereIs('moon', sky)).altitude > 15 && moonCanShow();
  const note = daytime ? t(daylight ? 'It is daytime. The stars are there, but you can’t see them now.' : 'It is daytime. Daylight is off here, so that the stars show.')
    : sun > STARS_FROM ? t('It is still too bright for most stars.') : '';
  text('show-stars', daylight ? t('Show stars') : t('Show daylight'));
  byId('day-note').hidden = note === '';
  text('day-text', moon ? t('{0} The Moon may be visible.', note) : note);
}
/** A thin Moon near the Sun is lost in its light. */
function moonCanShow(): boolean {
  const [sun, moon] = [whereIs('sun', sky).vector, whereIs('moon', sky).vector];
  return sun[0] * moon[0] + sun[1] * moon[1] + sun[2] * moon[2] < Math.cos((35 * Math.PI) / 180);
}

function drawTime(): void {
  text('clock', clock(instant));
  text('date', fullDate(instant));
  const { zone, name } = session.state.place;
  text('zone', zone === undefined ? (session.state.place.source === 'device' ? '' : t('Your device’s time, {0}', zoneName(instant)))
    : elsewhere(instant) ? t('In {0}, {1}', name, zoneName(instant)) : '');
  byId('now').setAttribute('aria-pressed', String(live));
  // The slider holds the day shown, from its first minute to its last. Where clocks change, a day has 23 or 25 hours.
  const day = dateOf(instant);
  const from = startOf(day);
  slider.max = String((startOf(day + 1) - from) / MINUTE - 1);
  slider.value = String(Math.floor((instant - from) / MINUTE));
  slider.setAttribute('aria-valuetext', `${clock(instant)}, ${fullDate(instant)}`);
}

const middleOf = (index: number): Where => {
  const fixed = scene?.middleOf(index) ?? [0, 0, 1];
  const [x, y, z] = fixed;
  return whereIs({ ra: (Math.atan2(y, x) / Math.PI) * 180, dec: (Math.asin(z) / Math.PI) * 180, motionRa: 0, motionDec: 0, parallax: 0 }, sky);
};
const whereOf = (target: Target) => placeInWords(target.kind === 'constellation' ? middleOf(target.index) : whereIs(target.kind === 'body' ? target.id : target.star, sky));

const rows = (facts: readonly Fact[]) => facts.map(([name, value]) => make('div', {}, make('dt', {}, name), make('dd', {}, value)));

/** What the cards say comes right after the sky, so that the sky need not wait for it. */
let describe: typeof import('./ui/card.ts').describe | undefined;
const getCards = async () => { ({ describe } = await import('./ui/card.ts')); };

function drawCard(target: Target): void {
  if (!describe) return;
  cardAt = performance.now();
  const { title, kind, lines, facts, exact } = describe(target, sky, middleOf);
  text('card-title', title);
  text('card-kind', kind);
  text('card-lines', lines.join(' '));
  byId('card-facts').hidden = facts.length === 0;
  byId('card-facts').replaceChildren(...rows(facts));
  byId('card-exact').replaceChildren(...rows(exact));
}

/** Where a browser draws no sky, the positions are listed. */
function drawFallback(): void {
  byId('fallback-list').replaceChildren(...BODIES.map((id) => {
    const { up, rise, set } = riseSet(id, session.state.place, instant);
    const next = up ? set : rise;
    const when = next === undefined ? '' : t(up ? ', sets {0}' : ', rises {0}', clockNear(next, instant));
    return make('p', {}, make('b', {}, bodyName(id)), t(': {0}{1}', placeInWords(whereIs(id, sky)), when));
  }));
}

function update(): void {
  sky = skyAt(instant, session.state.place);
  scene?.setSky(sky);
  drawTime();
  drawDayNote();
  if (chosen && (live || performance.now() - cardAt > CARD_EVERY_MS)) drawCard(chosen);
  if (!scene) drawFallback();
}

function frame(now: number): void {
  scheduled = false;
  clearTimeout(settling);
  if (pace.begin(now)) scene?.setSharpness(pace.limit);
  let more = look.step(now);
  if (stale) {
    stale = false;
    update();
  }
  if (covered !== coverTo) {
    const rest = calm() ? 0 : Math.exp(-Math.max(0, now - coveredAt) / 110);
    const [below, left] = [(coverTo[0] - covered[0]) * rest, (coverTo[1] - covered[1]) * rest];
    covered = Math.hypot(below, left) < 1 ? coverTo : [coverTo[0] - below, coverTo[1] - left];
    scene?.cover(...covered);
    more = true;
  }
  coveredAt = now;
  scene?.render(look);
  byId('card-face').hidden = !chosen || !scene || more || scene.inSight(chosen);
  if (pace.frame(now, more, window.devicePixelRatio)) {
    scene?.setSharpness(pace.limit);
    more = true;
  }
  if (more) schedule();
  // Once nothing moves, whatever was drawn with fewer pixels is drawn again with all of them.
  else {
    settling = setTimeout(() => {
      if (chosen) drawCard(chosen);
      if (!pace.settle()) return;
      scene?.setSharpness(pace.limit);
      schedule();
    }, SETTLED);
  }
}

/** Shows the card for something in the sky, or puts the card away. */
function choose(target: Target | undefined): void {
  if (target && !describe) {
    getCards().then(() => { choose(target); }, () => undefined);
    return;
  }
  const another = target && !sameTarget(target, chosen);
  chosen = target;
  scene?.choose(target);
  card.hidden = !target;
  document.body.classList.toggle('telling', Boolean(target));
  if (target && another) {
    byId('card-more').removeAttribute('open');
    byId('card-body').scrollTop = 0;
    drawCard(target);
  }
  refresh();
}

function face(target: Target): void {
  if (scene) look.goTo(direction(scene.vectorOf(target)), Math.min(look.fov, target.kind === 'constellation' ? 55 : wideView()));
}

const look = new Look(view, calm, schedule, (x, y) => {
  // With a card open, a tap on the sky closes it, unless it is clearly on something else.
  const target = scene?.pick(x, y, chosen !== undefined);
  choose(target && !sameTarget(target, chosen) ? target : undefined);
});

/** Measures what stands over the sky. The heights grow with the visitor's text size. */
function resize(): void {
  const { clientWidth, clientHeight } = byId('sky');
  scene?.resize(clientWidth, clientHeight);
  const top = byId('top').getBoundingClientRect();
  scene?.setTop(top.bottom + 4);
  const panel = byId('panel').getBoundingClientRect();
  const told = card.getBoundingClientRect();
  const beside = !card.hidden && told.width < clientWidth * 0.8;
  const below = !card.hidden && !beside ? card.offsetHeight : panel.height > 0 ? clientHeight - panel.top : 0;
  coverTo = [below, beside ? told.right : 0];
  refresh();
}

const wideView = () => (view.clientWidth < view.clientHeight ? 88 : view.clientHeight < 521 ? 58 : 70);

/** It starts facing the Sun, or else the Moon, or else a bright planet, or else south, where most rise highest. */
function firstLook(): void {
  const seen = (['sun', 'moon', 'venus', 'jupiter', 'saturn', 'mars', 'mercury'] as const).map((id) => asSeen(whereIs(id, sky)));
  const up = seen.find(({ altitude }, i) => altitude > (i === 0 ? 0 : 8));
  look.fov = wideView();
  look.azimuth = up?.azimuth ?? (session.state.place.latitude < 0 ? 0 : 180);
  // Keep some ground in view, so that it is clear which way is down.
  const half = (look.fov * (1 - coverTo[0] / view.clientHeight)) / 2;
  look.altitude = Math.max(10, Math.min(half - 3, Math.max(24, up?.altitude ?? 0)));
}

try {
  scene = new SkyScene(view, byId('labels'), refresh);
  view.addEventListener('webglcontextrestored', refresh);
} catch {
  view.hidden = true;
  byId('fallback').hidden = false;
  for (const id of ['search-button', 'show-stars', 'daylight']) byId(id).hidden = true;
}
showZone(session.state.place.zone);
drawPlaceButton(session);
drawPlace();

byId('now').addEventListener('click', () => { setTime(undefined); });
byId('day-back').addEventListener('click', () => { setTime(onDate(dateOf(instant) - 1, instant)); });
byId('day-forward').addEventListener('click', () => { setTime(onDate(dateOf(instant) + 1, instant)); });
slider.addEventListener('input', () => { setTime(startOf(dateOf(instant)) + Number(slider.value) * MINUTE); });
byId('see-tonight').addEventListener('click', () => {
  const dark = nextDark(session.state.place, instant);
  if (dark !== undefined) setTime(dark);
  else text('day-text', t('It does not get dark here on this day.'));
});

byId('card-close').addEventListener('click', () => { choose(undefined); });
byId('card-face').addEventListener('click', () => { if (chosen) face(chosen); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && chosen && !document.querySelector('dialog[open]')) choose(undefined);
});

/** The card goes away with a swipe down on its head. */
{
  const head = byId('card-head');
  let from: number | undefined;
  const move = (dy: number) => { card.style.transform = dy > 0 ? `translateY(${String(dy)}px)` : ''; };
  head.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('button')) return;
    from = e.clientY;
    head.setPointerCapture(e.pointerId);
  });
  head.addEventListener('pointermove', (e) => { if (from !== undefined) move(e.clientY - from); });
  for (const type of ['pointerup', 'pointercancel'] as const) {
    head.addEventListener(type, (e) => {
      if (from === undefined) return;
      const far = type === 'pointerup' && e.clientY - from > 50;
      from = undefined;
      move(0);
      if (far) choose(undefined);
    });
  }
}

/** The list of names comes only when it is first asked for. */
const search = byId('search', HTMLInputElement);
let drawResults: typeof import('./ui/search.ts').drawResults | undefined;
const list = () => {
  if (!scene) return;
  drawResults?.(byId('results'), search.value, scene.namedStars, whereOf, (target) => {
    closeDialog(searchDialog);
    choose(target);
    // The card changes how much of the sky is free.
    resize();
    face(target);
  });
};
byId('search-button').addEventListener('click', () => {
  search.value = '';
  showDialog(searchDialog);
  list();
  if (drawResults) return;
  void import('./ui/search.ts').then((module) => {
    ({ drawResults } = module);
    list();
  }).catch(() => {
    byId('results').textContent = t('The list could not be fetched. Check your connection and try again.');
  });
});
search.addEventListener('input', list);

const [dayField, monthField, yearField] = [byId('date-day', HTMLInputElement), byId('date-month', HTMLSelectElement), byId('date-year', HTMLInputElement)];
byId('date-button').addEventListener('click', () => {
  const shown = new Date(dateOf(instant) * DAY);
  dayField.value = String(shown.getUTCDate());
  monthField.value = String(shown.getUTCMonth() + 1);
  yearField.value = String(shown.getUTCFullYear());
  byId('date-problem').hidden = true;
  showDialog(dateDialog);
});
byId('date-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const [d, m, y] = [Number(dayField.value.trim()), Number(monthField.value), Number(yearField.value.trim())];
  const wanted = new Date(Date.UTC(y, m - 1, d));
  const problem = !(y >= FIRST_YEAR && y <= LAST_YEAR) ? t('The year must be from {0} to {1}.', FIRST_YEAR, LAST_YEAR)
    : wanted.getUTCMonth() !== m - 1 || wanted.getUTCDate() !== d ? t('That month has no such day.') : '';
  byId('date-problem').hidden = problem === '';
  text('date-problem', problem);
  if (problem) return;
  closeDialog(dateDialog);
  setTime(onDate(wanted.getTime() / DAY, instant));
});

byId('more-button').addEventListener('click', () => { showDialog(byId('more-dialog')); });
byId('red').addEventListener('click', () => {
  const on = document.documentElement.classList.toggle('red');
  byId('red').setAttribute('aria-pressed', String(on));
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', on ? '#050000' : '#07090d');
  scene?.setRed(on);
  schedule();
});

for (const id of ['daylight', 'show-stars']) {
  byId(id).addEventListener('click', () => {
    daylight = !daylight;
    byId('daylight').setAttribute('aria-pressed', String(daylight));
    scene?.setDaylight(daylight);
    refresh();
  });
}

/** The introduction comes once. That it was seen is the only thing this site ever stores. */
const intro = byId('intro');
const SEEN = 'introduction-seen';
byId('intro-close').addEventListener('click', () => { closeDialog(intro); });
byId('intro-again').addEventListener('click', () => {
  closeDialog(byId('more-dialog'));
  showDialog(intro);
});
try {
  if (localStorage.getItem(SEEN) === null) {
    showDialog(intro);
    localStorage.setItem(SEEN, 'yes');
  }
} catch {
  // A browser that stores nothing could not remember it, and would show it every time.
}

for (const dialog of document.querySelectorAll<HTMLElement>('dialog')) {
  dialog.querySelector('.close')?.addEventListener('click', () => { closeDialog(dialog); });
  // A tap beside the panel closes it.
  dialog.addEventListener('click', (e) => { if (e.target === dialog) closeDialog(dialog); });
}

setInterval(() => { if (live && !document.hidden) setTime(undefined); }, LIVE_REFRESH_MS);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (live) setTime(undefined); else schedule(); } });

// The sky is worked out once before the first look, which depends on it.
stale = false;
update();
resize();
firstLook();
scene?.cover(...(covered = coverTo));
byId('loading').hidden = true;
getCards().catch(() => {
  // Without a connection it is asked for again at the first tap.
});
const sized = 'ResizeObserver' in window ? new ResizeObserver(resize) : undefined;
for (const id of ['sky', 'panel', 'card', 'top']) sized?.observe(byId(id));
window.addEventListener('resize', resize);
