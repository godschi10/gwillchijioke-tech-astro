/**
 * GWill Tech — Article TOC strip (AR-3)
 *
 * Article pages only (markup rendered by [slug].astro when the post has h2[id]).
 *   - Fixed 44px "current section" bar under the header: shows only after the
 *     top <details> TOC scrolls out of view and before .author-box enters view.
 *   - Active H2 comes from an IntersectionObserver on `.prose h2[id]`
 *     (last heading above the bar's bottom edge; first heading as fallback).
 *   - The button opens the bottom TOC sheet; backdrop / Esc closes it and
 *     returns focus to the button.
 *   - Highlights the active row in every .toc-list (top TOC, sidebar, sheet).
 */
(function () {
  'use strict';

  var strip = document.getElementById('toc-strip');
  var btn = document.getElementById('toc-strip-btn');
  var label = document.getElementById('toc-strip-label');
  var sheet = document.getElementById('toc-sheet');
  if (!strip || !btn || !sheet) return;

  var header = document.querySelector('.site-header');
  var toc = document.querySelector('.toc-mobile');
  var author = document.querySelector('.ac-card, .author-box');
  var prose = document.querySelector('.prose');
  var h2s = Array.prototype.slice.call(document.querySelectorAll('.prose h2[id]'));
  if (!h2s.length) return;

  var BAR_H = 44;
  var headerH = 57;
  var line = 101;
  var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function measure() {
    headerH = header ? Math.round(header.getBoundingClientRect().height) : 57;
    strip.style.top = headerH + 'px';
    line = headerH + BAR_H;
  }

  // id -> heading text (for the bar label; no scraping — the h2s ARE the source)
  var titles = {};
  for (var i = 0; i < h2s.length; i++) {
    titles[h2s[i].id] = (h2s[i].textContent || '').replace(/\s+/g, ' ').trim();
  }

  var links = Array.prototype.slice.call(document.querySelectorAll('.toc-list a'));
  var activeId = '';

  function setActive(id, force) {
    if (!id || (id === activeId && !force)) return;
    activeId = id;
    label.textContent = titles[id] || '';
    for (var n = 0; n < links.length; n++) {
      var on = links[n].getAttribute('href') === '#' + id;
      links[n].classList.toggle('active', on);
      if (on) links[n].setAttribute('aria-current', 'true');
      else links[n].removeAttribute('aria-current');
    }
  }

  // Last H2 above the bar's bottom edge; first H2 as fallback.
  // hashLock: html has scroll-behavior:smooth and an anchor jump lands the
  // heading just under the header (below the bar line), so a hash target
  // stays active during the jump and while it sits in the top half of the
  // viewport; normal scrollspy resumes once it leaves that zone.
  var hashLock = '';
  var hashLockUntil = 0;
  function lockHash(id) {
    hashLock = id;
    hashLockUntil = Date.now() + 1600;
  }
  function resolve() {
    if (hashLock) {
      var locked = document.getElementById(hashLock);
      var lr = locked ? locked.getBoundingClientRect() : null;
      if (lr && (Date.now() < hashLockUntil || (lr.top > line - 2 && lr.top < window.innerHeight * 0.6))) {
        setActive(hashLock);
        return;
      }
      hashLock = '';
    }
    var best = null;
    for (var n = 0; n < h2s.length; n++) {
      if (h2s[n].getBoundingClientRect().top <= line) best = h2s[n];
      else break;
    }
    setActive(best ? best.id : h2s[0].id);
  }

  // Hash jumps update immediately. An h3 hash maps to its preceding H2.
  function fromHash() {
    var id = decodeURIComponent((window.location.hash || '').slice(1));
    if (!id) return;
    if (titles[id]) {
      lockHash(id);
      return setActive(id, true);
    }
    var el = document.getElementById(id);
    if (!el) return;
    var prev = null;
    var hs = document.querySelectorAll('.prose h2[id], .prose h3[id]');
    for (var n = 0; n < hs.length; n++) {
      if (hs[n] === el) break;
      if (hs[n].tagName === 'H2') prev = hs[n];
    }
    if (prev) {
      lockHash(prev.id);
      setActive(prev.id, true);
    }
  }

  // IntersectionObserver drives updates as headings cross the bar line; a
  // rAF-throttled scroll pass keeps the "last above the line" exactness.
  var io = null;
  function observe() {
    if (!('IntersectionObserver' in window)) return;
    if (io) io.disconnect();
    var top = -Math.round(line);
    var bottom = -Math.max(0, Math.round(window.innerHeight - line - 1));
    io = new IntersectionObserver(resolve, {
      rootMargin: top + 'px 0px ' + bottom + 'px 0px',
      threshold: 0,
    });
    for (var n = 0; n < h2s.length; n++) io.observe(h2s[n]);
  }

  var shown = false;
  function shouldShow() {
    if (author && author.getBoundingClientRect().top < window.innerHeight) return false;
    if (prose && prose.getBoundingClientRect().bottom <= line) return false;
    if (toc && toc.getClientRects().length) {
      return toc.getBoundingClientRect().bottom <= headerH;
    }
    // Wide layouts hide the top <details> TOC; use the prose top instead and
    // keep the bar up while a hash-jump target sits at the top.
    if (hashLock) return true;
    if (prose) return prose.getBoundingClientRect().top <= headerH;
    return h2s[0].getBoundingClientRect().top <= line;
  }
  function update() {
    ticking = false;
    resolve();
    var want = shouldShow();
    if (want === shown) return;
    shown = want;
    strip.classList.toggle('is-visible', want);
  }
  var ticking = false;
  function schedule() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  }

  // ── Sheet ────────────────────────────────────────────────────────────────
  var panel = sheet.querySelector('.toc-sheet__panel');
  var open = false;
  var hideTimer = 0;

  function openSheet() {
    if (open) return;
    open = true;
    window.clearTimeout(hideTimer);
    sheet.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    void sheet.offsetWidth;
    sheet.classList.add('is-open');
    if (panel) panel.focus({ preventScroll: true });
  }

  function closeSheet(returnFocus) {
    if (!open) return;
    open = false;
    btn.setAttribute('aria-expanded', 'false');
    sheet.classList.remove('is-open');
    if (returnFocus) btn.focus({ preventScroll: true });
    var done = function () {
      if (!open) sheet.hidden = true;
    };
    window.clearTimeout(hideTimer);
    if (reduce && reduce.matches) done();
    else hideTimer = window.setTimeout(done, 260);
  }

  btn.addEventListener('click', function () {
    if (open) closeSheet(true);
    else openSheet();
  });

  sheet.addEventListener('click', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('[data-toc-sheet-close]')) {
      closeSheet(true);
      return;
    }
    var a = t && t.closest ? t.closest('a[href^="#"]') : null;
    if (a) {
      var id = decodeURIComponent(a.getAttribute('href').slice(1));
      if (titles[id]) {
        lockHash(id);
        setActive(id, true);
      }
      closeSheet(false);
      // Fragment navigation moves focus to the target/body; put it back on
      // the bar button once the default action has run.
      window.setTimeout(function () { btn.focus({ preventScroll: true }); }, 0);
    }
  });

  document.addEventListener('keydown', function (e) {
    if (open && (e.key === 'Escape' || e.keyCode === 27)) {
      e.preventDefault();
      closeSheet(true);
    }
  });

  window.addEventListener('hashchange', fromHash);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', function () {
    measure();
    observe();
    schedule();
  }, { passive: true });

  measure();
  observe();
  fromHash();
  update();
  window.addEventListener('load', schedule);
})();
