const fs = require('node:fs');
const path = require('node:path');
const extensionPath = path.resolve('extension');

function fixture({ classes = 'ns-0 skin-vector-2022 skin-vector', language = 'de', rtl = false, legacy = false } = {}) {
  const p = 'Das Sonnensystem umfasst die Sonne, die sie umkreisenden Planeten und ihre natürlichen Satelliten. Zwischen ihnen bewegen sich Asteroiden, Kometen und Staub. Beobachtungen und wissenschaftliche Modelle helfen dabei, die Entstehung und Entwicklung unserer kosmischen Nachbarschaft zu verstehen.';
  const heading = (level, id, label) => legacy ? `<h${level}><span class="mw-headline" id="${id}">${label}</span><span class="mw-editsection">[Bearbeiten]</span></h${level}>` : `<div class="mw-heading mw-heading${level}"><h${level} id="${id}">${label}</h${level}><span class="mw-editsection">[Bearbeiten]</span></div>`;
  return `<!doctype html><html lang="${language}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>Sonnensystem – Wikipedia</title><style>
  body{margin:0;font:16px sans-serif;background:#fff;color:#202122} .mw-header{height:80px;background:#eee} .mw-page-container{padding:40px} .mw-page-container-inner{display:grid;grid-template-columns:220px auto}.mw-body{grid-column:2;padding:20px;max-width:1000px} .mw-first-heading-container{display:flex}h1{font:30px Georgia;border-bottom:1px solid #aaa}p{margin:1em 0}.infobox{float:right;width:260px;background:#eee;margin:0 0 20px 20px}.mw-heading{display:flex;align-items:baseline}.mw-editsection{margin-left:10px;font-size:12px}.wikitable{border-collapse:collapse}.wikitable td,.wikitable th{border:1px solid #aaa;padding:4px}#footer{padding:20px}a{color:#36c}
  </style></head><body class="${classes}"><header class="mw-header">Wikipedia Original</header><div class="mw-page-container"><div class="mw-page-container-inner"><aside class="vector-column-start">Altes Inhaltsverzeichnis</aside><main id="content" class="mw-body"><div class="vector-page-titlebar"><div class="mw-first-heading-container"><h1 id="firstHeading">Sonnensystem</h1></div><div id="p-lang-btn"><ul><li class="interlanguage-link"><a class="interlanguage-link-target" href="https://en.wikipedia.org/wiki/Solar_System" lang="en">English</a></li><li class="interlanguage-link"><a href="https://fr.wikipedia.org/wiki/Syst%C3%A8me_solaire">Français</a></li><li class="interlanguage-link"><a href="javascript:alert(1)">Unsafe</a></li></ul></div></div><nav class="vector-page-toolbar"><span id="ca-edit"><a href="/w/index.php?title=Sonnensystem&amp;action=edit">Bearbeiten</a></span><span id="ca-history"><a href="/w/index.php?title=Sonnensystem&amp;action=history">Versionen</a></span><span id="ca-talk"><a href="/wiki/Diskussion:Sonnensystem">Diskussion</a></span></nav><div id="bodyContent"><div id="siteSub">Aus Wikipedia</div><div id="mw-content-text"><div class="mw-parser-output"><table class="infobox"><tbody><tr><th colspan="2">Unser Sonnensystem</th></tr><tr><td>Stern</td><td>Sonne</td></tr><tr><td>Planeten</td><td>8</td></tr><tr><td>Alter</td><td>4,6 Milliarden Jahre</td></tr></tbody></table><p><b>Das Sonnensystem</b> ist das Planetensystem, in dem sich die <a href="/wiki/Erde">Erde</a> befindet.<sup class="reference"><a href="#cite_note-1">[1]</a></sup> ${p}</p><p>${p}</p>${heading(2, 'Aufbau', 'Aufbau')}<p>${p.repeat(3)}</p>${heading(3, 'Allgemeine_Struktur', 'Allgemeine Struktur')}<p>${p.repeat(3)}</p><table class="wikitable"><tbody><tr><th>Planet</th><th>Entfernung</th></tr><tr><td>Merkur</td><td>0,39 AE</td></tr><tr><td>Erde</td><td>1 AE</td></tr></tbody></table>${heading(2, 'Äußere_Zonen', 'Äußere Zonen')}<p>${p.repeat(5)}</p>${heading(2, 'Entstehung', 'Entstehung')}<p>${p.repeat(6)}</p>${heading(2, 'Einzelnachweise', 'Einzelnachweise')}<ol class="references"><li id="cite_note-1">NASA: Solar System.</li></ol></div></div><div class="catlinks">Kategorie: Sonnensystem</div></div></main></div></div><footer id="footer">Der Text ist unter der Lizenz Creative Commons Attribution-ShareAlike verfügbar.</footer></body></html>`;
}

async function mockStorage(page, saved = {}) {
  await page.addInitScript(saved => {
    const listeners = [];
    const values = { ...saved };
    window.__storage = values;
    window.__storageFail = false;
    window.browser = {
      i18n: { getUILanguage: () => 'de-DE' },
      storage: {
        local: {
          get: async keys => Object.fromEntries(keys.filter(key => key in values).map(key => [key, values[key]])),
          set: async patch => {
            if (window.__storageFail) throw new Error('Storage unavailable');
            const changes = {};
            for (const [key, value] of Object.entries(patch)) { changes[key] = { oldValue: values[key], newValue: value }; values[key] = value; }
            listeners.forEach(listener => listener(changes, 'local'));
          }
        },
        onChanged: { addListener: listener => listeners.push(listener) }
      }
    };
  }, saved);
}
async function setup(page, options = {}) {
  const html = options.html || fixture(options);
  await mockStorage(page, options.saved);
  await page.route('https://de.wikipedia.org/**', route => route.fulfill({ contentType: 'text/html', body: html }));
  await page.goto(options.url || 'https://de.wikipedia.org/wiki/Sonnensystem');
  await page.addStyleTag({ path: path.join(extensionPath, 'styles.css') });
  await page.addScriptTag({ path: path.join(extensionPath, 'common.js') });
  const before = await page.locator('#mw-content-text').innerHTML();
  await page.addScriptTag({ path: path.join(extensionPath, 'content.js') });
  return before;
}
module.exports = { fixture, mockStorage, setup, extensionPath };
