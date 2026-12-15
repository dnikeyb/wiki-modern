(() => {
  'use strict';
  const W = globalThis.WikiModern;
  if (!W || !W.eligible(location.href, document) || document.getElementById('wm-shell')) return;

  const root = document.documentElement;
  const article = document.querySelector('#mw-content-text .mw-parser-output');
  const title = document.getElementById('firstHeading');
  const t = W.translate(root.lang);
  const { el, icon, button } = W;
  let settings = { ...W.defaults };
  let temporaryOriginal = false;
  let headings = [];
  let headingOffsets = [];
  let navLinks = [];
  let scheduled = 0;
  let activeIndex = -1;
  let articleBottom = 0;
  let started = false;

  const shell = el('div', { id: 'wm-shell', lang: root.lang?.startsWith('de') ? 'de' : 'en', dir: root.dir || 'ltr' });
  const skip = el('a', { class: 'wm-skip', href: '#firstHeading', text: t.skip });
  skip.addEventListener('click', () => {
    title.setAttribute('tabindex', '-1');
    title.focus({ preventScroll: true });
  });
  const brand = el('a', { class: 'wm-brand', href: '/', title: t.home, 'aria-label': t.home }, [
    el('span', { class: 'wm-logo', 'aria-hidden': 'true' }, [icon('book')]),
    el('strong', { text: 'Wiki Modern' })
  ]);
  const search = el('form', { class: 'wm-search', action: '/w/index.php', method: 'get', role: 'search', 'aria-label': t.search }, [
    icon('search'), el('input', { type: 'hidden', name: 'title', value: 'Special:Search' }),
    el('input', { type: 'search', name: 'search', placeholder: t.search, 'aria-label': t.search, autocomplete: 'off', required: '' }),
    button(t.searchButton, 'arrow', 'wm-search-submit')
  ]);
  const input = search.querySelector('input[type=search]');
  search.querySelector('button').type = 'submit';
  const searchButton = button(t.search, 'search', 'wm-search-trigger');
  searchButton.setAttribute('aria-expanded', 'false');
  function showSearch(open) {
    searchButton.setAttribute('aria-expanded', String(open));
    search.classList.toggle('wm-search-open', open);
    if (open) input.focus();
  }
  searchButton.addEventListener('click', () => showSearch(!search.classList.contains('wm-search-open')));
  search.addEventListener('keydown', event => {
    if (event.key === 'Escape' && search.classList.contains('wm-search-open')) {
      event.preventDefault();
      showSearch(false);
      searchButton.focus();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!search.contains(event.target) && !searchButton.contains(event.target)) showSearch(false);
  });
  const tocButton = button(t.tocToggle, 'list', 'wm-toc-trigger');
  const languageButton = button(t.languages, 'globe', 'wm-language-trigger');
  languageButton.append(el('span', { text: (root.lang || location.hostname.split('.')[0]).split('-')[0].toUpperCase() }));
  const settingsButton = button(t.appearance, 'type', 'wm-appearance-trigger');
  settingsButton.setAttribute('aria-keyshortcuts', 'Alt+Shift+M');
  settingsButton.append(el('span', { text: t.appearance }));
  const toolsButton = button(t.tools, 'more');
  const header = el('header', { class: 'wm-header' }, [brand, search, el('div', { class: 'wm-header-actions' }, [searchButton, tocButton, languageButton, settingsButton, toolsButton])]);
  const progressBar = el('div', { class: 'wm-progress-bar', 'aria-hidden': 'true' });
  const progressLabel = el('span', { text: '0 %' });
  const progress = el('div', { class: 'wm-progress', role: 'progressbar', 'aria-label': t.progress, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' }, [progressBar]);
  const desktopNav = el('nav', { class: 'wm-toc', 'aria-label': t.contents });
  const sidebar = el('aside', { class: 'wm-sidebar' }, [
    el('div', { class: 'wm-sidebar-title' }, [icon('list'), t.contents]), desktopNav,
    el('div', { class: 'wm-sidebar-bottom' }, [el('div', { class: 'wm-progress-label' }, [el('span', { text: t.progress }), progressLabel]), progress])
  ]);
  const restore = button(t.modern, 'book', 'wm-restore');
  restore.append(el('span', { text: t.modern }));
  restore.hidden = true;
  restore.addEventListener('click', () => { temporaryOriginal = false; apply(); });
  const backTop = button(t.top, 'arrow', 'wm-back-top');
  backTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    title.setAttribute('tabindex', '-1');
    title.focus({ preventScroll: true });
  });
  shell.append(skip, header, sidebar, backTop, restore);
  document.body.prepend(shell);

  const dialogs = [];
  function makeDialog(name, label, trigger) {
    const dialog = el('dialog', { class: `wm-dialog wm-dialog-${name}`, id: `wm-${name}`, 'aria-labelledby': `wm-${name}-heading` });
    const close = button(t.close, 'close');
    const heading = el('h2', { id: `wm-${name}-heading`, text: label, tabindex: '-1' });
    dialog.append(el('div', { class: 'wm-dialog-heading' }, [heading, close]));
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      const bounds = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) dialog.close();
    });
    trigger?.setAttribute('aria-haspopup', 'dialog');
    trigger?.setAttribute('aria-controls', dialog.id);
    trigger?.setAttribute('aria-expanded', 'false');
    const open = () => {
      dialogs.forEach(other => { if (other.open) other.close(); });
      dialog.showModal();
      dialog.scrollTop = 0;
      heading.focus({ preventScroll: true });
      trigger?.setAttribute('aria-expanded', 'true');
    };
    trigger?.addEventListener('click', open);
    dialog.addEventListener('close', () => trigger?.setAttribute('aria-expanded', 'false'));
    shell.append(dialog);
    dialogs.push(dialog);
    return { dialog, open };
  }
  const appearance = makeDialog('appearance', t.settings, settingsButton);
  const settingsBody = el('div', { class: 'wm-settings-body' });
  appearance.dialog.append(settingsBody);
  const settingsView = W.settingsUI(settingsBody, t, async patch => {
    try { await W.write(patch); settings = W.normalize({ ...settings, ...patch }); apply(); settingsView.status(true); }
    catch { settingsView.update(settings); settingsView.status(false); }
  });
  const mobileToc = makeDialog('contents', t.contents, tocButton);
  const mobileNav = el('nav', { class: 'wm-toc', 'aria-label': t.contents });
  mobileToc.dialog.append(mobileNav);

  function safeLink(node, { wikipediaOnly = false } = {}) {
    if (!node?.getAttribute('href')) return null;
    try {
      const url = new URL(node.getAttribute('href'), location.href);
      if (url.protocol !== 'https:' || (wikipediaOnly ? !/(^|\.)wikipedia\.org$/.test(url.hostname) : url.origin !== location.origin)) return null;
      return url.href;
    } catch { return null; }
  }
  const languageDialog = makeDialog('languages', t.languages, languageButton);
  const languageSearch = el('input', { class: 'wm-language-search', type: 'search', placeholder: t.languageSearch, 'aria-label': t.languageSearch });
  const languageList = el('div', { class: 'wm-language-list' });
  const emptyLanguages = el('p', { class: 'wm-empty', text: t.languageEmpty });
  emptyLanguages.hidden = true;
  languageDialog.dialog.append(languageSearch, languageList, emptyLanguages);
  function buildLanguages() {
    const seen = new Set();
    const links = [];
    document.querySelectorAll('.interlanguage-link a, a.interlanguage-link-target').forEach(node => {
      const href = safeLink(node, { wikipediaOnly: true });
      if (!href || seen.has(href)) return;
      seen.add(href);
      const name = node.textContent.trim();
      if (!name) return;
      links.push(el('a', { href, text: name, lang: node.lang || node.getAttribute('hreflang') || '', class: 'wm-language-link' }));
    });
    languageList.replaceChildren(...links);
    if (!links.length) {
      const fallback = button(t.noLanguages, null, 'wm-tool-link');
      fallback.addEventListener('click', showOriginal);
      languageList.append(fallback);
    }
    languageSearch.hidden = !links.length;
  }
  languageButton.addEventListener('click', () => { buildLanguages(); languageSearch.value = ''; emptyLanguages.hidden = true; if (!languageSearch.hidden) languageSearch.focus(); });
  languageSearch.addEventListener('input', () => {
    const query = languageSearch.value.toLocaleLowerCase().trim();
    let visible = 0;
    languageList.querySelectorAll('a').forEach(link => { link.hidden = !link.textContent.toLocaleLowerCase().includes(query); if (!link.hidden) visible++; });
    emptyLanguages.hidden = visible > 0;
  });

  const toolsDialog = makeDialog('tools', t.tools, toolsButton);
  const toolsList = el('div', { class: 'wm-tools-list' });
  for (const [selector, label] of [['#ca-edit a, #ca-ve-edit a', t.edit], ['#ca-history a', t.history], ['#ca-talk a', t.talk]]) {
    const href = safeLink(document.querySelector(selector));
    if (href) toolsList.append(el('a', { class: 'wm-tool-link', href }, [el('span', { text: label }), icon('external')]));
  }
  const original = button(t.original, null, 'wm-tool-link');
  original.append(icon('external'));
  original.addEventListener('click', showOriginal);
  toolsList.append(el('a', { class: 'wm-tool-link', href: '/wiki/Special:Random', text: t.random }), original);
  toolsDialog.dialog.append(toolsList);

  // The original file anchors remain intact (including modified clicks and menus).
  const viewer = makeDialog('image', t.imageView);
  const preview = el('img', { class: 'wm-image-preview', alt: '', decoding: 'async' });
  const imageStatus = el('p', { class: 'wm-image-status', role: 'status' });
  const imageStage = el('div', { class: 'wm-image-stage', tabindex: '0', 'aria-label': t.imageView }, [preview]);
  const imageCaption = el('p', { class: 'wm-image-caption' });
  const sourceLink = el('a', { class: 'wm-image-source', target: '_blank', rel: 'noopener noreferrer', text: t.imageSource });
  const zoomButton = button(t.zoom, 'search', 'wm-image-zoom');
  zoomButton.append(el('span', { text: t.zoom }));
  zoomButton.setAttribute('aria-pressed', 'false');
  viewer.dialog.append(imageStage, imageStatus, imageCaption, el('div', { class: 'wm-image-actions' }, [zoomButton, sourceLink]));
  let imageOpener = null;
  function setZoom(zoomed, x = .5, y = .5) {
    imageStage.classList.toggle('wm-image-zoomed', zoomed);
    zoomButton.setAttribute('aria-pressed', String(zoomed));
    const label = zoomed ? t.fit : t.zoom;
    zoomButton.setAttribute('aria-label', label);
    zoomButton.title = label;
    zoomButton.querySelector('span').textContent = label;
    // At least double the fitted size; never crop or stretch the source ratio.
    if (zoomed) preview.style.width = `${Math.max(preview.naturalWidth, imageStage.clientWidth * 2)}px`;
    else preview.style.removeProperty('width');
    if (zoomed) {
      imageStage.scrollTo(preview.width * x - imageStage.clientWidth / 2, preview.height * y - imageStage.clientHeight / 2);
    } else imageStage.scrollTo(0, 0);
  }
  zoomButton.addEventListener('click', () => setZoom(!imageStage.classList.contains('wm-image-zoomed')));
  preview.addEventListener('click', event => {
    if (zoomButton.disabled) return;
    const box = preview.getBoundingClientRect();
    setZoom(!imageStage.classList.contains('wm-image-zoomed'), (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
  });
  preview.addEventListener('load', () => { imageStatus.textContent = ''; zoomButton.disabled = false; });
  preview.addEventListener('error', () => { if (viewer.dialog.open) imageStatus.textContent = t.imageError; zoomButton.disabled = true; });
  viewer.dialog.addEventListener('close', () => {
    root.removeAttribute('data-wm-viewer-open');
    preview.removeAttribute('src');
    imageOpener?.focus({ preventScroll: true });
    imageOpener = null;
  });
  function mediaURL(value) {
    if (!value?.trim()) return null;
    try {
      const url = new URL(value, location.href);
      return url.protocol === 'https:' && /(^|\.)(wikimedia|wikipedia)\.org$/.test(url.hostname) ? url.href : null;
    } catch { return null; }
  }
  document.addEventListener('click', event => {
    if (!root.hasAttribute('data-wm-active') || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a.mw-file-description, a.image');
    if (!link || !article.contains(link) || link.closest('[typeof~="mw:Extension/imagemap"]')) return;
    const img = link.querySelector('img');
    if (!img || img.hasAttribute('usemap') || img.classList.contains('mwe-math-fallback-image-inline')) return;
    if (Math.max(img.width, img.height) < 80) return;
    const source = mediaURL(link.href);
    let url = mediaURL(img.currentSrc || img.src);
    if (!url || !source) return;
    const candidates = img.srcset.split(/,\s+/).map(item => item.trim().split(/\s+/)).filter(([src]) => mediaURL(src));
    candidates.sort((a, b) => (parseFloat(b[1]) || 1) - (parseFloat(a[1]) || 1));
    if (candidates.length) url = mediaURL(candidates[0][0]);
    event.preventDefault();
    event.stopImmediatePropagation();
    imageOpener = link;
    setZoom(false);
    imageStatus.textContent = t.imageLoading;
    zoomButton.disabled = true;
    const caption = img.closest('figure, .thumb')?.querySelector('figcaption, .thumbcaption')?.textContent.trim()
      || img.closest('.infobox')?.querySelector('.infobox-caption')?.textContent.trim() || img.alt || link.title;
    preview.alt = img.alt || caption || t.imageView;
    imageCaption.textContent = caption || '';
    sourceLink.href = source;
    viewer.open();
    root.setAttribute('data-wm-viewer-open', '');
    preview.src = url;
  }, true);

  const meta = el('div', { class: 'wm-article-meta', dir: 'ltr', lang: shell.lang }, [icon('time'), el('span', { class: 'wm-reading-time' })]);
  const titleContainer = title.closest('.mw-first-heading-container') || title;
  titleContainer.after(meta);

  // Keep the introduction above large lead tables on narrow screens. Remember
  // the exact location so native Wikipedia, editing and print keep their order.
  const narrow = matchMedia('screen and (max-width: 760px)');
  const lead = article.querySelector(':scope > section[data-mw-section-id="0"]') || article;
  const introduction = lead.querySelector(':scope > p:not(.mw-empty-elt):not(:empty)');
  const leadMedia = [...lead.children].find(node => node.matches('.infobox, .wikitable.float-right, .wikitable.float-left, figure[typeof~="mw:File/Thumb"]'));
  const placeholder = document.createComment('Wiki Modern');
  function positionLead() {
    if (!introduction?.isConnected || !leadMedia?.isConnected) return;
    if (narrow.matches && root.hasAttribute('data-wm-active')) {
      if (!placeholder.parentNode && (leadMedia.compareDocumentPosition(introduction) & Node.DOCUMENT_POSITION_FOLLOWING)) {
        leadMedia.before(placeholder);
        introduction.after(leadMedia);
      }
    } else if (placeholder.parentNode) placeholder.replaceWith(leadMedia);
  }
  narrow.addEventListener('change', positionLead);

  function showOriginal() {
    temporaryOriginal = true;
    apply();
    restore.focus();
  }
  function apply() {
    const editorOpen = document.body.classList.contains('ve-activated') || document.body.classList.contains('ve-active') || !!document.querySelector('.ve-ui-surface');
    const active = settings.enabled && !temporaryOriginal && !editorOpen;
    root.toggleAttribute('data-wm-active', active);
    positionLead();
    for (const key of ['theme', 'font', 'width', 'focus', 'linkStyle']) {
      const attribute = `data-wm-${key === 'linkStyle' ? 'link-style' : key}`;
      if (active) root.setAttribute(attribute, String(settings[key]));
      else root.removeAttribute(attribute);
    }
    if (active) root.style.setProperty('--wm-font-size', `${settings.fontSize}px`);
    else root.style.removeProperty('--wm-font-size');
    restore.hidden = !settings.enabled || !temporaryOriginal || editorOpen;
    settingsView.update(settings);
    if (!active) dialogs.forEach(dialog => { if (dialog.open) dialog.close(); });
    requestAnimationFrame(measure);
  }
  function rebuildContents() {
    headings = [...article.querySelectorAll('h2, h3')].filter(heading => !heading.closest('.navbox, .infobox, .metadata, .toc'));
    const items = [{ target: title, name: t.overview, level: 1 }];
    headings.forEach((heading, index) => {
      const anchor = heading.id ? heading : heading.querySelector('[id]');
      // Older skins keep the fragment ID on .mw-headline inside the heading.
      if (!anchor) return;
      const copy = heading.cloneNode(true);
      copy.querySelectorAll('.mw-editsection, .mw-headline-number, .mw-collapsible-toggle').forEach(node => node.remove());
      items.push({ target: anchor, heading, name: copy.textContent.trim(), level: heading.tagName === 'H2' ? 2 : 3, index });
    });
    headings = items.map(item => item.heading || item.target);
    navLinks = [];
    for (const nav of [desktopNav, mobileNav]) {
      const list = el('ol', { class: 'wm-toc-list' });
      items.forEach((item, index) => {
        const link = el('a', { class: `wm-toc-link wm-toc-level-${item.level}`, href: `#${encodeURIComponent(item.target.id)}`, text: item.name });
        link.addEventListener('click', () => {
          if (mobileToc.dialog.open) mobileToc.dialog.close();
          // Keep the real fragment navigation (including browser history) intact.
          item.heading?.closest('section')?.classList.remove('mf-section-collapsed');
          item.target.setAttribute('tabindex', '-1');
          item.target.focus({ preventScroll: true });
        });
        navLinks.push({ link, index });
        list.append(el('li', {}, [link]));
      });
      nav.replaceChildren(list);
      if (items.length === 1) nav.append(el('p', { class: 'wm-empty', text: t.noSections }));
    }
    // Templates embed CSS and long reference lists. Neither is reading prose.
    const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.parentElement.closest('style, script, noscript, .navbox, .infobox, .reflist, .references, .mw-editsection, .toc') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    const parts = [];
    while (walker.nextNode()) parts.push(walker.currentNode.textContent);
    const text = parts.join(' ').trim();
    const words = text.match(/[\p{L}\p{N}]+/gu)?.length || 0;
    const cjk = text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu)?.length || 0;
    const minutes = Math.max(1, Math.ceil(words / 230 + cjk / 500));
    const sections = items.filter(item => item.level === 2).length;
    meta.querySelector('.wm-reading-time').textContent = `${minutes} ${t.readTime}` +
      (sections ? `   ·   ${sections} ${sections === 1 ? t.section : t.sections}` : '');
    activeIndex = -1;
    measure();
  }
  function measure() {
    if (!root.hasAttribute('data-wm-active')) return;
    headingOffsets = headings.map(heading => heading.getBoundingClientRect().top + window.scrollY);
    articleBottom = article.getBoundingClientRect().bottom + window.scrollY;
    updateScroll();
  }
  function updateScroll() {
    scheduled = 0;
    if (!root.hasAttribute('data-wm-active')) return;
    const total = articleBottom - window.innerHeight;
    const percentage = total <= 0 ? 100 : Math.round(Math.min(100, Math.max(0, window.scrollY / total * 100)));
    if (header.style.getPropertyValue('--wm-read') !== `${percentage}%`) {
      header.style.setProperty('--wm-read', `${percentage}%`);
      progressBar.style.width = `${percentage}%`;
      progress.setAttribute('aria-valuenow', String(percentage));
      progressLabel.textContent = `${percentage} %`;
    }
    backTop.hidden = window.scrollY < 600;
    let index = 0;
    for (let i = 0; i < headingOffsets.length; i++) { if (headingOffsets[i] <= window.scrollY + 150) index = i; }
    if (total > 0 && window.scrollY >= total - 1) index = Math.max(0, headingOffsets.length - 1);
    if (activeIndex !== index) {
      activeIndex = index;
      navLinks.forEach(({ link, index: linkIndex }) => {
        if (linkIndex === index) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
      const current = desktopNav.querySelector('[aria-current]');
      if (current && !sidebar.matches(':hover, :focus-within')) {
        const position = current.getBoundingClientRect().top - desktopNav.getBoundingClientRect().top + desktopNav.scrollTop;
        if (position < desktopNav.scrollTop || position > desktopNav.scrollTop + desktopNav.clientHeight - 55) desktopNav.scrollTop = Math.max(0, position - 80);
      }
    }
  }
  function scheduleScroll() { if (!scheduled) scheduled = requestAnimationFrame(updateScroll); }
  window.addEventListener('scroll', scheduleScroll, { passive: true });
  window.addEventListener('resize', measure, { passive: true });
  document.addEventListener('keydown', event => {
    if (event.altKey && event.shiftKey && event.code === 'KeyM' && root.hasAttribute('data-wm-active')) {
      event.preventDefault();
      if (appearance.dialog.open) appearance.dialog.close(); else appearance.open();
    }
  });
  const resizeObserver = new ResizeObserver(measure);
  resizeObserver.observe(article);
  let rebuildTimer;
  new MutationObserver(mutations => {
    const changed = mutations.some(mutation => [...mutation.addedNodes, ...mutation.removedNodes].some(node => node.nodeType === 1 && (node.matches('h2, h3') || node.querySelector('h2, h3'))));
    if (changed) { clearTimeout(rebuildTimer); rebuildTimer = setTimeout(rebuildContents, 150); }
  }).observe(article, { childList: true, subtree: true });
  new MutationObserver(() => { if (started) apply(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const next = { ...settings };
    for (const key of Object.keys(W.defaults)) if (changes[`wm.${key}`]) next[key] = changes[`wm.${key}`].newValue ?? W.defaults[key];
    settings = W.normalize(next);
    if (!settings.enabled) temporaryOriginal = false;
    if (started) apply();
  });
  async function start() {
    try { settings = await W.read(); } catch { settingsView.status(false); }
    started = true;
    rebuildContents();
    apply();
  }
  start();
})();
