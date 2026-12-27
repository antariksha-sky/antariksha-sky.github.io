import { CITIES } from '../data/cities.ts';
import type { findTowns, Town } from '../data/find-town.ts';
import type { LocationSession, Problem } from '../location/session.ts';
import { closeDialog, showDialog } from './dialog.ts';
import { byId } from './dom.ts';
import { clock, coordinates, inZone, knowsZone } from './format.ts';
import { make } from './make.ts';
import { t } from './text.ts';

// The live mode, which 'searching' belongs to, comes in a later step.
const PROBLEMS: Record<Exclude<Problem, 'searching'>, string> = {
  refused: t('Your browser did not allow the reading. The site works without it: pick a place below.'),
  timeout: t('Your device took too long to answer. Try again, or pick a place below.'),
  unavailable: t('Your device could not find its location. Try again, or pick a place below.'),
  unsupported: t('This browser cannot give a location. Pick a place below.'),
};

const STILL_ALLOWED = t('Your browser still allows this site to read your location. We are not using it. To remove the permission, open your browser’s site settings for antariksha-sky.github.io and reset Location.');

/** Whether the device's location is in use, in a few words. It is always on screen. */
function locationUse({ state: { reading, readAt } }: LocationSession): string {
  if (reading) return t('Reading your location now');
  if (readAt !== undefined) return t('Read once at {0}. Not being accessed now', inZone(undefined, () => clock(readAt)));
  return t('Your location is not in use');
}

/** Fills the place button. */
export function drawPlaceButton(session: LocationSession): void {
  byId('place-name').textContent = t(session.state.place.name);
  byId('place-use').textContent = locationUse(session);
}

async function permissionGranted(): Promise<boolean> {
  try {
    return (await navigator.permissions.query({ name: 'geolocation' })).state === 'granted';
  } catch {
    return false;
  }
}

/** A latitude or longitude as typed, or undefined if it is not one. */
function readCoordinate(input: HTMLInputElement, limit: number): number | undefined {
  const text = input.value.trim().replace(',', '.').replace('−', '-');
  const value = /^[+-]?\d+(\.\d+)?$/.test(text) ? Number(text) : NaN;
  return Math.abs(value) <= limit ? value : undefined;
}

/** Connects the place dialog to the session. Returns a function that redraws it. */
export function setUpPlaceDialog(session: LocationSession): () => void {
  const dialog = byId('place-dialog');
  const consent = byId('consent');
  const use = byId('use-location', HTMLButtonElement);
  const refresh = byId('refresh-location', HTMLButtonElement);
  const forget = byId('forget-location', HTMLButtonElement);
  const search = byId('town', HTMLInputElement);
  const found = byId('towns');
  const cities = byId('cities');
  const typed = byId('typed');
  const manual = byId('manual', HTMLFormElement);
  const latitude = byId('latitude', HTMLInputElement);
  const longitude = byId('longitude', HTMLInputElement);
  const manualProblem = byId('manual-problem');
  const permission = byId('place-permission');
  const note = byId('permission-note');

  const pickButton = (name: string, detail: string, latitude: number, longitude: number, zone: string) => {
    const button = make('button', { type: 'button' }, name, ...(detail ? [make('small', {}, detail)] : []));
    button.addEventListener('click', () => {
      // An old browser may not know a zone by its newest name. Then times stay in the device's own.
      session.choose(name, latitude, longitude, knowsZone(zone) ? zone : undefined);
      closeDialog(dialog);
    });
    return button;
  };
  const cityButtons = CITIES.map(([name, lat, lon, zone]) => {
    const button = pickButton(t(name), '', lat, lon, zone);
    button.dataset['name'] = name;
    return button;
  });
  cities.append(...cityButtons);

  /** The long list of towns comes only when this panel is first opened. */
  let find: typeof findTowns | undefined;
  const fetchTowns = () => {
    if (find) return;
    void import('../data/find-town.ts').then((module) => {
      find = module.findTowns;
      list();
    }).catch(() => {
      // Without a connection it cannot be fetched. The short list and typed coordinates still work.
    });
  };
  const regions = 'DisplayNames' in Intl ? new Intl.DisplayNames(['en'], { type: 'region' }) : undefined;
  const whereIs = ({ state, country }: Town) => [state, regions?.of(country) ?? country].filter(Boolean).join(', ');
  function list(): void {
    const typing = search.value.trim().length > 1;
    const towns = typing && find ? find(search.value) : [];
    cities.hidden = typing;
    found.replaceChildren(...towns.map((town) => pickButton(town.name, whereIs(town), town.latitude, town.longitude, town.zone)));
    if (typing && find && towns.length === 0) found.append(make('p', { className: 'quiet' }, t('No town by that name in our list. Try a larger one nearby, or type its latitude and longitude below.')));
  }
  search.addEventListener('input', list);

  const ask = (open: boolean) => {
    consent.hidden = !open;
    draw();
  };

  byId('place-button').addEventListener('click', () => {
    note.hidden = true;
    ask(false);
    search.value = '';
    list();
    showDialog(dialog);
    fetchTowns();
    void permissionGranted().then((granted) => {
      permission.hidden = !granted || session.state.readAt !== undefined;
      permission.textContent = STILL_ALLOWED;
    });
  });
  use.addEventListener('click', () => {
    ask(true);
    byId('consent-continue').focus();
  });
  byId('consent-cancel').addEventListener('click', () => { ask(false); });
  byId('consent-continue').addEventListener('click', () => {
    consent.hidden = true;
    permission.hidden = true;
    session.read();
  });
  refresh.addEventListener('click', () => { session.read(); });
  forget.addEventListener('click', () => { session.forget(); });

  manual.addEventListener('submit', (e) => {
    e.preventDefault();
    const [lat, lon] = [readCoordinate(latitude, 90), readCoordinate(longitude, 180)];
    manualProblem.hidden = lat !== undefined && lon !== undefined;
    if (lat === undefined || lon === undefined) {
      manualProblem.textContent =
        lat === undefined ? t('Latitude must be a number from -90 to 90.') : t('Longitude must be a number from -180 to 180.');
      (lat === undefined ? latitude : longitude).focus();
      return;
    }
    session.choose('Typed coordinates', lat, lon);
    closeDialog(dialog);
  });

  // Say on load if the browser still holds a permission. Asking about it does not read a location.
  byId('permission-close').addEventListener('click', () => { note.hidden = true; });
  void permissionGranted().then((granted) => {
    note.hidden = !granted;
    byId('permission-text').textContent = STILL_ALLOWED;
  });

  // Leave nothing behind for a page restored from the back/forward cache.
  window.addEventListener('pagehide', () => {
    session.forget();
    manual.reset();
    search.value = '';
    list();
    typed.removeAttribute('open');
    consent.hidden = true;
    if (dialog.hasAttribute('open')) closeDialog(dialog);
  });

  function draw(): void {
    const { place, reading, readAt, problem } = session.state;
    const asked = !consent.hidden;
    const held = readAt !== undefined;
    byId('place-now').textContent = `${t(place.name)}, ${coordinates(place.latitude, place.longitude)}`;
    byId('place-status').textContent = t('{0}.', locationUse(session));
    use.hidden = held || reading || asked;
    refresh.hidden = !held || reading || asked;
    forget.hidden = !held && !reading;
    const problemLine = byId('place-problem');
    problemLine.hidden = problem === undefined;
    problemLine.textContent = problem && problem !== 'searching' ? PROBLEMS[problem] : '';
    for (const button of cityButtons) button.setAttribute('aria-pressed', String(place.source !== 'device' && button.dataset['name'] === place.name));
  }
  return draw;
}
