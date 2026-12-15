const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const context = vm.createContext({ URL });
vm.runInContext(fs.readFileSync('extension/common.js', 'utf8'), context);
const W = context.WikiModern;
const plain = value => JSON.parse(JSON.stringify(value));

test('invalid saved preferences cannot escape the supported values', () => {
  assert.deepEqual(plain(W.normalize({ theme: '<script>', font: 'Comic Sans', width: '99999', enabled: 'false', focus: 1, fontSize: NaN })), plain(W.defaults));
});
test('font size is bounded and rounded', () => {
  assert.equal(W.normalize({ fontSize: 500 }).fontSize, 24);
  assert.equal(W.normalize({ fontSize: -100 }).fontSize, 15);
  assert.equal(W.normalize({ fontSize: 19.8 }).fontSize, 20);
});
test('storage only reads namespaced keys and safely fills missing values', () => {
  const result = W.unpack({ 'wm.theme': 'dark', 'wm.focus': true, theme: 'sepia', 'wm.fontSize': 20 });
  assert.equal(result.theme, 'dark');
  assert.equal(result.focus, true);
  assert.equal(result.enabled, true);
  assert.equal(result.fontSize, 20);
});
test('German regional locales and non-German fallback are supported', () => {
  assert.equal(W.translate('de-AT').searchButton, 'Suchen');
  assert.equal(W.translate('ar').searchButton, 'Search');
});
function mockDocument(classes = ['ns-0', 'skin-vector-2022']) {
  return { body: { classList: { [Symbol.iterator]: function* () { yield* classes; }, contains: value => classes.includes(value) } }, querySelector: () => ({}) };
}
test('only article reading views on supported Wikipedia skins qualify', () => {
  assert.equal(W.eligible('https://de.wikipedia.org/wiki/Berlin', mockDocument()), true);
  assert.equal(W.eligible('https://en.m.wikipedia.org/wiki/Berlin', mockDocument(['ns-0', 'skin-minerva'])), true);
  for (const query of ['?action=edit', '?diff=1', '?veaction=edit', '?printable=yes']) assert.equal(W.eligible(`https://de.wikipedia.org/wiki/Berlin${query}`, mockDocument()), false);
  assert.equal(W.eligible('https://notwikipedia.org/wiki/Berlin', mockDocument()), false);
  assert.equal(W.eligible('https://de.wikipedia.org/wiki/Berlin', mockDocument(['ns-1', 'skin-vector'])), false);
  assert.equal(W.eligible('https://de.wikipedia.org/wiki/Hauptseite', mockDocument(['ns-0', 'skin-vector', 'mw-mainpage'])), false);
});
test('writing an individual preference cannot overwrite other settings', async () => {
  let written;
  context.browser = { storage: { local: { set: async value => { written = value; } } } };
  await W.write({ theme: 'dark', arbitrary: 'ignored' });
  assert.deepEqual(plain(written), { 'wm.theme': 'dark' });
});
