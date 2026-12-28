import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

// These prove rules 1, 3, 5, 6 and 10 of "Location and privacy" in CLAUDE.md, on the built site.

// Not the starting place, or a reading left behind would go unseen.
const RAW = { latitude: 26.187654, longitude: 91.751234 };
const HOME = /Kanchrapara\s*Your location is not in use/;

interface Counts { get: number; watch: number }
declare global {
  interface Window { counts: Counts }
}

/** Counts every use of the location API and passes it on to the browser's own. */
async function count(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.counts = { get: 0, watch: 0 };
    const real = Geolocation.prototype.getCurrentPosition;
    Geolocation.prototype.getCurrentPosition = function (...args) {
      window.counts.get++;
      real.apply(this, args);
    };
    Geolocation.prototype.watchPosition = () => ++window.counts.watch;
  });
}
const counts = (page: Page) => page.evaluate(() => window.counts);

async function allow(page: Page): Promise<void> {
  await page.context().grantPermissions(['geolocation']);
  await page.context().setGeolocation(RAW);
}

async function readOnce(page: Page): Promise<void> {
  await page.locator('#place-button').click();
  await page.getByRole('button', { name: 'Use my location' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('#place-status')).toContainText('Read once at');
}

/** Things that must never cause a reading. */
async function disturb(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const type of ['focus', 'blur', 'online', 'offline', 'orientationchange', 'resize']) window.dispatchEvent(new Event(type));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.setViewportSize({ width: 800, height: 360 });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.clock.runFor('10:00');
}

test('rule 1: does not touch the location on load, and says so', async ({ page }) => {
  await page.clock.install();
  await count(page);
  await allow(page);
  await page.goto('/');
  await expect(page.locator('#place-button')).toContainText(HOME);
  await disturb(page);
  expect(await counts(page)).toEqual({ get: 0, watch: 0 });
  await expect(page.locator('#place-button')).toContainText(HOME);
});

test('rule 2: explains before asking, and only Continue asks', async ({ page }) => {
  await count(page);
  await allow(page);
  await page.goto('/');
  await page.locator('#place-button').click();
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(page.locator('#consent')).toContainText('Choose ‘Allow this time’ if your browser offers it.');
  await expect(page.locator('#consent')).toContainText('It stays in this tab');
  await page.getByRole('button', { name: 'Cancel' }).click();
  expect((await counts(page)).get).toBe(0);
});

test('rules 3 and 4: one reading per tap, never by itself', async ({ page }) => {
  await page.clock.install();
  await count(page);
  await allow(page);
  await page.goto('/');
  await readOnce(page);
  expect(await counts(page)).toEqual({ get: 1, watch: 0 });
  await expect(page.locator('#place-status')).toContainText(/Read once at \d?\d:\d\d\s[ap]m\. Not being accessed now\./);
  await expect(page.locator('#place-now')).toHaveText('Your location, 26.19° N, 91.75° E');
  await disturb(page);
  expect(await counts(page)).toEqual({ get: 1, watch: 0 });
  await page.getByRole('button', { name: 'Refresh location' }).click();
  await expect.poll(() => counts(page)).toEqual({ get: 2, watch: 0 });
  await page.getByRole('button', { name: 'Forget location' }).click();
  await expect(page.locator('#place-button')).toContainText(HOME);
  expect(await counts(page)).toEqual({ get: 2, watch: 0 });
});

