/**
 * Static search results page — dynamic in the browser, no server needed.
 *
 * The index is a build-time JSON file; typing queries it entirely client-side
 * and renders the /all-posts/ row engine (.post-row) without a page reload.
 * The URL is kept shareable through history.replaceState, and the form still
 * works if JS fails.
 *
 * One fetch of the index per page load: the type chips (All / Posts / Tools /
 * Pages) filter the matches already in memory.
 */
(function () {
  'use strict';

  var dataset = document.body ? document.body.dataset : {};
  var cfg = window.__SEARCH_PAGE__ || {};
  var indexUrl = cfg.indexUrl || dataset.gwillSearchIndex || '/search-index.json';
  // Site base (e.g. "/gwillchijioke-tech-astro/") derived from the index URL so
  // the empty-state links stay base-aware without an inline config script.
  var root = cfg.root || indexUrl.replace(/[^/]*$/, '') || '/';
  var form = document.querySelector('.search-page-form');
  var input = document.getElementById('search-page-input');
  var grid = document.getElementById('search-page-results');
  var heading = document.getElementById('search-page-heading');
  var strip = document.getElementById('search-page-strip');
  var stripText = document.getElementById('search-page-strip-text');
  var sub = document.getElementById('search-page-sub');
  var chipsEl = document.getElementById('search-type-chips');
  var status = document.getElementById('search-page-status');
  var debounceTimer = null;
  var renderSeq = 0;
  var currentQuery = '';
  var currentMatches = [];
  var currentToks = [];
  var activeType = 'all';

  var TYPES = [
    { key: 'all', label: 'All' },
    { key: 'post', label: 'Posts' },
    { key: 'tool', label: 'Tools' },
    { key: 'page', label: 'Pages' }
  ];

  function getQuery() {
    var params = new URLSearchParams(window.location.search);
    return (params.get('s') || params.get('q') || '').trim();
  }

  function syncUrl(q) {
    try {
      var url = q
        ? window.location.pathname + '?s=' + encodeURIComponent(q)
        : window.location.pathname;
      window.history.replaceState(null, '', url);
    } catch (e) { /* file:// or old browser — search still works */ }
  }

  function client() { return window.GwillSearchClient || {}; }
  function loadIndex() {
    var c = client();
    if (c.loadIndex) return c.loadIndex(indexUrl);
    return fetch(indexUrl, { cache: 'default' }).then(function (r) {
      if (!r.ok) throw new Error('search index HTTP ' + r.status);
      return r.json();
    });
  }
  function esc(value) {
    var c = client();
    return c.esc ? c.esc(value) : String(value == null ? '' : value);
  }
  function row(item, core, qtoks) {
    var c = client();
    return c.row ? c.row(item, core, qtoks) : '';
  }

  function typeOf(item) {
    var t = String(item && item.type || 'post');
    return t === 'tool' || t === 'page' ? t : 'post';
  }

  function showStrip(text) {
    if (!strip) return;
    if (stripText) stripText.textContent = text;
    strip.hidden = false;
  }
  function hideStrip() {
    if (strip) strip.hidden = true;
  }
  function countLine(n, q) {
    return n + ' ' + (n === 1 ? 'result' : 'results') + ' for \u201c' + q + '\u201d';
  }

  function emptyHtml(q) {
    return '<div class="search-page-empty">No matches for \u201c' + esc(q) +
      '\u201d. Try a shorter word, or browse the archive.' +
      '<div class="search-page-empty__chips">' +
        '<a class="arch-chip" href="' + esc(root + 'all-posts/') + '">All posts <span aria-hidden="true">\u203a</span></a>' +
        '<a class="arch-chip" href="' + esc(root + 'tools/') + '">Tools <span aria-hidden="true">\u203a</span></a>' +
      '</div>' +
    '</div>';
  }

  function renderChips(matches) {
    if (!chipsEl) return;
    if (!currentQuery || !matches.length) {
      chipsEl.hidden = true;
      chipsEl.innerHTML = '';
      return;
    }
    var counts = { all: matches.length, post: 0, tool: 0, page: 0 };
    for (var i = 0; i < matches.length; i += 1) counts[typeOf(matches[i])] += 1;
    var html = '';
    for (var t = 0; t < TYPES.length; t += 1) {
      var key = TYPES[t].key;
      var active = activeType === key;
      html += '<button type="button" class="arch-chip' + (active ? ' is-active' : '') +
        '" data-type="' + key + '" aria-pressed="' + (active ? 'true' : 'false') + '"' +
        (!active && !counts[key] ? ' disabled' : '') + '>' +
        TYPES[t].label + ' <span class="arch-chip__n">' + counts[key] + '</span></button>';
    }
    chipsEl.innerHTML = html;
    chipsEl.hidden = false;
  }

  function paint() {
    var core = window.GwillSearchCore;
    var q = currentQuery;
    var matches = currentMatches;
    var visible = activeType === 'all'
      ? matches
      : matches.filter(function (item) { return typeOf(item) === activeType; });

    if (q) showStrip(countLine(visible.length, q));
    else hideStrip();
    if (status) {
      status.textContent = q
        ? visible.length + ' ' + (visible.length === 1 ? 'result' : 'results') + ' found.'
        : 'Search ready.';
    }
    renderChips(matches);

    if (!grid) return;
    if (q && (!matches.length || !visible.length)) {
      grid.innerHTML = emptyHtml(q);
      return;
    }
    grid.innerHTML = visible.map(function (item) {
      return row(item, core, currentToks);
    }).join('');
  }

  function render(q) {
    var token = ++renderSeq;
    currentQuery = q;
    activeType = 'all';
    if (heading) heading.textContent = q ? 'Results for \u201c' + q + '\u201d' : 'Search';
    if (sub) sub.hidden = !!q;
    if (q) showStrip('searching\u2026');
    else hideStrip();
    if (chipsEl) { chipsEl.hidden = true; chipsEl.innerHTML = ''; }

    loadIndex().then(function (all) {
      if (token !== renderSeq) return; // a newer keystroke already rendered
      var core = window.GwillSearchCore;
      currentToks = q && core ? core.toks(q) : [];
      currentMatches = q
        ? (core ? core.smartMatch(q, all, 60).map(function (m) { return m.p; }) : [])
        : all.filter(function (i) { return i.type === 'post'; }).slice(0, 6);
      paint();
    }).catch(function (err) {
      if (token !== renderSeq) return;
      if (status) status.textContent = 'Search unavailable.';
      if (q) showStrip('search unavailable');
      if (grid) grid.innerHTML = '<div class="search-page-empty">Search is temporarily unavailable. Browse <a href="' +
        root + 'all-posts/">all posts</a> instead.</div>';
      console.error('search page:', err);
    });
  }

  function renderFromInput(sync) {
    var q = input ? input.value.trim() : getQuery();
    if (sync) syncUrl(q);
    render(q);
  }

  function bind() {
    if (input) {
      input.addEventListener('input', function () {
        clearTimeout(debounceTimer);
        var q = this.value.trim();
        if (!q) {
          syncUrl('');
          render('');
          return;
        }
        debounceTimer = setTimeout(function () { renderFromInput(true); }, 130);
      });
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        clearTimeout(debounceTimer);
        renderFromInput(true);
      });
    }

    if (chipsEl) {
      chipsEl.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.arch-chip') : null;
        if (!btn || btn.disabled) return;
        var type = btn.getAttribute('data-type') || 'all';
        if (type === activeType) return;
        activeType = type;
        paint();
      });
    }

    window.addEventListener('popstate', function () {
      var q = getQuery();
      if (input) input.value = q;
      render(q);
    });
  }

  var started = false;
  function start() {
    if (!window.GwillSearchCore) {
      setTimeout(start, 50);
      return;
    }
    if (started) return;
    started = true;
    var initial = getQuery();
    if (input) input.value = initial;
    bind();
    render(initial);
    if (!initial && input) {
      try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
    }
  }

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();
