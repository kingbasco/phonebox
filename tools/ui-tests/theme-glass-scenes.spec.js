// The Glass Scenes theme: a landscape per page, dark enough for white text, and round keys.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { open, templatePagesStayReadable } = require('./theme-contrast');

const CSS = fs.readFileSync(path.join(__dirname, '../../android/app/src/main/assets/www/theme-glass-scenes.css'), 'utf8');
const CLOCK = (id) => ({ id, title: id, widgets: [{ id: 'c' + id, type: 'clock', x: 0, y: 0, w: 6, h: 3, options: {} }] });

templatePagesStayReadable(test, expect, 'glass-scenes'); // what stands on a white or solid surface

test('text keeps 4.5:1 on every colour of every scene, with a pane behind it and without', async ({ page }) => {
  const scenes = CSS.slice(CSS.indexOf('the scenes'), CSS.indexOf('glass: a dark, clear pane'));
  const colours = [...new Set([...scenes.matchAll(/(?:#|%23)([0-9a-f]{6})\b/g)].map((m) => '#' + m[1]))];
  expect(colours.length).toBeGreaterThan(20);
  await open(page, 'glass-scenes', { pages: [{ id: 'a', title: 'A', widgets: [{ id: 'c', type: 'clock', x: 0, y: 0, w: 6, h: 3, options: {} }, { id: 's', type: 'stat', x: 6, y: 0, w: 3, h: 3, options: {} }] }] });
  const low = await page.evaluate((colours) => {
    const read = (el, value) => { const s = document.createElement('i'); s.style.color = value; el.append(s); const c = getComputedStyle(s).color.match(/[\d.]+/g).map(Number); s.remove(); return [c[0], c[1], c[2], c[3] ?? 1]; };
    const over = (t, u) => [0, 1, 2].map((i) => t[i] * t[3] + u[i] * (1 - t[3])).concat(1);
    const lum = (c) => c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
    const card = document.querySelector('.w-stat'), bare = document.querySelector('.w-clock'), bad = [];
    for (const colour of colours) {
      const scene = read(card, colour), pane = over(read(card, 'var(--card)'), scene);
      for (const name of ['--text', '--muted', '--dim']) {
        for (const [where, el, under] of [['pane', card, pane], ['scene', bare, scene]]) {
          const r = ratio(over(read(el, `var(${name})`), under), under);
          if (r < 4.5) bad.push(`${name} on ${colour} (${where}): ${r.toFixed(2)}`);
        }
      }
    }
    return bad;
  }, colours);
  expect(low).toEqual([]);
});

test('neighbouring pages have different scenes, and five of them come round', async ({ page }) => {
  await open(page, 'glass-scenes', { pages: ['a', 'b', 'c', 'd', 'e', 'f'].map(CLOCK) });
  await expect(page.locator('#pager > .page')).toHaveCount(6);
  const scenes = await page.locator('#pager > .page').evaluateAll((all) => all.map((p) => getComputedStyle(p).backgroundImage));
  expect(new Set(scenes).size).toBe(5);
  expect(scenes[5]).toBe(scenes[0]);
});

test('a wallpaper, a vivid album tint and e-ink take the place of the scenes', async ({ page }) => {
  await open(page, 'glass-scenes', { pages: [CLOCK('a')] });
  for (const name of ['has-wallpaper', 'album-tint-on', 'e-ink']) {
    const drawn = await page.evaluate((name) => {
      document.body.classList.add(name);
      const image = getComputedStyle(document.querySelector('#pager > .page')).backgroundImage;
      document.body.classList.remove(name);
      return image;
    }, name);
    expect(drawn, name).toBe('none');
  }
});

test('a key is a round button, its name below it or beside it, and only read out on a tiny key', async ({ page }) => {
  await page.setViewportSize({ width: 850, height: 410 });
  const at = (x, y, w, h) => ({ id: `b${x}${y}`, type: 'button', x, y, w, h, options: { id: 'code' } });
  await open(page, 'glass-scenes', { shortcuts: [{ id: 'code', label: 'Code', icon: '📝', color: '#2f80ed', cmd: 'builtin:keys' }],
    pages: [{ id: 'a', title: 'A', widgets: [at(0, 0, 3, 3), at(3, 0, 3, 1), at(6, 0, 1, 1)] }] });
  const box = (n, part) => page.locator('.w-button .key').nth(n).locator(part).boundingBox();
  const [disc, under] = [await box(0, '.k-icon'), await box(0, '.k-label')];
  expect(Math.abs(disc.width - disc.height)).toBeLessThan(1);
  expect(under.y).toBeGreaterThanOrEqual(disc.y + disc.height);
  const [low, beside] = [await box(1, '.k-icon'), await box(1, '.k-label')];
  expect(beside.x).toBeGreaterThanOrEqual(low.x + low.width);
  expect((await box(2, '.k-label')).width).toBeLessThan(2);
  await expect(page.getByRole('button', { name: 'Code' })).toHaveCount(3);
});
