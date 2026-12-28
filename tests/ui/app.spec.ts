import { readdirSync, readFileSync, statSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { undrawn } from './undrawn.ts';

const open = async (page: Page, time: string, path = '/') => {
  await page.clock.install({ time: new Date(`${time}+05:30`) });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(path);
  await expect(page.locator('#date')).toContainText('20');
};
const NIGHT = '2026-12-27T22:00:00';

/** Lets the page's own clock run until the names on the sky stand still. The browser tells of changed sizes in its own time, not by that clock. */
async function settle(page: Page): Promise<void> {
  const places = () => page.locator('#labels').evaluate((e) => [...e.children].map((c) => (c as HTMLElement).style.transform).join());
  for (let still = 0, before = ''; still < 3;) {
    await page.clock.runFor(500);
    // An observer reports in the browser's next real frame, after it has told the page of changed sizes.
    await page.evaluate(() => new Promise<void>((done) => { new IntersectionObserver((_, seen) => { seen.disconnect(); done(); }).observe(document.body); }));
    const now = await places();
    still = now === before ? still + 1 : 0;
    before = now;
  }
}

async function find(page: Page, name: string): Promise<void> {
  await page.locator('#search-button').click();
  await page.locator('#search').fill(name);
  await page.locator('#results').getByRole('button', { name: new RegExp(`^${name}`) }).first().click();
  await expect(page.locator('#card-title')).toHaveText(name);
  await settle(page);
}
const fact = (page: Page, name: string) => page.locator('#card-facts > div', { has: page.getByText(name, { exact: true }) }).locator('dd');

/** The colours of a part of the screen, as shown. */
async function pixels(page: Page, clip: { x: number; y: number; width: number; height: number }): Promise<number[]> {
  const shot = (await page.screenshot({ clip })).toString('base64');
  const other = await page.context().newPage();
  const found = await other.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    const context = canvas.getContext('2d');
    context?.drawImage(image, 0, 0);
    return [...(context?.getImageData(0, 0, image.width, image.height).data ?? [])];
  }, shot);
  await other.close();
  return found;
}
const middleOf = async (thing: Locator) => {
  const box = await thing.boundingBox();
  if (!box) throw new Error('Not on the screen');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test('opens on the sky above Kanchrapara now, and follows the clock', async ({ page }) => {
  await open(page, NIGHT);
  await expect(page.locator('#place-button')).toContainText(/Kanchrapara\s*Your location is not in use/);
  await expect(page.locator('#clock')).toHaveText('10:00 pm');
  await expect(page.locator('#date')).toHaveText('Sun, 27 Dec 2026');
  await expect(page.locator('#now')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#day-note')).toBeHidden();
  await expect(page.locator('.label.body', { hasText: 'Jupiter' })).toBeVisible();
  await page.clock.runFor('02:00');
  await expect(page.locator('#clock')).toHaveText('10:02 pm');
});

test('says when it is daytime, and goes to tonight', async ({ page }) => {
  await undrawn(page);
  await open(page, '2026-12-27T12:00:00');
  await expect(page.locator('#day-text')).toHaveText('It is daytime. The stars are there, but you can’t see them now.');
  await page.locator('#see-tonight').click();
  await expect(page.locator('#day-note')).toBeHidden();
  await expect(page.locator('#clock')).toHaveText(/^6:1\d\spm$/);
  await expect(page.locator('#now')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#now').click();
  await expect(page.locator('#clock')).toHaveText('12:00 pm');
});

test('has a sky as light as the hour, and dark by day when asked', async ({ page }) => {
  test.slow();
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  // The typical colour of a strip of sky, away from names and stars.
  const strip = async () => {
    await settle(page);
    const colors = await pixels(page, { x: Math.round(width * 0.1), y: Math.round(height * 0.32), width: Math.round(width * 0.2), height: 20 });
    return [0, 1, 2].map((channel) => colors.filter((_, i) => i % 4 === channel).sort((a, b) => a - b)[Math.floor(colors.length / 8)] ?? NaN) as [number, number, number];
  };
  await open(page, '2026-12-27T12:00:00');
  const [red, , blue] = await strip();
  expect(blue).toBeGreaterThan(120);
  expect(blue).toBeGreaterThan(red + 20);
  // No planet can be seen, but one that is looked for is still marked.
  await expect(page.locator('.label.body:visible').filter({ hasNotText: 'Sun' })).toHaveCount(0);
  await find(page, 'Venus');
  await expect(page.locator('#card-lines')).toContainText('The sky is too bright to see it well now.');
  await expect(page.locator('.marker')).toBeVisible();
  await page.locator('#card-close').click();
  await page.locator('#more-button').click();
  await page.locator('#daylight').click();
  await page.locator('#more-dialog .close').click();
  // The Milky Way stands there then.
  expect(Math.max(...await strip())).toBeLessThan(blue * 0.75);
  await expect(page.locator('.label.star:visible').first()).toBeVisible();
  await expect(page.locator('#day-text')).toContainText('Daylight is off here, so that the stars show.');
  // The button beside the line does the same.
  await page.locator('#show-stars').click();
  await expect(page.locator('#daylight')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#show-stars')).toHaveText('Show stars');
  await page.locator('#slider').fill(String(17 * 60 + 5));
  const dusk = Math.max(...await strip());
  expect(dusk).toBeLessThan(blue);
  await page.locator('#slider').fill(String(23 * 60));
  const night = Math.max(...await strip());
  expect(night).toBeLessThan(45);
  expect(dusk).toBeGreaterThan(night + 15);
});

test.describe('on a first visit', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test('introduces itself once, and again when asked', async ({ page }) => {
    await undrawn(page);
    await open(page, NIGHT);
    const intro = page.locator('#intro');
    await expect(intro).toBeVisible();
    await expect(page.locator('#intro-close')).toBeInViewport({ ratio: 1 });
    await page.locator('#intro-close').click();
    await expect(intro).toBeHidden();
    await page.reload();
    await expect(page.locator('#date')).toContainText('20');
    await expect(intro).toBeHidden();
    await page.locator('#more-button').click();
    await page.locator('#intro-again').click();
    await expect(intro).toBeVisible();
    await expect(page.locator('#more-dialog')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(intro).toBeHidden();
  });
});

test('says when it is too bright for most stars, and when the Moon is up by day', async ({ page }) => {
  await undrawn(page);
  await open(page, '2026-12-27T17:15:00');
  await expect(page.locator('#day-text')).toHaveText('It is still too bright for most stars.');
  // The morning after, the waning Moon is still high in the west.
  await page.clock.setFixedTime(new Date('2026-12-28T07:30:00+05:30'));
  await page.reload();
  await expect(page.locator('#day-text')).toHaveText('It is daytime. The stars are there, but you can’t see them now. The Moon may be visible.');
});

test('moves through the day with the slider, and through dates', async ({ page }) => {
  await undrawn(page);
  await open(page, NIGHT);
  await page.locator('#slider').fill('330');
  await expect(page.locator('#clock')).toHaveText('5:30 am');
  await expect(page.locator('#date')).toHaveText('Sun, 27 Dec 2026');
  await page.locator('#slider').press('ArrowRight');
  await expect(page.locator('#clock')).toHaveText('5:31 am');
  await page.locator('#day-forward').click();
  await expect(page.locator('#date')).toHaveText('Mon, 28 Dec 2026');
  await expect(page.locator('#clock')).toHaveText('5:31 am');
  await page.locator('#date-button').click();
  await page.locator('#date-day').fill('31');
  await page.locator('#date-month').selectOption('February');
  await page.locator('#date-form button').click();
  await expect(page.locator('#date-problem')).toHaveText('That month has no such day.');
  await page.locator('#date-day').fill('29');
  await page.locator('#date-year').fill('2200');
  await page.locator('#date-form button').click();
  await expect(page.locator('#date-problem')).toHaveText('The year must be from 1900 to 2100.');
  await page.locator('#date-year').fill('2028');
  await page.locator('#date-form button').click();
  await expect(page.locator('#date')).toHaveText('Tue, 29 Feb 2028');
});

test('shows the times of the place chosen, and names it', async ({ page }) => {
  await undrawn(page);
  await open(page, NIGHT);
  await page.locator('#place-button').click();
  await page.locator('#town').fill('sydn');
  await page.locator('#towns button').first().click();
  await expect(page.locator('#clock')).toHaveText('3:30 am');
  await expect(page.locator('#zone')).toHaveText('In Sydney, GMT+11');
  // Clocks in Sydney go back an hour on 4 April 2027, so that day has 25 hours.
  await page.locator('#date-button').click();
  for (const [field, value] of [['day', '4'], ['year', '2027']] as const) await page.locator(`#date-${field}`).fill(value);
  await page.locator('#date-month').selectOption('April');
  await page.locator('#date-form button').click();
  await expect(page.locator('#date')).toHaveText('Sun, 4 Apr 2027');
  await expect(page.locator('#slider')).toHaveAttribute('max', '1499');
  await page.locator('#slider').fill('1499');
  await expect(page.locator('#clock')).toHaveText('11:59 pm');
  await expect(page.locator('#date')).toHaveText('Sun, 4 Apr 2027');
});

test('tells of Jupiter as the plan’s drawing does', async ({ page }) => {
  await open(page, NIGHT);
  await find(page, 'Jupiter');
  await expect(page.locator('#card-kind')).toHaveText('Planet');
  await expect(page.locator('#card-lines')).toHaveText('Low in the east. You can see it with your eyes alone.');
  await expect(fact(page, 'Rose')).toHaveText(/^8:4\d\spm$/);
  await expect(fact(page, 'Distance')).toHaveText('69.7 crore km');
  await expect(fact(page, 'Its light left')).toHaveText('39 minutes ago');
  await expect(fact(page, 'In front of')).toHaveText('Leo');
  await expect(page.locator('#card-exact')).toBeHidden();
  await page.locator('#card-more summary').click();
  await expect(page.locator('#card-exact')).toContainText('Height above the horizon');
  await expect(page.locator('.marker')).toBeVisible();
});

test('tells what is hard to see, and leaves out what was not measured well', async ({ page }) => {
  await open(page, NIGHT);
  await find(page, 'Sirius');
  await expect(fact(page, 'Distance')).toHaveText('About 8.6 light years');
  await find(page, 'Betelgeuse');
  await expect(fact(page, 'Distance')).toHaveText('Not well measured');
  await find(page, 'Orion');
  await expect(page.locator('#card-kind')).toHaveText('Constellation');
  await find(page, 'Sun');
  await expect(page.locator('#card-lines')).toHaveText('Below the horizon. It is night here.');
  await page.clock.setFixedTime(new Date('2026-12-27T19:30:00+05:30'));
  await page.reload();
  await find(page, 'Neptune');
  await expect(page.locator('#card-lines')).toContainText('You need a telescope to see it.');
  await find(page, 'Uranus');
  await expect(page.locator('#card-lines')).toContainText('You need binoculars to see it.');
});

test('opens a card with a tap on the Moon, and closes it with a tap on the sky, a swipe, a key or its cross', async ({ page }) => {
  await open(page, NIGHT);
  await settle(page);
  const card = page.locator('#card');
  // The first look faces the Moon.
  const tapMoon = async () => {
    const { x, y } = await middleOf(page.locator('.label.body', { hasText: 'Moon' }));
    // Its name stands just above or below it, within a finger's reach.
    await page.mouse.click(x, y);
    await expect(page.locator('#card-title')).toHaveText('Moon');
    await expect(fact(page, 'Rose')).toHaveText(/^8:42\spm$/);
    await expect(fact(page, 'Lit')).toHaveText('82%, and shrinking');
    await settle(page);
  };
  await tapMoon();
  const { x, y } = await middleOf(page.locator('.marker'));
  await page.mouse.click(x + 60, y - 70);
  await expect(card).toBeHidden();
  await settle(page);
  await tapMoon();
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  await settle(page);
  await tapMoon();
  const head = await middleOf(page.locator('#card-title'));
  await page.mouse.move(head.x, head.y);
  await page.mouse.down();
  await page.mouse.move(head.x, head.y + 90, { steps: 4 });
  await page.mouse.up();
  await expect(card).toBeHidden();
  await settle(page);
  await tapMoon();
  await page.locator('#card-close').click();
  await expect(card).toBeHidden();
});

test('draws a star where it is said to be, near the horizon and centuries of motion apart', async ({ page }) => {
  // Refraction and each star's own motion are worked out twice, for the names and in the shaders. Zoomed in, they must agree.
  // Sirius has just risen here, where the air lifts it by almost half a degree, which is 30 pixels.
  for (const time of ['2026-12-27T18:28:00', '2095-01-20T17:02:00']) {
    await open(page, time);
    await find(page, 'Sirius');
    for (let i = 0; i < 14; i++) await page.locator('#view').press('+');
    await settle(page);
    // Firefox may put the names on the screen a moment before the drawing, so look again if the star is not there yet.
    await expect.poll(async () => {
      const at = await middleOf(page.locator('.marker'));
      const colors = await pixels(page, { x: Math.round(at.x) - 2, y: Math.round(at.y) - 2, width: 4, height: 4 });
      return Math.min(...colors.filter((_, i) => i % 4 === 1));
    }, { message: time, timeout: 10_000 }).toBeGreaterThan(120);
  }
});

test('turns with a drag and the arrow keys, and zooms with the wheel', async ({ page }, { project }) => {
  await open(page, NIGHT);
  await settle(page);
  const moon = page.locator('.label.body', { hasText: 'Moon' });
  const before = await middleOf(moon);
  await page.mouse.move(before.x, before.y - 120);
  await page.mouse.down();
  await page.mouse.move(before.x + 60, before.y - 120, { steps: 5 });
  await page.mouse.up();
  await settle(page);
  expect((await middleOf(moon)).x - before.x).toBeGreaterThan(35);
  await page.locator('#view').press('ArrowRight');
  await settle(page);
  expect((await middleOf(moon)).x - before.x).toBeLessThan(35);
  // A name may move from below its body to above it, but it always stands on its middle, so only the distance sideways tells.
  const apart = async () => Math.abs((await middleOf(moon)).x - (await middleOf(page.locator('.label.body', { hasText: 'Mars' }))).x);
  const near = await apart();
  await page.mouse.move(before.x, before.y);
  // The test browser for the iPhone has no wheel.
  if (project.use.browserName === 'webkit') await page.locator('#view').press('+');
  else await page.mouse.wheel(0, -100);
  await settle(page);
  expect(await apart()).toBeGreaterThan(near * 1.1);
});

test('turns the whole screen dim red', async ({ page }) => {
  await open(page, NIGHT);
  await page.locator('#more-button').click();
  await page.locator('#red').click();
  const check = async (state: string) => {
    await settle(page);
    const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
    const colors = await pixels(page, { x: 0, y: 0, width, height });
    let [other, red] = [0, 0];
    for (let i = 0; i < colors.length; i += 4) {
      other = Math.max(other, colors[i + 1] ?? 0, colors[i + 2] ?? 0);
      red = Math.max(red, colors[i] ?? 0);
    }
    expect(red, state).toBeGreaterThan(120);
    expect(red, state).toBeLessThan(220);
    expect(other, state).toBeLessThan(65);
  };
  await check('the menu');
  await page.locator('#more-dialog .close').click();
  await check('the sky');
  await find(page, 'Jupiter');
  await check('a card');
});

test('lists everything where WebGL is missing', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await open(page, NIGHT);
  await expect(page.locator('#fallback')).toContainText('WebGL is not available');
  await expect(page.locator('#fallback-list p')).toHaveCount(9);
  await expect(page.locator('#fallback-list')).toContainText(/Jupiter: Low in the east, sets 9:3\d\sam, Mon,? 28 Dec/);
  await page.locator('#slider').fill('720');
  await expect(page.locator('#fallback-list')).toContainText(/Jupiter: Below the horizon, rises 8:4\d\spm/);
});

test('loads little before the sky shows, and shows its first words before any code', async ({ page }, { project }) => {
  test.skip(project.name !== 'phone', 'The same files on every screen');
  const code = readdirSync('dist/assets').filter((file) => /^index-.*\.js$/.test(file));
  expect(code).toHaveLength(1);
  expect(statSync(`dist/assets/${code[0] ?? ''}`).size).toBeLessThan(150_000);
  expect(readFileSync('dist/index.html', 'utf8')).toContain('Your location is not in use');
  await page.route('**/*.js', (route) => route.abort());
  await page.goto('/');
  await expect(page.locator('#place-button')).toContainText(/Kanchrapara\s*Your location is not in use/);
  await expect(page.locator('#panel')).toBeVisible();
});
