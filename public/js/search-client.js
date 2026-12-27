/**
 * Shared client helpers for the header dropdown and the search page.
 * Loaded as a classic script before both; no module graph required.
 */
(function () {
  'use strict';

  var memo = {};

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function dateLabel(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  // Short date in the article/card form ("10 Aug 2026"), built from a bare ISO
  // date string so the day never slips into the previous month in a local TZ.
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function shortDate(iso) {
    var s = String(iso || '').trim().slice(0, 10);
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    var mon = MONTHS[Number(m[2]) - 1];
    return mon ? Number(m[3]) + ' ' + mon + ' ' + m[1] : '';
  }

  function loadIndex(indexUrl) {
    if (!memo[indexUrl]) {
      memo[indexUrl] = fetch(indexUrl, { cache: 'default' }).then(function (r) {
        if (!r.ok) throw new Error('search index HTTP ' + r.status);
        return r.json();
      });
    }
    return memo[indexUrl];
  }

  // Category glyph paths — same 24x24 / 1.5-stroke / round-cap icon language as
  // src/data/cat-glyphs.ts (build-time); duplicated here because the row engine
  // renders in the browser from the static search index.
  var GLYPHS = {
    braces: '<path d="M9 4C7 4 7 6 7 8s-.5 3-2 4c1.5 1 2 2 2 4s0 4 2 4M15 4c2 0 2 2 2 4s.5 3 2 4c-1.5 1-2 2-2 4s0 4-2 4"/>',
    terminal: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9l2.5 2.5L7 14M12.5 14H17"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
    blocks: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    spark: '<path d="M12 3l1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7z"/>',
    code: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 10l-2 2 2 2M16 10l2 2-2 2M13 9l-2 6"/>'
  };
  var CAT_KEY = {
    'web-dev': 'braces',
    webdev: 'braces',
    software: 'terminal',
    android: 'phone',
    gutenberg: 'blocks',
    ai: 'spark'
  };

  function catGlyphSvg(cat, size) {
    var key = String(cat || '').trim().toLowerCase().replace(/\s+/g, '-');
    if (CAT_KEY[key]) key = CAT_KEY[key];
    else if (!GLYPHS[key]) {
      if (key.indexOf('android') !== -1) key = 'phone';
      else if (key.indexOf('web') !== -1) key = 'braces';
      else if (key.indexOf('software') !== -1) key = 'terminal';
      else key = 'code';
    }
    var n = size || 18;
    return '<svg viewBox="0 0 24 24" width="' + n + '" height="' + n + '" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + GLYPHS[key] + '</svg>';
  }

  // One result = one .post-row from the /all-posts/ archive engine: 56x56 lead
  // (category glyph for posts, >_ for tools, / for pages), 2-line title, mono
  // meta, chevron; the whole row is the link.
  function row(item, core, qtoks) {
    var type = String(item.type || 'post');
    var rawTitle = String(item.title || '');
    if (type !== 'post') rawTitle = rawTitle.replace(/\s*-\s*G-will Chijioke\s*$/, '');
    var title = core && core.highlight ? core.highlight(rawTitle, qtoks || []) : esc(rawTitle);
    var glyph;
    if (type === 'tool') {
      glyph = '<span class="post-row__glyph post-row__glyph--txt" aria-hidden="true">&gt;_</span>';
    } else if (type === 'page') {
      glyph = '<span class="post-row__glyph post-row__glyph--txt" aria-hidden="true">/</span>';
    } else {
      glyph = '<span class="post-row__glyph" aria-hidden="true">' + catGlyphSvg(item.cat_slug, 18) + '</span>';
    }
    var meta;
    if (type === 'tool') {
      meta = 'Tool';
    } else if (type === 'page') {
      meta = 'Page';
    } else {
      var date = shortDate(item.date);
      meta = esc(item.cat || 'Post') + (date ? ' \u00b7 ' + esc(date) : '');
    }
    return '<a class="post-row" href="' + esc(item.url) + '">' +
      '<span class="post-row__lead">' + glyph + '</span>' +
      '<span class="post-row__main">' +
        '<span class="post-row__title">' + title + '</span>' +
        '<span class="post-row__meta">' + meta + '</span>' +
      '</span>' +
      '<span class="post-row__chev" aria-hidden="true">\u203a</span>' +
    '</a>';
  }

  window.GwillSearchClient = {
    esc: esc,
    dateLabel: dateLabel,
    shortDate: shortDate,
    loadIndex: loadIndex,
    catGlyphSvg: catGlyphSvg,
    row: row
  };
})();
