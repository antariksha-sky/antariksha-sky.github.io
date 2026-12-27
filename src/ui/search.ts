/** The list of what can be found in the sky. Its code comes when it is first opened. */
import { CONSTELLATIONS } from '../data/constellations.ts';
import type { ListedStar } from '../data/unpack.ts';
import { BODIES } from '../engine/index.ts';
import type { Target } from '../sky/scene.ts';
import { make } from './make.ts';
import { bodyName } from './names.ts';
import { t } from './text.ts';

const MOST = 40;
/** Letters only, without the marks on them, so that "Nuchuang" finds Nüchuang. */
const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

interface Entry { readonly name: string; readonly plain: string; readonly target: Target }

function entries(stars: readonly ListedStar[]): Entry[] {
  const one = (name: string, target: Target): Entry => ({ name, plain: plain(name), target });
  return [
    ...BODIES.map((id) => one(bodyName(id), { kind: 'body', id })),
    ...CONSTELLATIONS.map(([, name], index) => one(t(name), { kind: 'constellation', index })),
    ...stars.map((star) => one(star.name ?? '', { kind: 'star', star })),
  ];
}

/** Fills the list with what fits the words typed, or with the Sun, Moon and planets. */
export function drawResults(
  list: HTMLElement, typed: string, stars: readonly ListedStar[], where: (target: Target) => string, chosen: (target: Target) => void,
): void {
  const wanted = plain(typed);
  const all = entries(stars);
  const starts = all.filter((e) => e.plain.startsWith(wanted));
  const inside = all.filter((e) => !e.plain.startsWith(wanted) && e.plain.includes(` ${wanted}`));
  const found = wanted === '' ? all.slice(0, BODIES.length) : [...starts, ...inside].slice(0, MOST);
  list.replaceChildren(...found.map(({ name, target }) => {
    const kind = target.kind === 'star' ? t('Star. ') : target.kind === 'constellation' ? t('Constellation. ') : '';
    const button = make('button', { type: 'button' }, name, make('small', {}, kind + where(target)));
    button.addEventListener('click', () => { chosen(target); });
    return button;
  }));
  if (found.length === 0) list.append(make('p', { className: 'quiet' }, t('Nothing by that name. Try the first letters of a planet, star or constellation.')));
}
