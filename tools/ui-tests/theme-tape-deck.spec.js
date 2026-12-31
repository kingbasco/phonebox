// The Tape Deck theme: the Gauge drawn as a needle meter, the clocks as LCDs, the metal behind the pages.
const { test, expect } = require('@playwright/test');
const { open, templatePagesStayReadable } = require('./theme-contrast');

const PAGE = [{ id: 'a', title: 'A', widgets: [
  { id: 'clock', type: 'clock', x: 0, y: 0, w: 4, h: 3, options: {} },
  { id: 'gauge', type: 'gauge', x: 4, y: 0, w: 4, h: 3, options: { metric: 'cpu' } },
  { id: 'key', type: 'button', x: 8, y: 0, w: 4, h: 3, options: { id: 'mute' } },
] }];
const KEYS = [{ id: 'mute', label: 'Mute', icon: '🔇', color: '#f59e0b', toggle: true, cmd: 'builtin:keys' }];

templatePagesStayReadable(test, expect, 'tape-deck');

test('the ring hands over its reading, from 0 to 1', async ({ page }) => {
  await page.goto('/panel/');
  const readings = await page.evaluate(async () => {
    const { ringSvg } = await import('/panel/rings.js');
    const box = document.createElement('div');
    return [-5, 0, 42, 100, 140].map((p) => { box.innerHTML = ringSvg(p); return box.firstChild.style.getPropertyValue('--v'); });
  });
  expect(readings).toEqual(['0.000', '0.000', '0.420', '1.000', '1.000']);
});

test('the needle sweeps from left to right over the upper part of the scale', async ({ page }) => {
  await open(page, 'tape-deck', { pages: PAGE, shortcuts: KEYS });
  const needle = page.locator('.w-gauge .fg');
  // where the dash that draws the needle starts, in degrees from 12 o'clock
  const angle = (v) => needle.evaluate((el, v) => {
    el.closest('svg').style.setProperty('--v', v);
    const offset = parseFloat(getComputedStyle(el).strokeDashoffset), round = 2 * Math.PI * 21;
    return Math.round((-offset + 0.5) / round * 360) || 0; // not -0
  }, v);
  expect([await angle(0), await angle(0.5), await angle(1)]).toEqual([-60, 0, 60]);
});

test('only the Gauge gets a needle: a ring with a pace marker stays a full circle', async ({ page }) => {
  await open(page, 'tape-deck', { pages: [{ id: 'a', title: 'A', widgets: [{ id: 'q', type: 'quotaring', x: 0, y: 0, w: 4, h: 4, options: {} }, { id: 'p', type: 'pomodoro', x: 4, y: 0, w: 4, h: 6, options: {} }] }] });
  expect(await page.locator('.w-pomodoro .g-dial .fg').evaluate((el) => getComputedStyle(el).strokeWidth)).not.toBe('42px');
});

test('a key that is on turns orange, with dark text on it', async ({ page }) => {
  await open(page, 'tape-deck', { pages: PAGE, shortcuts: KEYS });
  const key = page.locator('.w-button .key'), paint = () => key.evaluate((el) => getComputedStyle(el).backgroundImage);
  const off = await paint();
  await key.click();
  await expect(key).toHaveClass(/\bon\b/);
  expect(await paint()).not.toBe(off);
  expect(await key.locator('.k-label').evaluate((el) => getComputedStyle(el).color)).toBe('rgb(20, 21, 24)');
});

test('a wallpaper takes the place of the metal', async ({ page }) => {
  await open(page, 'tape-deck', { pages: PAGE, shortcuts: KEYS });
  const plate = () => page.evaluate(() => getComputedStyle(document.body).backgroundImage);
  expect(await plate()).toContain('gradient');
  await page.evaluate(() => document.body.classList.add('has-wallpaper'));
  expect(await plate()).toBe('none');
});
