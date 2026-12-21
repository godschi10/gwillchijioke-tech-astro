/**
 * TA-3 — /tools/ hub filter. Live filter over the 18 tool rows (name +
 * description). Groups with no visible rows hide; an empty state shows the
 * query; a polite status line reports the count. No dependencies.
 */
(function () {
  'use strict';
  var input = document.getElementById('tool-filter');
  if (!input) return;
  var rows = Array.prototype.slice.call(document.querySelectorAll('[data-tool-row]'));
  var groups = Array.prototype.slice.call(document.querySelectorAll('[data-tool-group]'));
  var status = document.getElementById('tool-filter-status');
  var empty = document.getElementById('tool-empty');
  var emptyQ = document.getElementById('tool-empty-q');
  var total = rows.length;

  function apply() {
    var q = String(input.value || '').trim().toLowerCase();
    var shown = 0;
    rows.forEach(function (row) {
      var hay = (row.getAttribute('data-search') || row.textContent || '').toLowerCase();
      var hit = !q || hay.indexOf(q) !== -1;
      if (hit) shown++;
      row.hidden = !hit;
    });
    groups.forEach(function (g) {
      var any = Array.prototype.some.call(g.querySelectorAll('[data-tool-row]'), function (r) { return !r.hidden; });
      g.hidden = !any;
    });
    if (status) status.textContent = q ? shown + ' of ' + total + ' tools match \u201c' + input.value.trim() + '\u201d' : '';
    if (empty) empty.hidden = !(q && shown === 0);
    if (emptyQ) emptyQ.textContent = input.value.trim();
  }

  input.addEventListener('input', apply);
  // Enter in the filter must not reload the page; Escape clears it.
  input.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') ev.preventDefault();
    if (ev.key === 'Escape' && input.value) { input.value = ''; apply(); }
  });
  if (input.value) apply();
})();
