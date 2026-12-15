/* Shared, dependency-free settings and UI. No page data leaves the browser. */
(() => {
  'use strict';
  const defaults = Object.freeze({ enabled: true, theme: 'light', linkStyle: 'clear', font: 'sans', fontSize: 18, width: 'standard', focus: false });
  const choices = { theme: ['light', 'graphite', 'dark', 'sepia', 'system'], linkStyle: ['subtle', 'clear'], font: ['sans', 'serif'], width: ['compact', 'standard', 'wide'] };
  const strings = {
    de: {
      home: 'Wikipedia-Hauptseite', search: 'Wikipedia durchsuchen', searchButton: 'Suchen',
      contents: 'In diesem Artikel', overview: 'Überblick', noSections: 'Dieser Artikel hat keine weiteren Abschnitte.',
      appearance: 'Darstellung', settings: 'Leseeinstellungen', section: 'Abschnitt',
      theme: 'Farbwelt', light: 'Hell', graphite: 'Dunkel', dark: 'Wald', sepia: 'Sepia', system: 'System',
      linkStyle: 'Links erkennen', subtle: 'Dezent', clear: 'Deutlich',
      imageView: 'Bildansicht', zoom: 'Vergrößern', fit: 'Einpassen', imageSource: 'Dateiseite & Lizenz',
      imageLoading: 'Bild wird geladen …', imageError: 'Das Bild konnte nicht geladen werden. Öffne die Dateiseite.',
      font: 'Schrift', sans: 'Modern', serif: 'Klassisch', fontSize: 'Schriftgröße', width: 'Textbreite',
      compact: 'Schmal', standard: 'Normal', wide: 'Breit', focus: 'Fokusmodus', focusHint: 'Mehr Raum, weniger Navigation.',
      reset: 'Zurücksetzen', saved: 'Lokal gespeichert', saveError: 'Speichern fehlgeschlagen. Bitte erneut versuchen.',
      original: 'Originalansicht', modern: 'Moderne Ansicht', tools: 'Artikelwerkzeuge', languages: 'Sprachen',
      languageSearch: 'Sprache suchen', languageEmpty: 'Keine passende Sprache gefunden.',
      close: 'Schließen', top: 'Zum Anfang',
      readTime: 'Min. Lesezeit', sections: 'Abschnitte', progress: 'Lesefortschritt',
      edit: 'Bearbeiten', history: 'Versionsgeschichte', talk: 'Diskussion', random: 'Zufälliger Artikel',
      skip: 'Zum Artikel springen', enabled: 'Modernes Wikipedia', enabledHint: 'Auf Wikipedia-Artikeln',
      noLanguages: 'Sprachwahl in der Originalansicht öffnen',
      on: 'Aktiviert', off: 'Deaktiviert', tocToggle: 'Inhaltsverzeichnis öffnen'
    },
    en: {
      home: 'Wikipedia home', search: 'Search Wikipedia', searchButton: 'Search',
      contents: 'On this page', overview: 'Overview', noSections: 'This article has no further sections.',
      appearance: 'Appearance', settings: 'Reading preferences', section: 'section',
      theme: 'Color palette', light: 'Light', graphite: 'Dark', dark: 'Forest', sepia: 'Sepia', system: 'System',
      linkStyle: 'Link visibility', subtle: 'Subtle', clear: 'Clear',
      imageView: 'Image viewer', zoom: 'Zoom in', fit: 'Fit to view', imageSource: 'File page & license',
      imageLoading: 'Loading image …', imageError: 'Could not load this image. Open the file page.',
      font: 'Typeface', sans: 'Modern', serif: 'Classic', fontSize: 'Font size', width: 'Text width',
      compact: 'Narrow', standard: 'Default', wide: 'Wide', focus: 'Focus mode', focusHint: 'More space, fewer distractions.',
      reset: 'Reset defaults', saved: 'Saved on this device', saveError: 'Could not save. Please try again.',
      original: 'Original view', modern: 'Modern view', tools: 'Article tools', languages: 'Languages',
      languageSearch: 'Find a language', languageEmpty: 'No matching language found.',
      close: 'Close', top: 'Back to top',
      readTime: 'min read', sections: 'sections', progress: 'Reading progress',
      edit: 'Edit', history: 'View history', talk: 'Talk', random: 'Random article',
      skip: 'Skip to article', enabled: 'Modern Wikipedia', enabledHint: 'On Wikipedia articles',
      noLanguages: 'Open languages in the original view',
      on: 'Enabled', off: 'Disabled', tocToggle: 'Open table of contents'
    }
  };
  function normalize(input = {}) {
    const result = { ...defaults };
    for (const key of ['enabled', 'focus']) if (typeof input[key] === 'boolean') result[key] = input[key];
    for (const [key, values] of Object.entries(choices)) if (values.includes(input[key])) result[key] = input[key];
    if (Number.isFinite(input.fontSize)) result.fontSize = Math.min(24, Math.max(15, Math.round(input.fontSize)));
    return result;
  }
  function unpack(raw) {
    return normalize(Object.fromEntries(Object.keys(defaults).map(key => [key, raw[`wm.${key}`]])));
  }
  async function read() { return unpack(await browser.storage.local.get(Object.keys(defaults).map(key => `wm.${key}`))); }
  async function write(patch) {
    const valid = normalize(patch);
    await browser.storage.local.set(Object.fromEntries(Object.keys(patch).filter(key => key in defaults).map(key => [`wm.${key}`, valid[key]])));
  }
  function translate(lang) { return strings[String(lang).toLowerCase().startsWith('de') ? 'de' : 'en']; }
  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (key === 'text') node.textContent = value;
      else if (key === 'class') node.className = value;
      else node.setAttribute(key, value);
    }
    for (const child of children) node.append(child);
    return node;
  }
  const paths = {
    search: 'm21 21-4.4-4.4M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    sliders: 'M4 7h7m4 0h5M4 17h3m4 0h9M11 4v6M7 14v6',
    list: 'M9 6h12M9 12h12M9 18h12M3 6h.01M3 12h.01M3 18h.01',
    close: 'm6 6 12 12M6 18 18 6',
    arrow: 'm6 12 6-6 6 6M12 6v14',
    globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    time: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
    check: 'm5 12 4 4L19 6',
    type: 'M2 19 8 5l6 14M4 14h8m10 5v-6a3 3 0 0 0-5-2m5 3c-8-1-6 7 0 3',
    book: 'M12 5c-3-2-6-2-10-1v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-4-1-7-1-10 1Zm0 0v15',
    external: 'M14 3h7v7m0-7L10 14M10 3H4a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-6'
  };
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [key, value] of Object.entries({ viewBox: '0 0 24 24', width: '20', height: '20', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(key, value);
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', paths[name] || paths.book);
    if (name === 'more') svg.setAttribute('stroke-width', '3.5');
    svg.append(path);
    return svg;
  }
  function button(label, iconName, className = '') {
    return el('button', { type: 'button', class: `wm-button ${className}`, title: label, 'aria-label': label }, iconName ? [icon(iconName)] : [el('span', { text: label })]);
  }
  function settingsUI(container, t, onChange, { includeEnabled = false } = {}) {
    const controls = [];
    function segment(key, values) {
      const field = el('fieldset', { class: 'wm-field' }, [el('legend', { text: t[key] })]);
      const group = el('div', { class: `wm-segment wm-segment-${key}` });
      for (const value of values) {
        const b = button(t[value], null, `wm-choice wm-choice-${value}`);
        if (key === 'theme') b.prepend(el('span', { class: 'wm-swatch', 'aria-hidden': 'true' }, [icon('check')]));
        b.dataset.value = value;
        b.addEventListener('click', () => onChange({ [key]: value }));
        controls.push(settings => b.setAttribute('aria-pressed', String(settings[key] === value)));
        group.append(b);
      }
      field.append(group);
      container.append(field);
    }
    function toggle(key, hint) {
      const b = button(t[key], null, 'wm-toggle');
      b.replaceChildren(el('span', { class: 'wm-toggle-copy' }, [el('strong', { text: t[key] }), el('small', { text: hint })]), el('span', { class: 'wm-switch', 'aria-hidden': 'true' }));
      b.setAttribute('role', 'switch');
      b.addEventListener('click', () => onChange({ [key]: b.getAttribute('aria-checked') !== 'true' }));
      controls.push(settings => b.setAttribute('aria-checked', String(settings[key])));
      container.append(b);
    }
    segment('theme', choices.theme);
    segment('linkStyle', choices.linkStyle);
    segment('font', choices.font);
    const output = el('output', { for: 'wm-font-size' });
    const input = el('input', { id: 'wm-font-size', type: 'range', min: '15', max: '24', step: '1' });
    const label = el('label', { for: 'wm-font-size', text: t.fontSize });
    container.append(el('div', { class: 'wm-field' }, [el('div', { class: 'wm-range-label' }, [label, output]), input]));
    input.addEventListener('input', () => { output.textContent = `${input.value} px`; });
    input.addEventListener('change', () => onChange({ fontSize: Number(input.value) }));
    controls.push(settings => { input.value = settings.fontSize; output.textContent = `${settings.fontSize} px`; });
    segment('width', choices.width);
    toggle('focus', t.focusHint);
    const status = el('span', { class: 'wm-save-status', role: 'status', 'aria-live': 'polite' });
    const reset = button(t.reset, null, 'wm-reset');
    reset.addEventListener('click', () => {
      const { enabled, ...presentation } = defaults;
      onChange(presentation);
    });
    container.append(el('div', { class: 'wm-settings-footer' }, [reset, status]));
    return {
      update(settings) {
        controls.forEach(update => update(settings));
        if (includeEnabled) container.inert = !settings.enabled;
      },
      status(ok) { status.textContent = ok ? t.saved : t.saveError; status.classList.toggle('wm-error', !ok); }
    };
  }
  function eligible(url, doc) {
    const u = new URL(url);
    if (!/(^|\.)wikipedia\.org$/.test(u.hostname)) return false;
    if (u.searchParams.has('diff') || u.searchParams.has('veaction') || u.searchParams.has('printable')) return false;
    if (u.searchParams.has('action') && u.searchParams.get('action') !== 'view') return false;
    const skin = [...doc.body.classList].some(c => ['skin-vector', 'skin-vector-2022', 'skin-monobook', 'skin-minerva'].includes(c));
    return skin && doc.body.classList.contains('ns-0') && !doc.body.classList.contains('mw-mainpage') && !!doc.querySelector('#mw-content-text .mw-parser-output') && !!doc.querySelector('#firstHeading');
  }
  globalThis.WikiModern = Object.freeze({ defaults, choices, normalize, unpack, read, write, translate, el, icon, button, settingsUI, eligible });
})();
