/* ============================================================
   OG Image Generator — client-side only, no network.
   Draws a 1200×630 social card on a canvas (title 64/800, 3-line
   clamp; description 28/1.4, 3-line dim; bottom row ">_ G-will
   Chijioke" + accent dot), previewed live and exported with
   canvas.toBlob('image/png') as og-card.png.
   The canvas and the DOM share ONE font stack (SANS below).
   Scoped to #og-app; classes prefixed og-.
   ------------------------------------------------------------ */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var canvas = $('og-canvas'), titleIn = $('og-title'), descIn = $('og-desc'),
      colorIn = $('og-color'), colorVal = $('og-colval'), titleN = $('og-titleN'), descN = $('og-descN'),
      dl = $('og-dl');
  var chips = document.querySelectorAll('.og-chip');
  var sws = document.querySelectorAll('.og-sw');

  var W = 1200, H = 630, PAD = 64;
  /* the SAME stack as --og-sans in og-image-generator.css */
  var SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  var MONO = "ui-monospace, 'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, monospace";
  var THEMES = {
    dark: { bg: '#0d0d0d', title: '#e2e8f0', desc: '#8896aa', foot: '#e2e8f0' },
    light: { bg: '#f6f7f9', title: '#0d0d0d', desc: '#4b5563', foot: '#0d0d0d' }
  };
  var state = { theme: 'dark', color: '#00ff91' };

  /* word wrap; hard-splits a token wider than the line; clamps to maxLines with an ellipsis */
  function toLines(ctx, text, maxW, maxLines) {
    var raw = String(text || '').replace(/\s+/g, ' ').trim();
    if (!raw) return [];
    var tokens = [];
    raw.split(' ').forEach(function (w) {
      if (ctx.measureText(w).width <= maxW) { tokens.push(w); return; }
      var cur = '', i;
      for (i = 0; i < w.length; i++) {
        if (cur && ctx.measureText(cur + w[i]).width > maxW) { tokens.push(cur); cur = w[i]; }
        else cur += w[i];
      }
      if (cur) tokens.push(cur);
    });
    var lines = [], line = '';
    tokens.forEach(function (t) {
      var next = line ? line + ' ' + t : t;
      if (!line || ctx.measureText(next).width <= maxW) line = next;
      else { lines.push(line); line = t; }
    });
    if (line) lines.push(line);
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines - 1];
      while (last.length > 1 && ctx.measureText(last + '…').width > maxW) last = last.slice(0, -1);
      lines[maxLines - 1] = last.replace(/[\s,.;:]+$/, '') + '…';
    }
    return lines;
  }

  function draw() {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var th = THEMES[state.theme] || THEMES.dark;
    var accent = state.color;
    var maxW = W - PAD * 2;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    var y = PAD;
    ctx.font = '800 64px ' + SANS;
    var tLines = toLines(ctx, titleIn.value, maxW, 3);
    if (tLines.length) {
      ctx.fillStyle = th.title;
      tLines.forEach(function (ln) { ctx.fillText(ln, PAD, y); y += 70; });
      y += 18;
    }

    ctx.font = '400 28px ' + SANS;
    var dLines = toLines(ctx, descIn.value, maxW, 3);
    if (dLines.length) {
      ctx.fillStyle = th.desc;
      dLines.forEach(function (ln) { ctx.fillText(ln, PAD, y); y += 39; });
    }

    /* bottom row: >_ G-will Chijioke (left) + accent dot (right) */
    var baseY = H - PAD;
    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 26px ' + MONO;
    var prompt = '>_ ';
    var pw = ctx.measureText(prompt).width;
    ctx.fillStyle = accent;
    ctx.fillText(prompt, PAD, baseY);
    ctx.fillStyle = th.foot;
    ctx.fillText('G-will Chijioke', PAD + pw, baseY);

    ctx.beginPath();
    ctx.arc(W - PAD - 14, baseY - 9, 14, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
  }

  function syncCounts() {
    if (titleN) titleN.textContent = String(titleIn.value.length);
    if (descN) descN.textContent = String(descIn.value.length);
  }
  function syncSwatches() {
    var i;
    for (i = 0; i < sws.length; i++) {
      var on = sws[i].getAttribute('data-color') === state.color;
      sws[i].classList.toggle('is-on', on);
      sws[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (colorVal) colorVal.textContent = state.color;
  }
  function syncChips() {
    var i;
    for (i = 0; i < chips.length; i++) {
      var on = chips[i].getAttribute('data-theme') === state.theme;
      chips[i].classList.toggle('is-on', on);
      chips[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  function saveBlob(blob, name) {
    var u = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = u;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }

  function download() {
    if (typeof canvas.toBlob !== 'function') return;
    draw();
    canvas.toBlob(function (blob) {
      if (blob) saveBlob(blob, 'og-card.png');
    }, 'image/png');
  }

  titleIn.addEventListener('input', function () { syncCounts(); draw(); });
  descIn.addEventListener('input', function () { syncCounts(); draw(); });
  if (colorIn) colorIn.addEventListener('input', function () {
    state.color = String(colorIn.value || '#00ff91').toLowerCase();
    syncSwatches();
    draw();
  });
  Array.prototype.forEach.call(sws, function (b) {
    b.addEventListener('click', function () {
      state.color = String(b.getAttribute('data-color') || '#00ff91').toLowerCase();
      if (colorIn) colorIn.value = state.color;
      syncSwatches();
      draw();
    });
  });
  Array.prototype.forEach.call(chips, function (b) {
    b.addEventListener('click', function () {
      state.theme = b.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      syncChips();
      draw();
    });
  });
  if (dl) dl.addEventListener('click', download);

  syncCounts();
  syncSwatches();
  syncChips();
  draw();
})();
