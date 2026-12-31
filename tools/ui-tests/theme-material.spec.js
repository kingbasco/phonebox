// The Material theme: a tone per subject, and one light tone for what is on.
const { test, expect } = require('@playwright/test');
const { open, templatePagesStayReadable } = require('./theme-contrast');

const surface = (page, sel) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).backgroundColor);

templatePagesStayReadable(test, expect, 'material');

test('a tile, a gauge and a chart of the same reading share a tone', async ({ page }) => {
  const at = (type, metric, x, y, options = { metric }) => ({ id: type + metric, type, x, y, w: 3, h: 3, options });
  await open(page, 'material', { pages: [{ id: 'a', title: 'A', widgets: [
    at('stat', 'cpu', 0, 0), at('gauge', 'cpu', 3, 0), at('chart', 'cpu', 6, 0, { metrics: ['cpu'] }), at('gauge', 'ram', 9, 0), at('gauge', 'gpu', 0, 3),
  ] }] });
  await expect(page.locator('.w-gauge')).toHaveCount(3);
  const cpu = await surface(page, '.w-stat[data-metric="cpu"]');
  expect(await surface(page, '.w-gauge[data-metric="cpu"]')).toBe(cpu);
  expect(await surface(page, '.w-chart[data-metric="cpu"]')).toBe(cpu);
  const others = [await surface(page, '.w-gauge[data-metric="ram"]'), await surface(page, '.w-gauge[data-metric="gpu"]')];
  expect(new Set([cpu, ...others]).size).toBe(3);
});

test('an unknown reading is marked as the one that is shown', async ({ page }) => {
  await open(page, 'material', { pages: [{ id: 'a', title: 'A', widgets: [{ id: 'g', type: 'gauge', x: 0, y: 0, w: 3, h: 3, options: { metric: 'no-such' } }] }] });
  await expect(page.locator('.w-gauge')).toHaveAttribute('data-metric', 'cpu');
});

test('every key keeps its name readable, on or off', async ({ page }) => {
  const shortcuts = [...Array(8)].map((_, i) => ({ id: 'k' + i, label: 'Key ' + i, icon: '📝', color: '#2f80ed', toggle: true, cmd: 'builtin:keys' }));
  await open(page, 'material', { shortcuts, pages: [{ id: 'a', title: 'A', widgets: [{ id: 's', type: 'shortcuts', x: 0, y: 0, w: 12, h: 6, options: {} }] }] });
  await expect(page.locator('.deck-grid .key')).toHaveCount(8);
  const low = () => page.evaluate(async () => {
    const { contrast } = await import('/panel/theme-engine.js');
    const hex = (c) => '#' + c.match(/\d+/g).slice(0, 3).map((v) => Number(v).toString(16).padStart(2, '0')).join('');
    return [...document.querySelectorAll('.deck-grid .key')].map((k) => contrast(hex(getComputedStyle(k.querySelector('.k-label')).color), hex(getComputedStyle(k).backgroundColor))).filter((r) => r < 4.5);
  });
  expect(await low()).toEqual([]);
  await page.evaluate(() => document.querySelectorAll('.deck-grid .key').forEach((k) => k.classList.add('on')));
  expect(await low()).toEqual([]);
});
