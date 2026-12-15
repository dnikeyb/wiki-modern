(() => {
  'use strict';
  const W = globalThis.WikiModern;
  const lang = browser.i18n.getUILanguage();
  const t = W.translate(lang);
  document.documentElement.lang = lang.startsWith('de') ? 'de' : 'en';
  const enabled = document.getElementById('wm-enabled');
  enabled.setAttribute('aria-label', t.enabled);
  enabled.title = t.enabledHint;
  const container = document.getElementById('wm-popup-settings');
  container.setAttribute('aria-label', t.settings);
  let settings = { ...W.defaults };
  async function save(patch) {
    try { await W.write(patch); settings = W.normalize({ ...settings, ...patch }); update(); view.status(true); }
    catch { view.update(settings); view.status(false); }
  }
  const view = W.settingsUI(container, t, save, { includeEnabled: true });
  enabled.addEventListener('click', () => save({ enabled: !settings.enabled }));
  function update() {
    document.documentElement.setAttribute('data-wm-theme', settings.theme);
    enabled.setAttribute('aria-checked', String(settings.enabled));
    enabled.querySelector('span').textContent = settings.enabled ? t.on : t.off;
    view.update(settings);
  }
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const key of Object.keys(W.defaults)) if (changes[`wm.${key}`]) settings[key] = changes[`wm.${key}`].newValue ?? W.defaults[key];
    settings = W.normalize(settings);
    update();
  });
  W.read().then(value => { settings = value; update(); }).catch(() => { update(); view.status(false); });
})();
