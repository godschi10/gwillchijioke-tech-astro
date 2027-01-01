/* ============================================================
   Contrast Checker — client-side only, no network.
   WCAG 2.2 contrast ratio from relative luminance:
     c/12.92 below 0.03928, else ((c+0.055)/1.055)^2.4
     ratio = (L1 + 0.05) / (L2 + 0.05)
   AA: 4.5:1 normal, 3:1 large. AAA: 7:1 normal, 4.5:1 large.
   "Nearest AA-safe / AAA" searches the grey ramp for the colour
   closest in luminance to the current text colour that passes.
   Scoped to #cc-app; classes prefixed cc-.
   ------------------------------------------------------------ */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var fgIn = $('cc-fg'), bgIn = $('cc-bg'), fgPick = $('cc-fg-pick'), bgPick = $('cc-bg-pick'),
      swap = $('cc-swap'), err = $('cc-err'), ratioEl = $('cc-ratio'), preview = $('cc-preview'),
      fixAA = $('cc-fix-aa'), fixAAA = $('cc-fix-aaa'),
      fixAAv = $('cc-fix-aa-v'), fixAAAv = $('cc-fix-aaa-v'),
      chipN = $('cc-aa-normal'), chipL = $('cc-aa-large'), chipA = $('cc-aaa');
  var cur = { fg: '#777777', bg: '#ffffff' };

  function norm(h) {
    h = String(h == null ? '' : h).trim().toLowerCase();
    if (h.charAt(0) === '#') h = h.slice(1);
    if (/^[0-9a-f]{3}$/.test(h)) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-f]{6}$/.test(h)) return '';
    return '#' + h;
  }
  function lin(c) {
    c = c / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  function lum(hex) {
    var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }
  function contra(a, b) {
    var la = lum(a), lb = lum(b), hi = Math.max(la, lb), lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  }
  function grey(v) {
    var h = (v < 16 ? '0' : '') + v.toString(16);
    return '#' + h + h + h;
  }
  /* nearest grey (by luminance) to `target` that reaches minRatio on the current background */
  function nearestGrey(target, minRatio) {
    var lt = lum(target), best = '', bestD = Infinity, v;
    for (v = 0; v < 256; v++) {
      var g = grey(v);
      if (contra(g, cur.bg) >= minRatio) {
        var d = Math.abs(lum(g) - lt);
        if (d < bestD - 1e-12) { bestD = d; best = g; }
      }
    }
    return best;
  }

  function setChip(el, pass) {
    if (!el) return;
    el.classList.toggle('is-pass', pass);
    el.classList.toggle('is-fail', !pass);
    var v = el.querySelector('.cc-chip-v');
    if (v) v.textContent = pass ? 'PASS' : 'FAIL';
  }
  function showErr(msg) { err.textContent = msg; err.hidden = false; }
  function clearErr() { err.hidden = true; err.textContent = ''; }

  function render() {
    var r = contra(cur.fg, cur.bg);
    ratioEl.textContent = r.toFixed(2) + ':1';
    setChip(chipN, r >= 4.5);
    setChip(chipL, r >= 3);
    setChip(chipA, r >= 7);

    var aa = r < 4.5 ? nearestGrey(cur.fg, 4.5) : '';
    var aaa = r < 7 ? nearestGrey(cur.fg, 7) : '';
    if (fixAA) { fixAA.hidden = !aa; if (aa) fixAAv.textContent = aa; }
    if (fixAAA) { fixAAA.hidden = !aaa; if (aaa) fixAAAv.textContent = aaa; }

    if (preview) {
      preview.style.color = cur.fg;
      preview.style.background = cur.bg;
    }
  }

  function syncFields() {
    fgIn.value = cur.fg;
    bgIn.value = cur.bg;
    fgPick.value = cur.fg;
    bgPick.value = cur.bg;
  }

  function onHex(which) {
    var input = which === 'fg' ? fgIn : bgIn;
    var pick = which === 'fg' ? fgPick : bgPick;
    var v = norm(input.value);
    if (!v) {
      input.classList.add('is-bad');
      if (String(input.value).replace(/^#/, '').length >= 4) showErr('Enter a hex colour like #777777.');
      return;
    }
    input.classList.remove('is-bad');
    clearErr();
    cur[which] = v;
    pick.value = v;
    render();
  }
  function onPick(which) {
    var pick = which === 'fg' ? fgPick : bgPick;
    var input = which === 'fg' ? fgIn : bgIn;
    var v = norm(pick.value);
    if (!v) return;
    cur[which] = v;
    input.value = v;
    input.classList.remove('is-bad');
    clearErr();
    render();
  }
  function applyFg(v) {
    if (!v) return;
    cur.fg = v;
    syncFields();
    clearErr();
    render();
  }

  fgIn.addEventListener('input', function () { onHex('fg'); });
  bgIn.addEventListener('input', function () { onHex('bg'); });
  fgIn.addEventListener('blur', function () { fgIn.classList.remove('is-bad'); fgIn.value = cur.fg; clearErr(); });
  bgIn.addEventListener('blur', function () { bgIn.classList.remove('is-bad'); bgIn.value = cur.bg; clearErr(); });
  fgPick.addEventListener('input', function () { onPick('fg'); });
  bgPick.addEventListener('input', function () { onPick('bg'); });
  swap.addEventListener('click', function () {
    var t = cur.fg;
    cur.fg = cur.bg;
    cur.bg = t;
    syncFields();
    clearErr();
    render();
  });
  fixAA.addEventListener('click', function () { applyFg(norm(fixAAv.textContent)); });
  fixAAA.addEventListener('click', function () { applyFg(norm(fixAAAv.textContent)); });

  syncFields();
  render();
})();
