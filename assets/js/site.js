/* Harrison's 22e study site — shared site script (generic; the part's data is in site-data.js).
   Builds the page shell (top bar, contents, drawer, search, notes, pager) and
   enhances declarative components. See AUTHORING.md for the markup. */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ data */
  // Chapter list and part details come from assets/js/site-data.js (written by assemble_site.py).
  const DATA = window.SITE_DATA || { part: { n: Number(document.documentElement.dataset.part) || 0, title: '' }, chapters: [] };
  const CHAPTERS = DATA.chapters;
  const PART = Object.assign({ book: 'Harrison’s Principles of Internal Medicine, 22e' }, DATA.part);
  const KEY = 'hpim22.p' + PART.n + '.';

  /* --------------------------------------------------------------- helpers */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(KEY + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  const ICON = {
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };
  const slug = (s) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const body = document.body;
  const root = body.dataset.root || '.';
  const chNum = Number(body.dataset.ch || 0);
  const chapter = CHAPTERS.find((c) => c.n === chNum);
  const fileName = location.pathname.split('/').pop() || 'index.html';
  const chapterHref = (file) => (root === '.' ? 'chapters/' : '') + file;
  const homeHref = root === '.' ? 'index.html' : '../index.html';

  /* ----------------------------------------------------------------- theme */
  function setTheme(t) {
    document.documentElement.dataset.theme = t;
    store.set('theme', t);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || (t === 'dark' ? '#070c11' : '#e7eef3'));
    const btn = $('#theme-btn');
    if (btn) { btn.innerHTML = t === 'dark' ? ICON.sun : ICON.moon; btn.setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'); }
  }

  /* -------------------------------------------------------------- progress */
  function pageProgress(file) { return store.get('prog.' + file, { done: [], total: 0 }); }
  function chapterProgress(c) {
    const files = c.pages ? c.pages.map((p) => p.file) : [c.file];
    const counts = (window.SECTION_COUNTS || {});
    let done = 0, total = 0;
    files.forEach((f) => {
      const p = pageProgress(f);
      const t = p.total || counts[f] || 0;
      total += t; done += Math.min(p.done.length, t || p.done.length);
    });
    return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
  }

  /* ----------------------------------------------------------------- shell */
  function buildTopbar() {
    const bar = h('header', { class: 'topbar', role: 'banner' });
    const menuBtn = h('button', { class: 'tb-btn tb-toc-btn', id: 'menu-btn', 'aria-label': 'Open contents and chapter list', html: ICON.menu + '<span class="lbl sr-only">Contents</span>' });
    const brand = h('a', { class: 'brand', href: homeHref, html:
      `<span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12h5l2.2-5.5L12 18l2.4-6H23"/></svg><span>P${PART.n}</span></span><span class="brand-text"><b>${chapter ? 'Ch ' + chapter.n + ' · ' + esc(chapter.short) : esc(PART.title)}</b><small>Harrison’s 22e · Part ${PART.n}</small></span>` });
    const search = h('button', { class: 'tb-btn tb-search', id: 'search-btn', 'aria-label': 'Search Part ' + PART.n, html: ICON.search + '<span class="grow">Search Part ' + PART.n + '</span><span class="kbd-hint">/</span>' });
    const theme = h('button', { class: 'tb-btn', id: 'theme-btn', 'aria-label': 'Toggle theme' });
    const home = h('a', { class: 'tb-btn', href: homeHref, 'aria-label': 'Part ' + PART.n + ' home', html: ICON.home });
    bar.append(menuBtn, brand, h('div', { class: 'spacer' }), search, home, theme, h('div', { class: 'read-progress', 'aria-hidden': 'true' }));
    body.prepend(bar);
    menuBtn.addEventListener('click', openDrawer);
    search.addEventListener('click', openSearch);
    theme.addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
    setTheme(document.documentElement.dataset.theme || 'light');
    // reading progress
    const rp = $('.read-progress', bar);
    let ticking = false;
    const upd = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      rp.style.setProperty('--p', max > 0 ? Math.min(1, scrollY / max).toFixed(4) : 0);
      ticking = false;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
    upd();
  }

  function buildChapterList() {
    const ul = h('ol', { class: 'chapter-list' });
    CHAPTERS.forEach((c) => {
      const pr = chapterProgress(c);
      ul.append(h('li', {}, h('a', { href: root === '.' ? 'chapters/' + c.file : c.file, 'aria-current': c.n === chNum ? 'page' : null, html:
        `<span class="n">${c.n}</span><span>${esc(c.title)}</span><span class="pct">${pr.pct ? pr.pct + '%' : ''}</span>` })));
    });
    return ul;
  }

  let tocLinks = [];
  function buildToc(sections) {
    const nav = h('nav', { class: 'toc', 'aria-label': 'On this page' });
    if (chapter) {
      nav.append(h('a', { class: 'toc-chapter', href: '#top', html: `<small>Chapter ${chapter.n}</small><b>${esc(chapter.title)}</b>` }));
      if (chapter.pages) {
        const pg = h('div', { class: 'toc-pages' });
        chapter.pages.forEach((p, i) => pg.append(h('a', { href: p.file, 'aria-current': p.file === fileName ? 'page' : null }, `${i + 1}. ${p.title}`)));
        nav.append(pg);
      }
    }
    nav.append(h('div', { class: 'toc-head' }, 'On this page'));
    const ol = h('ol');
    sections.forEach((s) => {
      const h2 = $('h2', s);
      const li = h('li', { 'data-sec': s.id });
      li.append(h('a', { class: 'toc-l2', href: '#' + s.id, html: `<span class="tick" aria-hidden="true"></span><span>${s.dataset.toc || h2.innerHTML.replace(/<[^>]+>/g, '')}</span>` }));
      const subs = $$('h3[id]', s).filter((x) => !x.closest('.widget, .tabs, details, .review, .deck, .quiz'));
      if (subs.length && subs.length <= 12) {
        const sol = h('ol');
        subs.forEach((x) => sol.append(h('li', {}, h('a', { class: 'toc-l3', href: '#' + x.id }, x.dataset.toc || x.textContent))));
        li.append(sol);
      }
      ol.append(li);
    });
    const rev = $('#review');
    if (rev) ol.append(h('li', {}, h('a', { class: 'toc-l2', href: '#review', html: '<span class="tick" aria-hidden="true" style="border-style:dashed"></span><span>Review: flashcards &amp; quiz</span>' })));
    nav.append(ol);
    nav.append(h('div', { class: 'toc-progress', html: '<span class="lbl"></span><div class="bar"><i></i></div>' }));
    return nav;
  }

  function buildDrawer(sections) {
    const dr = h('aside', { class: 'drawer', id: 'drawer', 'aria-label': 'Navigation', 'aria-hidden': 'true' });
    const close = h('button', { class: 'tb-btn drawer-close', 'aria-label': 'Close navigation', html: ICON.close });
    const tabs = h('div', { class: 'drawer-tabs', role: 'tablist' });
    const pOn = h('div', {}), pCh = h('div', { hidden: true });
    if (sections.length) pOn.append(buildToc(sections)); else { pOn.hidden = true; pCh.hidden = false; }
    pCh.append(buildChapterList());
    const tOn = h('button', { role: 'tab', 'aria-selected': sections.length ? 'true' : 'false' }, 'On this page');
    const tCh = h('button', { role: 'tab', 'aria-selected': sections.length ? 'false' : 'true' }, 'All chapters');
    tOn.onclick = () => { pOn.hidden = false; pCh.hidden = true; tOn.setAttribute('aria-selected', 'true'); tCh.setAttribute('aria-selected', 'false'); };
    tCh.onclick = () => { pOn.hidden = true; pCh.hidden = false; tCh.setAttribute('aria-selected', 'true'); tOn.setAttribute('aria-selected', 'false'); };
    if (sections.length) tabs.append(tOn);
    tabs.append(tCh);
    dr.append(close, tabs, pOn, pCh);
    const bd = h('div', { class: 'drawer-backdrop' });
    body.append(bd, dr);
    close.onclick = closeDrawer; bd.onclick = closeDrawer;
    dr.addEventListener('click', (e) => { if (e.target.closest('a')) closeDrawer(); });
  }
  function openDrawer() {
    if (innerWidth >= 1024 && $('.layout > .toc')) { // desktop: drawer only shows chapter list
      const t = $$('#drawer .drawer-tabs button').pop(); if (t) t.click();
    }
    body.classList.add('drawer-open'); $('#drawer').setAttribute('aria-hidden', 'false');
    setTimeout(() => $('#drawer .drawer-close').focus(), 50);
  }
  function closeDrawer() { body.classList.remove('drawer-open'); const d = $('#drawer'); if (d) d.setAttribute('aria-hidden', 'true'); }

  /* --------------------------------------------------------------- sections */
  function setupSections(sections) {
    const file = fileName;
    const prog = pageProgress(file);
    prog.total = sections.length;
    prog.done = prog.done.filter((id) => sections.some((s) => s.id === id));
    store.set('prog.' + file, prog);

    sections.forEach((s, i) => {
      const h2 = $('h2', s);
      if (h2 && !h2.parentElement.classList.contains('sec-head')) {
        const head = h('div', { class: 'sec-head' }, h('span', { class: 'sec-num', 'aria-hidden': 'true' }, String(i + 1).padStart(2, '0')));
        h2.replaceWith(head); head.append(h2);
      }
      $$('h3', s).forEach((x) => { if (!x.id) x.id = s.id + '-' + slug(x.textContent); });
      const btn = h('button', { type: 'button', 'aria-pressed': prog.done.includes(s.id) ? 'true' : 'false' });
      const paint = () => { const on = btn.getAttribute('aria-pressed') === 'true'; btn.innerHTML = on ? '✓ Understood' : 'Mark as understood'; };
      paint();
      btn.onclick = () => {
        const p = pageProgress(file);
        const on = btn.getAttribute('aria-pressed') !== 'true';
        btn.setAttribute('aria-pressed', on ? 'true' : 'false'); paint();
        p.done = on ? Array.from(new Set([...p.done, s.id])) : p.done.filter((x) => x !== s.id);
        p.total = sections.length; store.set('prog.' + file, p); paintProgress(sections);
      };
      s.append(h('div', { class: 'mark-done' }, h('span', { class: 'gap' }, 'Finished this section?'), btn));
    });
  }
  function paintProgress(sections) {
    const p = pageProgress(fileName);
    $$('.toc li[data-sec]').forEach((li) => li.classList.toggle('done', p.done.includes(li.dataset.sec)));
    $$('.toc-progress').forEach((el) => {
      $('.lbl', el).textContent = `${p.done.length} of ${sections.length} sections understood`;
      $('.bar i', el).style.width = (sections.length ? (p.done.length / sections.length) * 100 : 0) + '%';
    });
  }
  function scrollSpy(sections) {
    const links = $$('.toc a.toc-l2, .toc a.toc-l3');
    const targets = links.map((a) => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
    const setActive = () => {
      const y = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h')) || 60) + 40;
      let cur = null;
      for (const t of targets) { if (t.getBoundingClientRect().top - y <= 0) cur = t; else break; }
      links.forEach((a) => a.classList.toggle('active', cur && a.getAttribute('href') === '#' + cur.id));
      const act = $('.layout > .toc a.active');
      if (act) {
        const nav = $('.layout > .toc'); const r = act.getBoundingClientRect(), nr = nav.getBoundingClientRect();
        if (r.top < nr.top + 40 || r.bottom > nr.bottom - 40) nav.scrollTop += r.top - nr.top - nr.height / 3;
      }
    };
    let t = false;
    addEventListener('scroll', () => { if (!t) { t = true; requestAnimationFrame(() => { setActive(); t = false; }); } }, { passive: true });
    setActive();
  }

  /* ------------------------------------------------------------- components */
  function enhanceTabs() {
    $$('.tabs').forEach((tabs, ti) => {
      const panels = $$(':scope > .tab', tabs);
      const list = h('div', { class: 'tab-list', role: 'tablist' });
      panels.forEach((p, i) => {
        const id = `tabs${ti}-${i}`;
        p.classList.add('tab-panel'); p.id = id; p.setAttribute('role', 'tabpanel'); p.hidden = i !== 0;
        const b = h('button', { role: 'tab', 'aria-controls': id, 'aria-selected': i === 0 ? 'true' : 'false', type: 'button' }, p.dataset.label || 'Tab ' + (i + 1));
        b.onclick = () => { panels.forEach((q, j) => { q.hidden = j !== i; list.children[j].setAttribute('aria-selected', j === i ? 'true' : 'false'); }); };
        list.append(b);
      });
      tabs.prepend(list);
    });
  }
  function enhanceReveal() {
    $$('.reveal').forEach((r) => {
      const q = r.dataset.q || 'Think it through first…';
      const ans = h('div', { class: 'r-a', hidden: true });
      while (r.firstChild) ans.append(r.firstChild);
      const btn = h('button', { class: 'r-btn', type: 'button' }, 'Reveal answer');
      btn.onclick = () => { ans.hidden = !ans.hidden; btn.textContent = ans.hidden ? 'Reveal answer' : 'Hide answer'; };
      r.append(h('div', { class: 'r-q', html: q }), btn, ans);
    });
  }
  function enhanceFlips() {
    $$('.flip').forEach((f) => {
      if ($('.flip-inner', f)) return;
      const inner = h('div', { class: 'flip-inner' });
      while (f.firstChild) inner.append(f.firstChild);
      f.append(inner);
      f.tabIndex = 0; f.setAttribute('role', 'button'); f.setAttribute('aria-label', 'Flip card');
      const flip = () => f.classList.toggle('flipped');
      f.addEventListener('click', (e) => { if (!e.target.closest('a')) flip(); });
      f.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
      // size the card to its tallest face
      const fit = () => {
        const faces = $$('.front, .back', inner);
        let max = 150;
        faces.forEach((x) => { x.style.position = 'relative'; max = Math.max(max, x.scrollHeight); x.style.position = ''; });
        f.style.minHeight = max + 'px';
      };
      fit(); addEventListener('resize', fit);
    });
  }
  function enhanceDfn() {
    let pop = null;
    const show = (el) => {
      hide();
      pop = h('div', { class: 'tip-pop', role: 'tooltip' }, el.dataset.tip);
      body.append(pop);
      const r = el.getBoundingClientRect(), pr = pop.getBoundingClientRect();
      let x = Math.min(Math.max(12, r.left + r.width / 2 - pr.width / 2), innerWidth - pr.width - 12);
      let y = r.top - pr.height - 8; if (y < 70) y = r.bottom + 8;
      pop.style.left = x + 'px'; pop.style.top = y + 'px';
    };
    const hide = () => { if (pop) { pop.remove(); pop = null; } };
    $$('dfn[data-tip]').forEach((d) => {
      d.tabIndex = 0;
      d.addEventListener('mouseenter', () => show(d)); d.addEventListener('mouseleave', hide);
      d.addEventListener('focus', () => show(d)); d.addEventListener('blur', hide);
      d.addEventListener('click', (e) => { e.stopPropagation(); pop ? hide() : show(d); });
    });
    addEventListener('scroll', hide, { passive: true });
    document.addEventListener('click', hide);
  }

  /* figures + lightbox */
  let lb;
  function enhanceFigures() {
    const figs = $$('figure.fig');
    if (!figs.length) return;
    lb = h('div', { class: 'lightbox', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Figure viewer' });
    const title = h('div', { class: 'lb-title' });
    const zin = h('button', { type: 'button', 'aria-label': 'Zoom' }, '+');
    const cls = h('button', { type: 'button', 'aria-label': 'Close figure', html: ICON.close.replace('<svg', '<svg width="20" height="20"') });
    const stage = h('div', { class: 'lb-stage' });
    const img = h('img', { alt: '' });
    const cap = h('div', { class: 'lb-cap' });
    stage.append(img);
    lb.append(h('div', { class: 'lb-bar' }, title, zin, cls), stage, cap);
    body.append(lb);
    let zoom = 1;
    const setZoom = (z) => {
      zoom = z; stage.classList.toggle('zoomed', z > 1);
      img.style.width = z > 1 ? (img.naturalWidth >= stage.clientWidth * z ? stage.clientWidth * z : img.naturalWidth * Math.max(1, z / 1.4)) + 'px' : '';
      zin.textContent = z > 1 ? '−' : '+';
    };
    zin.onclick = () => setZoom(zoom > 1 ? 1 : 2.2);
    img.ondblclick = () => setZoom(zoom > 1 ? 1 : 2.2);
    const close = () => { lb.hidden = true; setZoom(1); document.documentElement.style.overflow = ''; };
    cls.onclick = close;
    stage.addEventListener('click', (e) => { if (e.target === stage) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !lb.hidden) close(); });
    figs.forEach((f) => {
      const im = $('img', f);
      if (!im) return;
      if (!im.hasAttribute('loading')) im.loading = 'lazy';
      if (!im.closest('.fig-frame')) {
        const fr = h('button', { class: 'fig-frame', type: 'button', 'aria-label': 'Enlarge figure' });
        im.replaceWith(fr); fr.append(im);
      }
      const fr = $('.fig-frame', f);
      fr.append(h('span', { class: 'zoom-hint', 'aria-hidden': 'true' }, '⤢ Enlarge'));
      fr.onclick = () => {
        img.src = im.dataset.full || im.currentSrc || im.src; img.alt = im.alt;
        const fc = $('figcaption', f);
        title.textContent = fc ? (fc.querySelector('b') || fc).textContent : im.alt;
        cap.innerHTML = fc ? fc.innerHTML : '';
        lb.hidden = false; document.documentElement.style.overflow = 'hidden'; cls.focus();
      };
    });
  }

  /* tables */
  function enhanceTables() {
    $$('.table-block').forEach((tb) => {
      const table = $('table', tb);
      if (!table) return;
      if (!table.parentElement.classList.contains('table-scroll')) {
        const sc = h('div', { class: 'table-scroll', tabindex: '0' }); table.replaceWith(sc); sc.append(table);
      }
      const cap = $('.table-cap', tb);
      const tools = h('div', { class: 't-tools' });
      const fs = h('button', { type: 'button', title: 'Full screen' }, '⤢ Expand');
      fs.onclick = () => {
        const on = tb.classList.toggle('fullscreen');
        fs.textContent = on ? '✕ Close' : '⤢ Expand';
        document.documentElement.style.overflow = on ? 'hidden' : '';
      };
      tools.append(fs);
      if (cap) cap.append(tools);
      const rows = $$('tbody tr', table);
      if (tb.hasAttribute('data-filter') || rows.length >= 12) {
        const inp = h('input', { class: 'table-filter', type: 'search', placeholder: 'Filter rows…', 'aria-label': 'Filter table rows' });
        inp.oninput = () => {
          const q = inp.value.trim().toLowerCase();
          rows.forEach((r) => { r.hidden = q && !r.classList.contains('group') && !r.textContent.toLowerCase().includes(q); });
        };
        $('.table-scroll', tb).before(inp);
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { const t = $('.table-block.fullscreen'); if (t) $('.t-tools button', t).click(); }
    });
  }

  /* flashcards */
  function buildDecks() {
    $$('script.flashcards').forEach((sc, di) => {
      let cards; try { cards = JSON.parse(sc.textContent); } catch (e) { console.error('Bad flashcards JSON', e); return; }
      const id = 'deck.' + fileName + '.' + di;
      const st = store.get(id, { known: [] });
      let order = cards.map((_, i) => i), pos = 0, onlyUnknown = false;
      const wrap = h('div', { class: 'deck' });
      const count = h('span', { class: 'deck-count' });
      const card = h('div', { class: 'deck-card', tabindex: '0', role: 'button', 'aria-label': 'Flashcard: press to flip' });
      const inner = h('div', { class: 'flip-inner' });
      const fq = h('div', { class: 'face q' }), fa = h('div', { class: 'face a' });
      inner.append(fq, fa); card.append(inner);
      const meter = h('div', { class: 'deck-meter' }, h('i', { class: 'k' }), h('i', { class: 'l' }));
      const prev = h('button', { class: 'btn', type: 'button', 'aria-label': 'Previous card' }, '←');
      const again = h('button', { class: 'btn bad', type: 'button' }, 'Still learning');
      const know = h('button', { class: 'btn good', type: 'button' }, 'I know this');
      const next = h('button', { class: 'btn', type: 'button', 'aria-label': 'Next card' }, '→');
      const shuffle = h('button', { class: 'btn', type: 'button' }, 'Shuffle');
      const filter = h('button', { class: 'btn', type: 'button', 'aria-pressed': 'false' }, 'Only unknown');
      const reset = h('button', { class: 'btn', type: 'button' }, 'Reset');
      const render = () => {
        if (!order.length) { fq.innerHTML = 'All cards known 🎉<small>Reset or turn off “Only unknown”</small>'; fa.innerHTML = ''; count.textContent = ''; return; }
        pos = (pos + order.length) % order.length;
        const c = cards[order[pos]];
        card.classList.remove('flipped');
        fq.innerHTML = c.q + '<small>tap / space to flip</small>'; fa.innerHTML = c.a;
        joinText(inner);
        count.textContent = `${pos + 1} / ${order.length}` + (st.known.includes(order[pos]) ? ' · known ✓' : '');
        const k = st.known.length, n = cards.length;
        meter.children[0].style.width = (k / n) * 100 + '%'; meter.children[1].style.width = 0;
      };
      const flip = () => card.classList.toggle('flipped');
      card.onclick = flip;
      card.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } else if (e.key === 'ArrowRight') { pos++; render(); } else if (e.key === 'ArrowLeft') { pos--; render(); } };
      prev.onclick = () => { pos--; render(); };
      next.onclick = () => { pos++; render(); };
      know.onclick = () => { const i = order[pos]; if (!st.known.includes(i)) st.known.push(i); store.set(id, st); if (onlyUnknown) { order.splice(pos, 1); } else pos++; render(); };
      again.onclick = () => { const i = order[pos]; st.known = st.known.filter((x) => x !== i); store.set(id, st); pos++; render(); };
      shuffle.onclick = () => { for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } pos = 0; render(); };
      filter.onclick = () => { onlyUnknown = !onlyUnknown; filter.setAttribute('aria-pressed', String(onlyUnknown)); filter.classList.toggle('primary', onlyUnknown); order = cards.map((_, i) => i).filter((i) => !onlyUnknown || !st.known.includes(i)); pos = 0; render(); };
      reset.onclick = () => { st.known = []; store.set(id, st); order = cards.map((_, i) => i); onlyUnknown = false; filter.classList.remove('primary'); pos = 0; render(); };
      wrap.append(
        h('div', { class: 'deck-top' }, h('h3', {}, sc.dataset.title || 'Flashcards'), count),
        card,
        h('div', { class: 'deck-btns' }, prev, again, know, next),
        h('div', { class: 'deck-btns', style: 'margin-top:8px' }, shuffle, filter, reset),
        meter
      );
      sc.after(wrap);
      render();
    });
  }

  /* quiz */
  function buildQuizzes() {
    $$('script.quiz').forEach((sc, qi) => {
      let qs; try { qs = JSON.parse(sc.textContent); } catch (e) { console.error('Bad quiz JSON', e); return; }
      const id = 'quiz.' + fileName + '.' + qi;
      const st = store.get(id, { ans: {} });
      let cur = 0;
      const wrap = h('div', { class: 'quiz' });
      const score = h('span', { class: 'deck-count' });
      const stage = h('div');
      const dots = h('div', { class: 'quiz-dots', 'aria-hidden': 'true' });
      const paintDots = () => {
        dots.innerHTML = '';
        qs.forEach((q, i) => { const a = st.ans[i]; dots.append(h('i', { class: (a == null ? '' : a === q.answer ? 'ok' : 'no') + (i === cur ? ' cur' : '') })); });
        const answered = Object.keys(st.ans).length, right = qs.filter((q, i) => st.ans[i] === q.answer).length;
        score.textContent = `${right} correct · ${answered}/${qs.length} answered`;
      };
      const render = () => {
        cur = Math.max(0, Math.min(cur, qs.length));
        stage.innerHTML = '';
        if (cur >= qs.length) {
          const right = qs.filter((q, i) => st.ans[i] === q.answer).length;
          const again = h('button', { class: 'btn primary', type: 'button' }, 'Retake quiz');
          const wrong = h('button', { class: 'btn', type: 'button' }, 'Review missed');
          again.onclick = () => { st.ans = {}; store.set(id, st); cur = 0; render(); };
          wrong.onclick = () => { const m = qs.findIndex((q, i) => st.ans[i] !== q.answer); cur = m < 0 ? 0 : m; render(); };
          stage.append(h('div', { class: 'quiz-result' }, h('div', { class: 'big' }, `${right}/${qs.length}`), h('p', {}, right === qs.length ? 'Perfect score.' : 'Review the explanations for the ones you missed.'), h('div', { class: 'deck-btns' }, wrong, again)));
          paintDots(); return;
        }
        const q = qs[cur];
        const ex = h('div', { class: 'quiz-explain', hidden: true, html: q.explain || '' });
        const opts = h('ul', { class: 'quiz-opts' });
        const lock = (chosen) => {
          $$('button', opts).forEach((b, i) => { b.disabled = true; if (i === q.answer) b.classList.add('correct'); else if (i === chosen) b.classList.add('wrong'); });
          ex.hidden = false;
        };
        q.options.forEach((o, i) => {
          const b = h('button', { type: 'button', html: `<span class="letter">${'ABCDEFG'[i]}</span><span>${o}</span>` });
          b.onclick = () => { if (!b.isConnected || b.disabled) return; st.ans[cur] = i; store.set(id, st); lock(i); paintDots(); };
          opts.append(h('li', {}, b));
        });
        const prev = h('button', { class: 'btn', type: 'button', disabled: cur === 0 }, '← Back');
        const next = h('button', { class: 'btn primary', type: 'button' }, cur === qs.length - 1 ? 'Finish' : 'Next →');
        prev.onclick = () => { if (prev.isConnected && !prev.disabled) { cur--; render(); } };
        next.onclick = () => { if (next.isConnected) { cur++; render(); } };
        stage.append(h('p', { class: 'quiz-q', html: `<span style="color:var(--muted);font:600 13px var(--sans)">Q${cur + 1}.</span> ${q.q}` }), opts, ex, h('div', { class: 'quiz-nav' }, prev, h('span', { class: 'grow' }), next));
        if (st.ans[cur] != null) lock(st.ans[cur]);
        paintDots();
      };
      wrap.append(h('div', { class: 'quiz-top' }, h('h3', {}, sc.dataset.title || 'Self-test'), score), stage, dots);
      sc.after(wrap);
      render();
    });
  }

  /* notes */
  function buildNotes() {
    const key = 'notes.' + (chapter ? 'ch' + chapter.n : 'home');
    const fab = h('button', { class: 'notes-fab', type: 'button', 'aria-expanded': 'false', html: ICON.note + '<span class="lbl">My notes</span>', 'aria-label': 'My notes for this chapter' });
    const ta = h('textarea', { 'aria-label': 'Your notes', placeholder: 'Jot down questions, mnemonics, links to your cases… Saved on this device.' });
    const saved = h('span', { class: 'saved' });
    const close = h('button', { class: 'tb-btn', type: 'button', 'aria-label': 'Close notes', html: ICON.close });
    const panel = h('div', { class: 'notes-panel', hidden: true, role: 'dialog', 'aria-label': 'Notes' },
      h('header', {}, h('span', {}, chapter ? `Notes · Chapter ${chapter.n}` : 'Notes'), close), ta, saved);
    ta.value = store.get(key, '');
    let t;
    ta.oninput = () => { clearTimeout(t); saved.textContent = 'Saving…'; t = setTimeout(() => { store.set(key, ta.value); saved.textContent = 'Saved on this device · ' + new Date().toLocaleTimeString(); }, 400); };
    const toggle = (on) => { panel.hidden = !on; fab.setAttribute('aria-expanded', String(on)); if (on) ta.focus(); };
    fab.onclick = () => toggle(panel.hidden);
    close.onclick = () => toggle(false);
    body.append(panel, fab);
  }

  /* search */
  let sm;
  function buildSearch() {
    sm = h('div', { class: 'search-modal', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Search' });
    const input = h('input', { type: 'search', placeholder: 'Search this part — shock, ventilator, sepsis, arrest', 'aria-label': 'Search query', autocomplete: 'off' });
    const res = h('div', { class: 'search-results', role: 'listbox' });
    const close = h('button', { class: 'tb-btn', type: 'button', 'aria-label': 'Close search', html: ICON.close });
    const box = h('div', { class: 'search-box' }, h('div', { class: 's-in', html: ICON.search.replace('<svg', '<svg width="20" height="20"') }, input, close), res);
    sm.append(box); body.append(sm);
    close.onclick = closeSearch;
    sm.addEventListener('click', (e) => { if (e.target === sm) closeSearch(); });
    let sel = 0;
    const run = () => {
      const idx = window.SEARCH_INDEX || [];
      const q = input.value.trim().toLowerCase();
      res.innerHTML = ''; sel = 0;
      if (q.length < 2) { res.append(h('div', { class: 'search-empty' }, idx.length ? 'Type at least 2 characters.' : 'Search index not loaded.')); return; }
      const terms = q.split(/\s+/).filter(Boolean);
      const hits = [];
      for (const e of idx) {
        const t = e.t.toLowerCase(), x = e.x.toLowerCase();
        let s = 0, ok = true;
        for (const w of terms) {
          const inT = t.includes(w), inX = x.includes(w);
          if (!inT && !inX) { ok = false; break; }
          s += (inT ? 10 : 0) + (inX ? 1 : 0);
        }
        if (x.includes(q)) s += 5;
        if (ok) hits.push([s, e]);
      }
      hits.sort((a, b) => b[0] - a[0]);
      if (!hits.length) { res.append(h('div', { class: 'search-empty' }, 'No matches.')); return; }
      const re = new RegExp('(' + terms.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
      hits.slice(0, 40).forEach(([, e], i) => {
        const lx = e.x.toLowerCase(); const at = Math.max(0, lx.indexOf(terms[0]) - 70);
        const snip = (at ? '…' : '') + e.x.slice(at, at + 200) + '…';
        const href = (root === '.' ? 'chapters/' : '') + e.f + '#' + e.id;
        res.append(h('a', { href, class: i === 0 ? 'sel' : '', role: 'option', html:
          `<span class="s-ch">Ch ${e.c} · ${esc(e.ct)}</span><span class="s-t">${esc(e.t).replace(re, '<mark>$1</mark>')}</span><span class="s-x">${esc(snip).replace(re, '<mark>$1</mark>')}</span>` }));
      });
    };
    input.addEventListener('input', run);
    input.addEventListener('keydown', (e) => {
      const items = $$('a', res);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); if (!items.length) return;
        items[sel].classList.remove('sel'); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items[sel].classList.add('sel'); items[sel].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && items[sel]) { location.href = items[sel].href; closeSearch(); }
    });
    res.addEventListener('click', (e) => { if (e.target.closest('a')) closeSearch(); });
    document.addEventListener('keydown', (e) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
      if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); openSearch(); }
      else if (e.key === 'Escape') { closeSearch(); closeDrawer(); }
    });
    sm._input = input; sm._run = run;
  }
  function openSearch() { sm.hidden = false; sm._input.focus(); sm._input.select(); sm._run(); }
  function closeSearch() { if (sm) sm.hidden = true; }

  /* pager */
  function buildPager(main) {
    if (!chapter) return;
    const files = [];
    CHAPTERS.forEach((c) => (c.pages || [{ file: c.file, title: c.title }]).forEach((p) => files.push({ c, p })));
    const i = files.findIndex((x) => x.p.file === fileName);
    if (i < 0) return;
    const pg = h('nav', { class: 'pager', 'aria-label': 'Chapter navigation' });
    const lab = (x) => (x.c.pages && x.c.pages.length > 1 ? `Ch ${x.c.n} · ${x.p.title}` : `Ch ${x.c.n} · ${x.c.title}`);
    if (i > 0) pg.append(h('a', { href: files[i - 1].p.file, class: 'prev', html: `<small>← Previous</small><b>${esc(lab(files[i - 1]))}</b>` }));
    if (i < files.length - 1) pg.append(h('a', { href: files[i + 1].p.file, class: 'next', html: `<small>Next →</small><b>${esc(lab(files[i + 1]))}</b>` }));
    else pg.append(h('a', { href: homeHref, class: 'next', html: `<small>Done →</small><b>Back to Part ${PART.n} overview</b>` }));
    main.append(pg, h('footer', { class: 'site-foot', html: `Study companion built from <i>${PART.book}</i>, Part ${PART.n}: ${PART.title}. Progress, notes and quiz answers are saved only in this browser.` }));
  }

  /* home page */
  function buildHome() {
    const grid = $('#chapter-grid');
    if (!grid) return;
    CHAPTERS.forEach((c) => {
      const pr = chapterProgress(c);
      const C = 2 * Math.PI * 18;
      grid.append(h('a', { class: `ch-card ch${c.n}`, href: 'chapters/' + c.file, html:
        `<div class="ch-top"><span class="ch-n">${String(c.n).padStart(2, '0')}</span>
         <svg class="ring" viewBox="0 0 44 44" aria-label="${pr.pct}% understood"><circle class="bg" cx="22" cy="22" r="18"/><circle class="fg" cx="22" cy="22" r="18" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pr.pct / 100)}"/><text x="22" y="26" text-anchor="middle">${pr.pct}%</text></svg></div>
         <h3>${esc(c.title)}</h3><p>${esc(c.tag)}</p>
         <div class="ch-tags">${(c.topics || []).map((t) => `<span>${esc(t)}</span>`).join('')}${c.pages ? `<span>${c.pages.length} pages</span>` : ''}</div>` }));
    });
    const tot = CHAPTERS.map(chapterProgress);
    const done = tot.reduce((a, b) => a + b.done, 0), all = tot.reduce((a, b) => a + b.total, 0);
    const el = $('#overall-progress'); if (el) el.textContent = all ? Math.round((done / all) * 100) + '%' : '0%';
    const el2 = $('#sections-done'); if (el2) el2.textContent = `${done}/${all || '—'}`;
    const cont = $('#continue-btn');
    if (cont) {
      const last = store.get('last', null);
      if (last) { cont.href = 'chapters/' + last.f; cont.textContent = 'Continue: ' + last.t; }
    }
  }

  /* -------------------------------------------------------------------- init */
  /* tab icon, drawn from the part number and the theme's accent: no extra file, works on every page */
  function buildIcon() {
    if ($('link[rel~="icon"]')) return;
    const cs = getComputedStyle(document.documentElement);
    const bg = cs.getPropertyValue('--accent').trim() || '#333';
    const fg = document.documentElement.dataset.theme === 'dark' ? (cs.getPropertyValue('--brand-ink').trim() || '#111') : '#fff';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${esc(bg)}"/>`
      + `<text x="32" y="43" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="30" fill="${esc(fg)}">P${PART.n}</text></svg>`;
    document.head.append(h('link', { rel: 'icon', type: 'image/svg+xml', href: 'data:image/svg+xml,' + encodeURIComponent(svg) }));
  }

  /* A flex or grid box turns each loose piece of its text into an item of its own, so "PaCO<sub>2</sub> <32"
     or an italic name would break onto separate lines or columns. Keep each run of text in one span. */
  const RUN = /^(I|EM|B|STRONG|SUB|SUP|U|S|A|DFN|ABBR|CODE|SPAN|BR)$/, LINKED = /^(A|DFN|ABBR)$/;
  function joinText(root = document.body) {
    const inRun = (n) => n.nodeType === 3 || (n.nodeType === 1 && RUN.test(n.tagName)
      && (LINKED.test(n.tagName) || (!n.className && !n.getAttribute('style'))) && (n.tagName === 'BR' || n.textContent.trim()));
    const boxes = new Set($$('i, em, b, strong, sub, sup, u, s, a, dfn, abbr, code', root).filter(inRun).map((el) => el.parentElement));
    boxes.forEach((box) => {
      if (!/flex|grid/.test(getComputedStyle(box).display)) return;
      let run = [];
      const close = () => {
        if (run.some((n) => n.nodeType === 1) && run.some((n) => n.nodeType === 3 && n.data.trim())) {
          const span = document.createElement('span');
          run[0].before(span); span.append(...run);
        }
        run = [];
      };
      [...box.childNodes].forEach((n) => { if (inRun(n)) run.push(n); else close(); });
      close();
    });
  }

  function init() {
    buildTopbar(); buildIcon();
    const main = $('main');
    const sections = $$('main section.sec[id]');
    if (chapter && main) {
      const layout = main.closest('.layout');
      sections.forEach((s) => $$('h3', s).forEach((x) => { if (!x.id) x.id = s.id + '-' + slug(x.textContent); }));
      if (layout && sections.length) layout.prepend(buildToc(sections));
      else if (layout) layout.classList.add('no-toc');
      setupSections(sections);
      store.set('last', { f: fileName, t: `Ch ${chapter.n} · ${chapter.short}` });
    }
    buildDrawer(sections);
    enhanceTabs(); enhanceReveal(); enhanceFlips(); enhanceDfn(); enhanceFigures(); enhanceTables();
    buildDecks(); buildQuizzes();
    buildSearch(); buildNotes();
    if (main) buildPager(main);
    buildHome();
    if (sections.length) { paintProgress(sections); scrollSpy(sections); }
    if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(() => t.scrollIntoView(), 60); }
    joinText();
    addEventListener('load', () => joinText());   // and what the chapter's own script has drawn
    document.dispatchEvent(new CustomEvent('site:ready'));
  }

  window.Site = { h, $, $$, store, esc, CHAPTERS, ready: (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn()) };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