test('rule 4: shows when a reading is under way', async ({ page }) => {
  await page.addInitScript(() => { Geolocation.prototype.getCurrentPosition = () => undefined; });
  await page.goto('/');
  await page.locator('#place-button').click();
  await page.getByRole('button', { name: 'Use my location' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('#place-status')).toHaveText('Reading your location now.');
  await expect(page.locator('#place-button')).toContainText('Reading your location now');
});

test('rule 5: keeps rounded coordinates in memory only', async ({ page }) => {
  const requests: string[] = [];
  const logs: string[] = [];
  page.on('request', (r) => requests.push(`${r.url()} ${r.postData() ?? ''} ${JSON.stringify(r.headers())}`));
  page.on('console', (m) => logs.push(m.text()));
  await allow(page);
  await page.goto('/');
  await readOnce(page);
  const kept = await page.evaluate(async () => ({
    url: location.href,
    history: JSON.stringify(history.state),
    local: { ...localStorage },
    session: { ...sessionStorage },
    cookie: document.cookie,
    databases: await indexedDB.databases(),
    caches: await caches.keys(),
    workers: (await navigator.serviceWorker.getRegistrations()).length,
    html: document.documentElement.outerHTML,
  }));
  expect(kept).toMatchObject({
    url: 'http://localhost:4173/', history: 'null', session: {}, cookie: '', databases: [], caches: [], workers: 0,
  });
  // Only that the introduction was seen.
  expect(kept.local).toEqual({ 'introduction-seen': 'yes' });
  // Neither raw number appears anywhere, not even one digit past the rounding.
  for (const text of [kept.html, ...requests, ...logs]) {
    expect(text).not.toContain('26.187');
    expect(text).not.toContain('91.751');
  }
  for (const text of [...requests, ...logs]) {
    expect(text).not.toContain('26.19');
    expect(text).not.toContain('91.75');
  }
});

test('rule 6: a new load starts without a location, even with the permission still held', async ({ page }) => {
  await count(page);
  await allow(page);
  await page.goto('/');
  await readOnce(page);
  await page.reload();
  await expect(page.locator('#place-button')).toContainText(HOME);
  expect(await counts(page)).toEqual({ get: 0, watch: 0 });
  await page.locator('#place-button').click();
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(page.locator('#consent')).toBeVisible();
  expect((await counts(page)).get).toBe(0);
});

test('rule 6: leaving the page drops the location, and going back does not restore it', async ({ page }) => {
  await allow(page);
  await page.goto('/');
  await readOnce(page);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  await expect(page.locator('#place-button')).toContainText(HOME);
  await expect(page.locator('#place-dialog')).toBeHidden();

  await readOnce(page);
  await page.goto('about:blank');
  await page.goBack();
  await expect(page.locator('#place-button')).toContainText(HOME);
});

test('rule 7: says when the browser still holds a permission', async ({ page }) => {
  await allow(page);
  await page.goto('/');
  await expect(page.locator('#permission-note')).toContainText('Your browser still allows this site to read your location. We are not using it.');
});

test('rule 8: a refusal is explained, and a city or typed coordinates work', async ({ page, browserName }) => {
  test.skip(browserName === 'firefox', 'Firefox asks instead of refusing, and a test cannot answer');
  await page.context().clearPermissions();
  await page.goto('/');
  await expect(page.locator('#permission-note')).toBeHidden();
  await page.locator('#place-button').click();
  await page.getByRole('button', { name: 'Use my location' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('#place-problem')).toContainText('did not allow');
  await page.getByRole('button', { name: 'Kolkata' }).click();
  await expect(page.locator('#place-button')).toContainText(/Kolkata\s*Your location is not in use/);
  await page.locator('#place-button').click();
  await expect(page.locator('#cities').getByRole('button', { name: 'Kolkata' })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#typed summary').click();
  await page.locator('#manual').getByLabel('Latitude').fill('95');
  await page.getByRole('button', { name: 'Use these coordinates' }).click();
  await expect(page.locator('#manual-problem')).toContainText('Latitude must be');
  await page.locator('#manual').getByLabel('Latitude').fill('-33.868');
  await page.locator('#manual').getByLabel('Longitude').fill('151.207');
  await page.getByRole('button', { name: 'Use these coordinates' }).click();
  await expect(page.locator('#place-button')).toContainText(/Typed coordinates\s*Your location is not in use/);
});

// Safari's engine reports a word in the viewport tag that only Chrome and Firefox know, and ignores it.
test('rule 9: asks no other site for anything, and breaks none of its own policy', async ({ page }) => {
  const hosts = new Set<string>();
  const problems: string[] = [];
  page.on('request', (r) => hosts.add(new URL(r.url()).origin));
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('"interactive-widget"')) problems.push(m.text()); });
  await page.goto('/');
  await page.locator('#search-button').click();
  await page.locator('#search').fill('sirius');
  await page.locator('#results button').first().click();
  await expect(page.locator('#card')).toBeVisible();
  await page.locator('#card-close').click();
  await page.locator('#place-button').click();
  await page.locator('#town').fill('dhaka');
  await page.locator('#towns button').first().click();
  await page.locator('#more-button').click();
  await expect(page.locator('#more-dialog')).toContainText('GitHub can see visitors’ IP addresses');
  expect([...hosts]).toEqual(['http://localhost:4173']);
  expect(problems).toEqual([]);
  expect(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')).toContain("connect-src 'none'");
});

test('rule 10: no live location, motion sensor, camera or birth field is here yet, and nothing touches them', async ({ page }) => {
  await count(page);
  await page.addInitScript(() => {
    const asked: string[] = [];
    Object.assign(window, { asked });
    const add = window.addEventListener.bind(window);
    window.addEventListener = (type: string, listener: EventListenerOrEventListenerObject) => {
      if (type.startsWith('device')) asked.push(type);
      add(type, listener);
    };
    // Browsers that offer no camera to pages have nothing to spy on.
    if ('mediaDevices' in navigator) MediaDevices.prototype.getUserMedia = () => { asked.push('camera'); return Promise.reject(new Error('No')); };
  });
  await page.goto('/');
  await expect(page.locator('#date')).toContainText('20');
  await page.locator('#view').click({ position: { x: 180, y: 250 } });
  expect(await page.evaluate(() => (window as unknown as { asked: string[] }).asked)).toEqual([]);
  expect((await counts(page)).watch).toBe(0);
});
