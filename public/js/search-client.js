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

  function loadIndex(indexUrl) {
    if (!memo[indexUrl]) {
      memo[indexUrl] = fetch(indexUrl, { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error('search index HTTP ' + r.status);
        return r.json();
      });
    }
    return memo[indexUrl];
  }

  function card(item, core, qtoks) {
    var title = core ? core.highlight(item.title, qtoks) : esc(item.title);
    var excerpt = core ? core.highlight(item.excerpt || '', qtoks) : esc(item.excerpt || '');
    var cat = esc(item.cat || 'Guide');
    var date = dateLabel(item.date);
    return '<article class="card reveal">' +
      '<div class="card-body">' +
        '<span class="badge badge-cat">' + cat + '</span>' +
        '<h3><a href="' + esc(item.url) + '">' + title + '</a></h3>' +
        (excerpt ? '<div class="card-excerpt">' + excerpt + '</div>' : '') +
        '<div class="card-meta">' +
          (item.type ? '<span>' + esc(item.type) + '</span><span>&middot;</span>' : '') +
          (date ? '<time datetime="' + esc(item.date) + '">' + date + '</time>' : '') +
        '</div>' +
        '<a href="' + esc(item.url) + '" class="card-cta-link">Read guide <span aria-hidden="true">&rarr;</span></a>' +
      '</div>' +
    '</article>';
  }

  window.GwillSearchClient = { esc: esc, dateLabel: dateLabel, loadIndex: loadIndex, card: card };
})();
