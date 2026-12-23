/**
 * TOOLS leg A — /tools/ hub filter: live query AND category chip.
 * Chips set aria-pressed; the combined predicate hides non-matching cards
 * (`[hidden]`), hides empty bands, and a polite status line reports the
 * count (chip only / query only / combined). No dependencies.
 */
(function () {
  'use strict';
  var input = document.getElementById('tool-filter');
  if (!input) return;
  var rows = Array.prototype.slice.call(document.querySelectorAll('[data-tool-row]'));
  var groups = Array.prototype.slice.call(document.querySelectorAll('[data-tool-group]'));
  var chips = Array.prototype.slice.call(document.querySelectorAll('[data-tool-chip]'));
  var status = document.getElementById('tool-filter-status');
  var empty = document.getElementById('tool-empty');
  var emptyQ = document.getElementById('tool-empty-q');
  var emptyHint = document.getElementById('tool-empty-hint');
  var chipsRow = document.querySelector('.tool-chips');
  var total = rows.length;
  var cat = 'all';

  // Fade + swipe the chip row only when it actually overflows the band.
  function syncScroll() {
    if (!chipsRow) return;
    chipsRow.classList.toggle('tool-chips--scroll', chipsRow.scrollWidth > chipsRow.clientWidth + 1);
  }

  function chipLabel(key) {
    for (var i = 0; i < chips.length; i++) {
      if (chips[i].getAttribute('data-tool-chip') === key) {
        return chips[i].getAttribute('data-chip-label') || key;
      }
    }
    return key;
  }

  function syncChips() {
    chips.forEach(function (c) {
      c.setAttribute('aria-pressed', c.getAttribute('data-tool-chip') === cat ? 'true' : 'false');
    });
  }

  function apply() {
    var raw = String(input.value || '').trim();
    var q = raw.toLowerCase();
    var shown = 0;
    rows.forEach(function (row) {
      var hay = (row.getAttribute('data-search') || row.textContent || '').toLowerCase();
      var hitQ = !q || hay.indexOf(q) !== -1;
      var hitCat = cat === 'all' || (row.getAttribute('data-cat') || '') === cat;
      var hit = hitQ && hitCat;
      if (hit) shown++;
      row.hidden = !hit;
    });
    groups.forEach(function (g) {
      var any = Array.prototype.some.call(g.querySelectorAll('[data-tool-row]'), function (r) { return !r.hidden; });
      g.hidden = !any;
    });
    var label = cat === 'all' ? '' : chipLabel(cat);
    var msg = '';
    if (label && q) msg = shown + ' of ' + total + ' tools in ' + label + ' matching \u201c' + raw + '\u201d';
    else if (label) msg = shown + ' of ' + total + ' tools in ' + label;
    else if (q) msg = shown + ' of ' + total + ' tools match \u201c' + raw + '\u201d';
    if (status) status.textContent = msg;
    if (empty) empty.hidden = !(shown === 0 && (q || label));
    if (emptyQ) emptyQ.textContent = label && q ? 'No ' + label + ' tools match \u201c' + raw + '\u201d' : q ? 'No tools match \u201c' + raw + '\u201d' : 'No ' + label + ' tools';
    if (emptyHint) emptyHint.textContent = label ? 'Clear the ' + label + ' filter or try another word.' : 'Try a shorter word.';
  }

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      cat = chip.getAttribute('data-tool-chip') || 'all';
      syncChips();
      apply();
    });
  });

  input.addEventListener('input', apply);
  // Enter in the filter must not reload the page; Escape clears it.
  input.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') ev.preventDefault();
    if (ev.key === 'Escape' && input.value) { input.value = ''; apply(); }
  });
  syncChips();
  syncScroll();
  window.addEventListener('resize', syncScroll);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncScroll).catch(function () {});
  if (input.value) apply();
})();
