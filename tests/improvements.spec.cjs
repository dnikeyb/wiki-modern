const { test, expect } = require('@playwright/test');
const { setup, fixture } = require('./helpers.cjs');

test('narrow layouts keep the lead readable and return the table to its original position', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 720 });
  const before = await setup(page);
  const order = () => page.locator('.mw-parser-output').evaluate(node => [...node.children].slice(0, 2).map(child => child.tagName));
  expect(await order()).toEqual(['P', 'TABLE']);
  await page.getByRole('button', { name: 'Wikipedia durchsuchen' }).click();
  await expect(page.getByRole('searchbox')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('searchbox')).toBeHidden();
  await page.setViewportSize({ width: 1366, height: 850 });
  await expect.poll(order).toEqual(['TABLE', 'P']);
  await page.setViewportSize({ width: 360, height: 720 });
  await expect.poll(order).toEqual(['P', 'TABLE']);
  await page.evaluate(() => browser.storage.local.set({ 'wm.enabled': false }));
  expect(await page.locator('#mw-content-text').innerHTML()).toBe(before);
});

test('header buttons and settings remain reachable at small widths and short heights', async ({ page }) => {
  await setup(page);
  for (const width of [320, 375, 640, 768, 980, 1024, 1280]) {
    await page.setViewportSize({ width, height: 610 });
    const header = await page.locator('.wm-header').evaluate(node => {
      const visible = [...node.children].map(c => c.getBoundingClientRect()).filter(b => b.width);
      return visible.every((b, i) => b.right <= innerWidth && (!i || b.left >= visible[i - 1].right));
    });
    expect(header, String(width)).toBe(true);
    await page.getByRole('button', { name: 'Darstellung', exact: true }).click();
    const dialog = page.locator('#wm-appearance');
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await dialog.locator('.wm-reset').scrollIntoViewIfNeeded();
    await expect(dialog.getByRole('button', { name: 'Schließen' })).toBeInViewport();
    await page.keyboard.press('Escape');
  }
});

test('clear links have a non-color cue, and the original subtle style remains selectable', async ({ page }) => {
  await setup(page);
  const link = page.locator('#mw-content-text a[href="/wiki/Erde"]');
  await expect(link).toHaveCSS('text-decoration-line', 'underline');
  await expect(link).toHaveCSS('color', 'rgb(23, 78, 166)');
  await page.getByRole('button', { name: 'Darstellung', exact: true }).click();
  await page.getByRole('button', { name: 'Dezent', exact: true }).click();
  await expect(link).toHaveCSS('text-decoration-line', 'none');
  await expect(link).toHaveCSS('color', 'rgb(35, 106, 88)');
  expect(await page.evaluate(() => window.__storage['wm.linkStyle'])).toBe('subtle');
  await page.getByRole('button', { name: 'Deutlich', exact: true }).click();
  await expect(link).toHaveCSS('text-decoration-line', 'underline');
});

