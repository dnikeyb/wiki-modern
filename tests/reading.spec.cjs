const { test, expect } = require('@playwright/test');
const { setup, mockStorage, extensionPath } = require('./helpers.cjs');
const fs = require('node:fs');
const path = require('node:path');

test('keeps the original article intact and provides a useful table of contents', async ({ page }) => {
  const before = await setup(page);
  await expect(page.locator('html')).toHaveAttribute('data-wm-active', '');
  expect(await page.locator('#mw-content-text').innerHTML()).toBe(before);
  await expect(page.locator('.wm-sidebar .wm-toc-link')).toHaveCount(6);
  await expect(page.locator('.wm-sidebar .wm-toc-link').first()).toHaveAttribute('aria-current', 'location');
  await expect(page.locator('.mw-header')).toBeHidden();
  await expect(page.locator('#footer')).toContainText('Creative Commons');
  const box = await page.locator('#content').boundingBox();
  expect(Math.abs(box.x + box.width / 2 - 720)).toBeLessThan(1);
  expect(box.x + box.width).toBeLessThanOrEqual(1440);
});

test('navigation retains Unicode fragments and tracks reading progress', async ({ page }) => {
  await setup(page);
  await page.locator('.wm-sidebar').getByRole('link', { name: 'Äußere Zonen', exact: true }).click();
  await expect(page).toHaveURL(/#%C3%84u%C3%9Fere_Zonen$/);
  await expect(page.locator('.wm-sidebar [aria-current]')).toHaveText('Äußere Zonen');
  await expect.poll(async () => Number(await page.locator('[role=progressbar]').getAttribute('aria-valuenow'))).toBeGreaterThan(0);
  const box = await page.locator('#Äußere_Zonen').boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(78);
  await page.getByRole('button', { name: 'Zum Anfang', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('settings save, affect the page, and can be reset', async ({ page }) => {
  await setup(page);
  await page.getByRole('button', { name: 'Darstellung', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Leseeinstellungen' });
  await dialog.getByRole('button', { name: 'Dunkel', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-wm-theme', 'graphite');
  expect(await page.evaluate(() => window.__storage['wm.theme'])).toBe('graphite');
  await dialog.getByRole('button', { name: 'Klassisch', exact: true }).click();
  await expect(page.locator('#mw-content-text')).toHaveCSS('font-family', /Georgia/);
  await dialog.locator('input[type=range]').fill('22');
  await dialog.locator('input[type=range]').dispatchEvent('change');
  await expect(page.locator('#mw-content-text')).toHaveCSS('font-size', '22px');
  await dialog.getByRole('button', { name: 'Zurücksetzen', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-wm-theme', 'light');
  await expect(page.locator('#mw-content-text')).toHaveCSS('font-size', '18px');
});

test('focus mode expands the article and keeps navigation accessible', async ({ page }) => {
  await setup(page);
  await page.getByRole('button', { name: 'Darstellung', exact: true }).click();
  await page.getByRole('switch', { name: 'Fokusmodus', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.wm-sidebar')).toBeHidden();
  await page.getByRole('button', { name: 'Inhaltsverzeichnis öffnen' }).click();
  await expect(page.getByRole('dialog', { name: 'In diesem Artikel' })).toBeVisible();
});

test('original view restores Wikipedia and can be reversed', async ({ page }) => {
  const before = await setup(page);
  await page.getByRole('button', { name: 'Artikelwerkzeuge' }).click();
  await expect(page.getByRole('link', { name: 'Bearbeiten', exact: true })).toHaveAttribute('href', /action=edit/);
  await page.getByRole('button', { name: 'Originalansicht', exact: true }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-wm-active');
  await expect(page.locator('.mw-header')).toBeVisible();
  expect(await page.locator('#mw-content-text').innerHTML()).toBe(before);
  await page.getByRole('button', { name: 'Moderne Ansicht', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-wm-active', '');
});

test('language dialog filters valid links and rejects executable URLs', async ({ page }) => {
  await setup(page);
  await page.getByRole('button', { name: 'Sprachen', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Sprachen' });
  await expect(dialog.getByRole('link')).toHaveCount(2);
  await dialog.getByRole('searchbox').fill('fra');
  await expect(dialog.getByRole('link', { name: 'English' })).toBeHidden();
  await expect(dialog.getByRole('link', { name: 'Français' })).toBeVisible();
  await dialog.getByRole('searchbox').fill('xyz');
  await expect(dialog).toContainText('Keine passende Sprache gefunden.');
});

test('search submits to Wikipedia using a real form', async ({ page }) => {
  await setup(page);
  await page.getByRole('searchbox', { name: 'Wikipedia durchsuchen' }).fill('Albert Einstein');
  await page.getByRole('button', { name: 'Suchen', exact: true }).click();
  await expect(page).toHaveURL(/\/w\/index.php\?title=Special%3ASearch&search=Albert\+Einstein/);
});

for (const width of [360, 390, 768, 1024]) {
  test(`responsive article has no horizontal page overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await setup(page);
    const dimensions = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: innerWidth }));
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.viewport);
    await expect(page.locator('#firstHeading')).toBeInViewport();
    if (width <= 900) {
      await page.getByRole('button', { name: 'Inhaltsverzeichnis öffnen' }).click();
      const dialog = page.getByRole('dialog', { name: 'In diesem Artikel' });
      await dialog.getByRole('link', { name: 'Aufbau', exact: true }).click();
      await expect(dialog).not.toBeVisible();
      await expect(page).toHaveURL(/#Aufbau/);
    }
  });
}

for (const [name, options] of [
  ['editing', { url: 'https://de.wikipedia.org/w/index.php?title=Sonnensystem&action=edit' }],
  ['diff', { url: 'https://de.wikipedia.org/wiki/Sonnensystem?diff=123' }],
  ['talk', { classes: 'ns-1 skin-vector' }],
  ['main page', { classes: 'ns-0 skin-vector mw-mainpage' }],
  ['unknown skin', { classes: 'ns-0 skin-cologneblue' }]
]) {
  test(`does not modify ${name} pages`, async ({ page }) => {
    await setup(page, options);
    await expect(page.locator('#wm-shell')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveAttribute('data-wm-active');
  });
}

test('external settings changes and disabled state work without reload', async ({ page }) => {
  await setup(page, { saved: { 'wm.enabled': false, 'wm.theme': 'sepia' } });
  await expect(page.locator('html')).not.toHaveAttribute('data-wm-active');
  await expect(page.locator('.wm-header')).toBeHidden();
  await page.evaluate(() => browser.storage.local.set({ 'wm.enabled': true }));
  await expect(page.locator('html')).toHaveAttribute('data-wm-active', '');
  await expect(page.locator('html')).toHaveAttribute('data-wm-theme', 'sepia');
  await page.evaluate(() => browser.storage.local.set({ 'wm.enabled': false }));
  await expect(page.locator('.wm-restore')).toBeHidden();
});

test('storage errors are visible without falsely applying unsaved preferences', async ({ page }) => {
  await setup(page);
  await page.evaluate(() => { window.__storageFail = true; });
  await page.getByRole('button', { name: 'Darstellung', exact: true }).click();
  await page.getByRole('button', { name: 'Dunkel', exact: true }).click();
  await expect(page.locator('.wm-save-status')).toContainText('Speichern fehlgeschlagen');
  await expect(page.locator('html')).toHaveAttribute('data-wm-theme', 'light');
});

test('legacy section IDs, dynamic headings, and English labels work', async ({ page }) => {
  await setup(page, { legacy: true, language: 'en', classes: 'ns-0 skin-monobook' });
  await page.locator('.wm-sidebar').getByRole('link', { name: 'Aufbau', exact: true }).click();
  await expect(page).toHaveURL(/#Aufbau/);
  await page.evaluate(() => {
    const heading = document.createElement('h2');
    heading.id = 'New'; heading.textContent = 'New section';
    document.querySelector('.mw-parser-output').append(heading);
  });
  await expect(page.locator('.wm-sidebar').getByRole('link', { name: 'New section' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Appearance', exact: true })).toBeVisible();
});

test('keyboard shortcut, Escape, reduced motion and system theme are supported', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await setup(page, { saved: { 'wm.theme': 'system' } });
  await expect(page.locator('#content')).toHaveCSS('background-color', 'rgb(34, 35, 38)');
  await page.keyboard.press('Alt+Shift+KeyM');
  await expect(page.getByRole('dialog', { name: 'Leseeinstellungen' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Leseeinstellungen' })).toBeHidden();
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('#content')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

test('right-to-left article mirrors navigation without overflowing', async ({ page }) => {
  await setup(page, { rtl: true, language: 'ar' });
  const sidebar = await page.locator('.wm-sidebar').boundingBox();
  const content = await page.locator('#content').boundingBox();
  expect(sidebar.x).toBeGreaterThan(content.x + content.width);
  expect(content.x).toBeGreaterThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
});

test('visual editor can take over without modern chrome covering it', async ({ page }) => {
  await setup(page);
  await page.evaluate(() => document.body.classList.add('ve-activated'));
  await expect(page.locator('html')).not.toHaveAttribute('data-wm-active');
  await page.evaluate(() => document.body.classList.remove('ve-activated'));
  await expect(page.locator('html')).toHaveAttribute('data-wm-active', '');
});

test('popup controls persist preferences and use the selected palette', async ({ page }) => {
  await mockStorage(page, { 'wm.theme': 'dark' });
  await page.route('https://extension.test/**', route => {
    const filename = new URL(route.request().url()).pathname.slice(1) || 'popup.html';
    const type = filename.endsWith('.css') ? 'text/css' : filename.endsWith('.js') ? 'text/javascript' : filename.endsWith('.svg') ? 'image/svg+xml' : 'text/html';
    return route.fulfill({ contentType: type, body: fs.readFileSync(path.join(extensionPath, filename)) });
  });
  await page.goto('https://extension.test/popup.html');
  await expect(page.locator('.wm-popup-header img')).toHaveJSProperty('naturalWidth', 96);
  expect(await page.locator('body').evaluate(body => body.scrollHeight)).toBeLessThanOrEqual(600);
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(28, 37, 33)');
  await page.getByRole('switch', { name: 'Modernes Wikipedia', exact: true }).click();
  expect(await page.evaluate(() => window.__storage['wm.enabled'])).toBe(false);
  await expect(page.locator('main')).toHaveAttribute('inert', '');
  await page.getByRole('switch', { name: 'Modernes Wikipedia', exact: true }).click();
  await page.getByRole('button', { name: 'Hell', exact: true }).click();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

test('wide galleries and image maps scroll locally on small screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  await page.evaluate(() => {
    const article = document.querySelector('.mw-parser-output');
    const gallery = document.createElement('div');
    gallery.className = 'thumb float-right vl-mehrere-bilder';
    gallery.style.width = '718px';
    const row = document.createElement('div');
    row.style.width = '702px'; row.textContent = 'Wide gallery';
    gallery.append(row);
    const map = document.createElement('figure');
    map.setAttribute('typeof', 'mw:File/Thumb mw:Extension/imagemap');
    map.style.width = '800px';
    const img = document.createElement('img');
    img.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="100"/%3E';
    img.width = 800; img.height = 100; img.setAttribute('usemap', '#map');
    map.append(img); article.append(gallery, map);
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(page.locator('img[usemap]')).toHaveCSS('width', '800px');
  expect(await page.locator('figure').evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
});

test('embedded styles and reference lists do not inflate the reading estimate', async ({ page }) => {
  await setup(page);
  const before = await page.locator('.wm-reading-time').textContent();
  await page.evaluate(() => {
    const article = document.querySelector('.mw-parser-output');
    const style = document.createElement('style'); style.textContent = `/* ${'ignored '.repeat(20000)} */`;
    const refs = document.createElement('div'); refs.className = 'reflist'; refs.textContent = 'ignored '.repeat(20000);
    const heading = document.createElement('h3'); heading.id = 'Refresh'; heading.textContent = 'Refresh';
    article.append(style, refs, heading);
  });
  await expect(page.locator('.wm-sidebar').getByRole('link', { name: 'Refresh' })).toBeVisible();
  await expect(page.locator('.wm-reading-time')).toHaveText(before);
});

test('printing a dark article uses readable ink and removes extension controls', async ({ page }) => {
  await setup(page, { saved: { 'wm.theme': 'dark' } });
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#wm-shell')).toBeHidden();
  await expect(page.locator('#content')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(page.locator('#mw-content-text a').first()).toHaveCSS('color', 'rgb(0, 0, 0)');
});
