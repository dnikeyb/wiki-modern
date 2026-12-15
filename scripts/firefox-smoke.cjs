/* Install the real add-on in a disposable Firefox profile. Requires geckodriver.
   No user profile is opened or modified. Set GECKODRIVER_PATH / FIREFOX_BINARY
   to override the local executables. */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const port = 4447;
const driverPath = process.env.GECKODRIVER_PATH || (process.platform === 'win32' ? path.resolve('.dist/tools/geckodriver.exe') : 'geckodriver');
const driver = spawn(driverPath, ['--port', String(port), '--log', 'error'], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
let driverError;
driver.on('error', error => { driverError = error; });
let driverLog = '';
driver.stderr.on('data', data => { driverLog += data.toString(); });
let session;
const report = { checks: [], screenshots: [] };
async function request(method, endpoint, body) {
  const response = await fetch(`http://127.0.0.1:${port}${endpoint}`, { method, headers: { 'Content-Type': 'application/json' }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(60000) });
  const json = await response.json();
  if (!response.ok || json.value?.error) throw new Error(JSON.stringify(json.value));
  return json.value;
}
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function exec(script, args = []) { return request('POST', `/session/${session}/execute/sync`, { script, args }); }
async function waitFor(script) {
  for (let i = 0; i < 80; i++) { if (await exec(script)) return; await pause(250); }
  throw new Error(`Timed out: ${script}`);
}
async function screenshot(name) {
  const unobstructed = await exec(`if (document.querySelector('#wm-shell dialog[open]')) return true;
    const control = document.querySelector('.wm-appearance-trigger');
    const b = control.getBoundingClientRect();
    return control.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2));`);
  assert(unobstructed, `Toolbar is obscured on ${name}`);
  const data = await request('GET', `/session/${session}/screenshot`);
  fs.mkdirSync('docs/screenshots', { recursive: true });
  fs.writeFileSync(`docs/screenshots/${name}.png`, Buffer.from(data, 'base64'));
  report.screenshots.push(name);
}
async function checkPage(url, label) {
  await request('POST', `/session/${session}/url`, { url });
  await waitFor("return document.documentElement.hasAttribute('data-wm-active')");
  const stats = await exec(`return {
    title: document.querySelector('#firstHeading').textContent,
    navigation: document.querySelectorAll('.wm-sidebar .wm-toc-link').length,
    width: innerWidth, scrollWidth: document.documentElement.scrollWidth,
    article: document.querySelector('#mw-content-text').textContent.length,
    active: document.documentElement.hasAttribute('data-wm-active')
  }`);
  assert(stats.navigation > 1, 'Expected article headings');
  const canNavigate = await exec(`const link = document.querySelector('.wm-sidebar .wm-toc-link');
    const b = link.getBoundingClientRect();
    return link.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2));`);
  assert(canNavigate, `Article navigation is obscured on ${label}`);
  assert(stats.article > 500, 'Expected original article text');
  assert(stats.scrollWidth <= stats.width + 1, `Horizontal overflow on ${label}: ${JSON.stringify(stats)}`);
  const centerError = await exec("const b=document.querySelector('#content').getBoundingClientRect();return Math.abs(b.left+b.width/2-innerWidth/2)");
  assert(centerError < 1, `Article not centered on ${label}: ${centerError}px`);
  report.checks.push({ label, url, ...stats });
  console.log(`PASS ${label}: ${stats.title} (${stats.navigation} navigation entries)`);
}
async function run() {
  for (let i = 0; i < 40; i++) {
    if (driverError) throw driverError;
    try { await request('GET', '/status'); break; } catch { await pause(200); }
  }
  const firefoxOptions = { args: ['-headless'], prefs: { 'intl.accept_languages': 'de,en-US,en', 'browser.shell.checkDefaultBrowser': false } };
  if (process.env.FIREFOX_BINARY) firefoxOptions.binary = process.env.FIREFOX_BINARY;
  else if (process.platform === 'win32') firefoxOptions.binary = 'C:/Program Files/Mozilla Firefox/firefox.exe';
  const created = await request('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'firefox', 'moz:firefoxOptions': firefoxOptions } } });
  session = created.sessionId;
  report.firefox = created.capabilities.browserVersion;
  await request('POST', `/session/${session}/window/rect`, { width: 1440, height: 1100 });
  const file = `dist/wiki_modern-${require('../extension/manifest.json').version}.zip`;
  const id = await request('POST', `/session/${session}/moz/addon/install`, { path: path.resolve(file), temporary: true });
  report.package = file;
  assert.equal(id, 'wiki-modern@local.extension');
  report.addonId = id;
  await checkPage('https://de.wikipedia.org/wiki/Sonnensystem', 'German / Vector 2022');
  await pause(1500);
  await screenshot('desktop-light');
  assert.equal(await exec("return document.documentElement.getAttribute('data-wm-link-style')"), 'clear');
  await exec("document.querySelector('.wm-appearance-trigger').click(); document.querySelector('.wm-choice-subtle').click()");
  await waitFor("return document.documentElement.getAttribute('data-wm-link-style') === 'subtle'");
  await exec("document.querySelector('.wm-choice-clear').click(); document.querySelector('.wm-choice-graphite').click()");
  await waitFor("return document.documentElement.dataset.wmTheme === 'graphite'");
  await pause(250);
  await screenshot('desktop-settings');
  await exec("document.querySelector('#wm-appearance').close()");
  await screenshot('desktop-dark');
  await request('POST', `/session/${session}/refresh`, {});
  await waitFor("return document.documentElement.dataset.wmTheme === 'graphite'");
  report.checks.push({ label: 'Real browser.storage persistence after reload', passed: true });
  await exec("document.querySelector('.wm-appearance-trigger').click(); document.querySelector('.wm-choice-dark').click()");
  await waitFor("return document.documentElement.dataset.wmTheme === 'dark'");
  await exec("document.querySelector('#wm-appearance').close()");
  await pause(250);
  await screenshot('desktop-forest');
  report.checks.push({ label: 'Neutral dark, original forest palette and selectable clear links', passed: true });
  await exec("document.querySelector('.wm-appearance-trigger').click(); document.querySelector('.wm-choice-sepia').click()");
  await waitFor("return document.documentElement.dataset.wmTheme === 'sepia'");
  await pause(250);
  await exec("document.querySelector('#wm-appearance').close()");
  await exec("[...document.querySelectorAll('#mw-content-text a.mw-file-description')].find(a => {const i=a.querySelector('img');return i && Math.max(i.width,i.height)>=80 && !i.useMap}).click()");
  await waitFor("return document.querySelector('#wm-image').open && document.querySelector('.wm-image-preview').naturalWidth > 0 && !document.querySelector('.wm-image-zoom').disabled");
  await screenshot('image-viewer');
  await exec("document.querySelector('.wm-image-zoom').click()");
  assert.equal(await exec("return document.querySelector('.wm-image-zoom').getAttribute('aria-pressed')"), 'true');
  await exec("document.querySelector('#wm-image').close()");
  await waitFor("return !document.documentElement.hasAttribute('data-wm-viewer-open')");
  await exec("document.activeElement?.blur();window.scrollTo(0,0)");
  report.checks.push({ label: 'Image viewer, larger source, zoom and close on real Wikipedia', passed: true });
  await screenshot('desktop-sepia');
  await exec("document.querySelector('.wm-appearance-trigger').click(); document.querySelector('.wm-reset').click()");
  await waitFor("return document.documentElement.dataset.wmTheme === 'light'");
  await exec("document.querySelector('#wm-appearance').close()");
  await request('POST', `/session/${session}/window/rect`, { width: 390, height: 844 });
  await pause(300);
  assert.equal(await exec("return !!document.elementFromPoint(55,67)?.closest('.oo-ui-popupWidget')"), false, 'A hidden menu hint protrudes below the toolbar');
  await screenshot('mobile');
  const overflowing = await exec("return [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 2 && getComputedStyle(e).display !== 'none').slice(0,20).map(e => ({ tag:e.tagName, id:e.id, class:e.className, width:e.getBoundingClientRect().width, right:e.getBoundingClientRect().right, style:e.getAttribute('style') }))");
  assert.equal(await exec('return document.documentElement.scrollWidth > innerWidth'), false, `Mobile horizontal overflow: ${JSON.stringify(overflowing)}`);
  report.checks.push({ label: 'Real article at narrow window width', width: await exec('return innerWidth'), passed: true });
  await request('POST', `/session/${session}/window/rect`, { width: 1440, height: 1100 });
  await checkPage('https://en.wikipedia.org/wiki/Albert_Einstein', 'English / infobox');
  await screenshot('english');
  await checkPage('https://de.wikipedia.org/wiki/Sonnensystem?useskin=vector', 'Legacy Vector');
  await checkPage('https://de.wikipedia.org/wiki/Sonnensystem?useskin=monobook', 'Monobook');
  await checkPage('https://de.wikipedia.org/wiki/Sonnensystem?useskin=minerva', 'Minerva');
  await screenshot('minerva');
  await checkPage('https://ar.wikipedia.org/wiki/%D8%A7%D9%84%D9%86%D8%B8%D8%A7%D9%85_%D8%A7%D9%84%D8%B4%D9%85%D8%B3%D9%8A', 'Arabic / RTL');
  await screenshot('rtl');
  await request('POST', `/session/${session}/url`, { url: 'https://de.wikipedia.org/wiki/Wikipedia:Hauptseite' });
  assert.equal(await exec("return document.documentElement.hasAttribute('data-wm-active')"), false);
  report.checks.push({ label: 'Main page left unchanged', passed: true });
  report.passed = true;
}
run().catch(error => { report.error = error.message; console.error(error, driverLog); process.exitCode = 1; }).finally(async () => {
  fs.mkdirSync('docs', { recursive: true });
  fs.writeFileSync('docs/firefox-smoke-report.json', JSON.stringify(report, null, 2));
  if (session) await request('DELETE', `/session/${session}`).catch(() => {});
  driver.kill();
});