test('saved green dark mode stays green; neutral dark mode is an independent choice', async ({ page }) => {
  await setup(page, { saved: { 'wm.theme': 'dark', 'wm.linkStyle': 'subtle' } });
  await expect(page.locator('#content')).toHaveCSS('background-color', 'rgb(28, 37, 33)');
  await page.getByRole('button', { name: 'Darstellung', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Wald', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Dunkel', exact: true }).click();
  await expect(page.locator('#content')).toHaveCSS('background-color', 'rgb(34, 35, 38)');
  await expect(page.getByRole('button', { name: 'Dunkel', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => window.__storage['wm.theme'])).toBe('graphite');
});

test('clear article links meet 4.5:1 background contrast across all explicit palettes', async ({ page }) => {
  await setup(page);
  function luminance(rgb) {
    const linear = rgb.match(/[\d.]+/g).slice(0, 3).map(Number).map(c => {
      c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
    });
    return linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722;
  }
  for (const theme of ['light', 'graphite', 'dark', 'sepia']) {
    await page.evaluate(theme => browser.storage.local.set({ 'wm.theme': theme }), theme);
    const colors = await page.evaluate(() => {
      const source = document.querySelector('#mw-content-text a');
      const normal = getComputedStyle(source).color;
      const probe = document.createElement('a');
      probe.href = '/wiki/Missing'; probe.className = 'new'; probe.textContent = 'Missing';
      document.querySelector('.mw-parser-output').append(probe);
      const missing = getComputedStyle(probe).color;
      probe.remove();
      return { normal, missing, background: getComputedStyle(document.querySelector('#content')).backgroundColor };
    });
    for (const state of ['normal', 'missing']) {
      const values = [luminance(colors[state]), luminance(colors.background)].sort((a, b) => a - b);
      expect((values[1] + .05) / (values[0] + .05), `${theme}, ${state}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});

for (const width of [390, 1024, 1280, 1440, 1920]) {
  test(`article is centered without rail overlap at ${width}px, with and without focus`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await setup(page);
    for (const focus of [false, true]) {
      await page.evaluate(focus => browser.storage.local.set({ 'wm.focus': focus }), focus);
      await expect(page.locator('html')).toHaveAttribute('data-wm-focus', String(focus));
      const box = await page.locator('#content').boundingBox();
      expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(1);
      if (!focus && width >= 1280) {
        const rail = await page.locator('.wm-sidebar').boundingBox();
        expect(rail.x + rail.width).toBeLessThan(box.x);
      } else {
        await expect(page.locator('.wm-sidebar')).toBeHidden();
        await expect(page.getByRole('button', { name: 'Inhaltsverzeichnis öffnen' })).toBeVisible();
      }
    }
  });
}

const small = 'https://upload.wikimedia.org/example-small.svg';
const large = 'https://upload.wikimedia.org/example-large.svg';
async function setupImages(page, { broken = false } = {}) {
  await page.route('https://upload.wikimedia.org/**', route => broken ? route.abort() : route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="#6688aa"/></svg>' }));
  const html = fixture().replace('<p><b>Das Sonnensystem', `<figure typeof="mw:File/Thumb"><a class="mw-file-description" href="/wiki/Datei:Example.svg"><img src="${small}" srcset="${small} 1x, ${large} 2x" alt="Planeten" width="320" height="180"></a><figcaption>Eine Übersicht der Planeten.</figcaption></figure><p><b>Das Sonnensystem`);
  await setup(page, { html });
}

test('image viewer loads the larger variant, preserves captions, zooms and restores focus', async ({ page }) => {
  await setupImages(page);
  const link = page.locator('a.mw-file-description');
  await link.click();
  const viewer = page.getByRole('dialog', { name: 'Bildansicht' });
  await expect(viewer).toBeVisible();
  await expect(viewer.locator('img')).toHaveAttribute('src', large);
  await expect(viewer).toContainText('Eine Übersicht der Planeten.');
  await expect(viewer.getByRole('link', { name: 'Dateiseite & Lizenz' })).toHaveAttribute('href', 'https://de.wikipedia.org/wiki/Datei:Example.svg');
  await expect(viewer.getByRole('button', { name: 'Vergrößern', exact: true })).toBeEnabled();
  await viewer.getByRole('button', { name: 'Vergrößern', exact: true }).click();
  await expect(viewer.getByRole('button', { name: 'Einpassen', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await viewer.locator('.wm-image-stage').evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
  await viewer.getByRole('button', { name: 'Einpassen', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
  await expect(link).toBeFocused();
  await expect(page.locator('html')).not.toHaveAttribute('data-wm-viewer-open');
  await expect(link).toHaveAttribute('href', '/wiki/Datei:Example.svg');
});

test('image links open the viewer by keyboard and fit a mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setupImages(page);
  await page.locator('a.mw-file-description').focus();
  await page.keyboard.press('Enter');
  const viewer = page.getByRole('dialog', { name: 'Bildansicht' });
  await expect(viewer).toBeVisible();
  const box = await viewer.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await viewer.getByRole('button', { name: 'Schließen', exact: true }).click();
  await expect(viewer).toBeHidden();
});

test('modified image clicks retain normal browser navigation', async ({ page, context }) => {
  await setupImages(page);
  const [opened] = await Promise.all([context.waitForEvent('page'), page.locator('a.mw-file-description').click({ modifiers: ['Control'] })]);
  await expect(page.getByRole('dialog', { name: 'Bildansicht' })).toBeHidden();
  await opened.waitForLoadState();
  await expect(opened).toHaveURL(/Datei:Example.svg/);
  await opened.close();
});

test('image failures keep the file page available and disabling closes the viewer', async ({ page }) => {
  await setupImages(page, { broken: true });
  await page.locator('a.mw-file-description').click();
  const viewer = page.getByRole('dialog', { name: 'Bildansicht' });
  await expect(viewer.getByRole('status')).toContainText('nicht geladen');
  await expect(viewer.getByRole('link', { name: 'Dateiseite & Lizenz' })).toBeVisible();
  await page.evaluate(() => browser.storage.local.set({ 'wm.enabled': false }));
  await expect(viewer).toBeHidden();
  await expect(page.locator('html')).not.toHaveAttribute('data-wm-viewer-open');
});
