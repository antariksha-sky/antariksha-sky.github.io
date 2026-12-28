import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { undrawn } from './undrawn.ts';

/** Width and height in CSS pixels: small and old phones, folded and unfolded ones, large ones, tablets and laptops. */
const SIZES = [
  [240, 320], [280, 653], [320, 480], [320, 568], [344, 882], [360, 640], [360, 800], [375, 667], [393, 852], [430, 932], [600, 1024], [768, 1024],
  [480, 320], [568, 320], [653, 280], [667, 375], [800, 360], [844, 390], [932, 430], [1180, 820], [1366, 768], [1440, 900],
] as const;

/** Everything on screen that is cut off, covered, or too small to tap or read. */
const faults = (page: Page) => page.evaluate(() => {
  const found: string[] = [];
  const shown = (e: Element) => {
    const { visibility, display } = getComputedStyle(e);
    return visibility !== 'hidden' && display !== 'none' && e.getClientRects().length > 0;
  };
  const one = (selector: string) => {
    const e = document.querySelector(selector);
    return e && shown(e) ? e.getBoundingClientRect() : undefined;
  };
  if (document.documentElement.scrollWidth > innerWidth) found.push('the page is wider than the screen');
  const dialog = document.querySelector('dialog[open]');
  if (dialog && dialog.scrollWidth > dialog.clientWidth + 1) found.push('the panel is wider than the screen');
  for (const e of (dialog ?? document).querySelectorAll<HTMLElement>('button, summary, input, select')) {
    if (!shown(e) || (!dialog && e.closest('dialog'))) continue;
    const name = e.id || e.textContent.trim();
    const box = e.getBoundingClientRect();
    if (box.width < 43.5 || box.height < 43.5) found.push(`${name} is small`);
    if (box.left < -1 || box.right > innerWidth + 1) found.push(`${name} is off the side`);
    if (!dialog && !e.closest('#card-body') && (box.top < -1 || box.bottom > innerHeight + 1)) found.push(`${name} is off the screen`);
  }
  const words = document.createTreeWalker(dialog ?? document.body, NodeFilter.SHOW_TEXT);
  while (words.nextNode()) {
    const e = words.currentNode.parentElement;
    if (!e || !words.currentNode.textContent?.trim() || !shown(e)) continue;
    if (parseFloat(getComputedStyle(e).fontSize) < 12) found.push(`${words.currentNode.textContent.trim()} is written small`);
  }
  if (dialog) return found;
  const apart = (a: string, b: string) => {
    const [p, q] = [one(a), one(b)];
    if (!p || !q) return;
    const across = Math.min(p.right, q.right) - Math.max(p.left, q.left);
    const down = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
    if (across > 1 && down > 1) found.push(`${a} covers ${b}`);
  };
  for (const low of ['#panel', '#card']) for (const top of ['#place-button', '#search-button', '#more-button']) apart(low, top);
  for (const [a, b] of [['#panel', '#card'], ['#clock-line', '#date-row'], ['#clock-line', '#now'], ['#date-row', '#slider'], ['#slider', '#now'], ['#place-button', '#search-button'], ['#more-button', '#search-button']] as const) apart(a, b);
  return found;
});

for (const [width, height] of SIZES) {
  test(`fits a screen of ${String(width)}x${String(height)}`, async ({ page }) => {
    await undrawn(page);
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install({ time: new Date('2026-12-26T13:30:00+05:30') });
    await page.goto('/');
    await expect(page.locator('#clock')).toHaveText('1:30 pm');
    await expect(page.locator('#day-note')).toBeVisible();
    const check = async (state: string) => { await expect.poll(() => faults(page), { message: state }).toEqual([]); };
    await check('by day');
    await page.locator('#see-tonight').click();
    await expect(page.locator('#day-note')).toBeHidden();
    await check('at night');
    for (const [button, dialog] of [['more', 'more'], ['date', 'date'], ['place', 'place'], ['search', 'search']] as const) {
      await page.locator(`#${button}-button`).click();
      await expect(page.locator(`#${dialog}-dialog`)).toBeVisible();
      await check(dialog);
      if (dialog === 'place') {
        await page.locator('#town').fill('san');
        await expect(page.locator('#towns button').first()).toBeVisible();
        await check('towns');
        await page.locator('#town').fill('');
        await page.locator('#use-location').click();
        await check('before the location is read');
        await page.locator('#consent-cancel').click();
        // The longest name on the list with a zone of its own puts the most words in the two rows.
        await page.locator('#town').fill('thiruvananthapuram');
        await page.locator('#towns button').first().click();
        await check('a long name');
        await page.locator('#place-button').click();
        await page.locator('#cities').getByText('New York').click();
        await check('another zone');
        continue;
      }
      if (dialog !== 'search') await page.locator(`#${dialog}-dialog .close`).click();
    }
    // The introduction opens from the menu.
    await page.locator('#search-dialog .close').click();
    await page.locator('#more-button').click();
    await page.locator('#intro-again').click();
    await check('introduction');
    await page.locator('#intro-close').click();
    await page.locator('#search-button').click();
    await page.locator('#search').fill('moon');
    await page.locator('#results button').first().click();
    await expect(page.locator('#card')).toBeVisible();
    await page.clock.runFor(1500);
    await check('card');
    await page.locator('#card-more summary').click();
    await check('exact numbers');
  });
}

test('fits when the visitor has made all text larger', async ({ page }, { project }) => {
  test.skip(project.use.browserName !== undefined && project.use.browserName !== 'chromium', 'Set through a Chrome feature');
  await page.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => { document.documentElement.style.setProperty('text-size-adjust', '130%'); });
  });
  await undrawn(page);
  await page.clock.install({ time: new Date('2026-12-26T13:30:00+05:30') });
  for (const [width, height] of [[320, 568], [360, 740], [740, 360]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('#day-note')).toBeVisible();
    await expect.poll(() => faults(page), { message: `${String(width)}x${String(height)}` }).toEqual([]);
  }
});

test('stands clear of the phone’s own buttons', async ({ page }, { project }) => {
  test.skip(project.use.browserName !== undefined && project.use.browserName !== 'chromium', 'Set through a Chrome feature');
  await undrawn(page);
  const chrome = await page.context().newCDPSession(page);
  for (const [width, height, bottom] of [[360, 641, 48], [412, 780, 24], [740, 360, 24]] as const) {
    await page.setViewportSize({ width, height });
    await chrome.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom } });
    await page.goto('/');
    await expect(page.locator('#date')).toContainText('20');
    const low = await page.locator('#slider').evaluate((e) => innerHeight - e.getBoundingClientRect().bottom);
    expect(low).toBeGreaterThanOrEqual(bottom);
    expect(await faults(page)).toEqual([]);
  }
});

test('leaves no empty strip in Firefox, which reports buttons that do not cover the page', async ({ page }, { project }) => {
  await undrawn(page);
  // No engine here can be given Android's buttons in Firefox, so the height it would report is written into the styles.
  let reported = 0;
  await page.route('**/*.css', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replaceAll('env(safe-area-inset-bottom)', () => { reported++; return '48px'; });
    await route.fulfill({ response, body });
  });
  await page.goto('/');
  await expect(page.locator('#date')).toContainText('20');
  expect(reported).toBeGreaterThan(0);
  const foot = await page.locator('#panel').evaluate((e) => parseFloat(getComputedStyle(e).paddingBottom));
  expect(foot).toBe(project.use.browserName === 'firefox' ? 8 : 56);
});
