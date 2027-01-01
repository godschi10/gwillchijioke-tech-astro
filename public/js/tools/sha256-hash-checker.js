/* ============================================================
   SHA-256 Hash Checker — client-side only, no network.
   Drop or pick a file, read it with file.arrayBuffer() and hash
   it locally with the Web Crypto API (crypto.subtle.digest):
   SHA-256, SHA-1 and SHA-512. No MD5 (broken for integrity).
   Scoped to #sha-app; classes prefixed sha-.
   ------------------------------------------------------------ */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var zone = $('sha-zone'), fileIn = $('sha-file'), info = $('sha-fileinfo'), err = $('sha-err'),
      cmp = $('sha-cmp'), verdict = $('sha-verdict');
  var ALGOS = ['SHA-256', 'SHA-1', 'SHA-512'];
  var OUT = { 'SHA-256': $('sha-h256'), 'SHA-1': $('sha-h1'), 'SHA-512': $('sha-h512') };
  var LEN = { 'SHA-256': 64, 'SHA-1': 40, 'SHA-512': 128 };
  var MAX_BYTES = 512 * 1024 * 1024;
  var current = { 'SHA-256': '', 'SHA-1': '', 'SHA-512': '' };
  var IDLE = 'Paste a hash to check it against the digests above.';

  function showErr(msg) { err.textContent = msg; err.hidden = false; }
  function clearErr() { err.hidden = true; err.textContent = ''; }

  function hex(buf) {
    var b = new Uint8Array(buf), s = '', i;
    for (i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16);
    return s;
  }
  function fmtSize(n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }

  function setVerdict(text, kind) {
    verdict.textContent = text;
    verdict.className = 'sha-verdict' + (kind ? ' ' + kind : '');
  }

  function checkCompare() {
    var v = String(cmp.value || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!v) { setVerdict(IDLE, ''); return; }
    if (!/^[0-9a-f]+$/.test(v)) { setVerdict('That does not look like a hex digest — use 0-9 and a-f only.', 'sha-bad'); return; }
    var algo = '';
    if (v.length === LEN['SHA-256']) algo = 'SHA-256';
    else if (v.length === LEN['SHA-1']) algo = 'SHA-1';
    else if (v.length === LEN['SHA-512']) algo = 'SHA-512';
    if (!algo) {
      setVerdict('A hex digest is 64 (SHA-256), 40 (SHA-1) or 128 (SHA-512) characters — this is ' + v.length + '.', 'sha-bad');
      return;
    }
    if (!current[algo]) { setVerdict('Pick a file first, then compare its ' + algo + ' digest.', ''); return; }
    if (current[algo] === v) setVerdict('Match — this is the ' + algo + ' digest of the file.', 'sha-ok');
    else setVerdict('Mismatch — this hash does not match the ' + algo + ' digest of the file.', 'sha-bad');
  }

  function hashFile(file) {
    if (!file) return;
    clearErr();
    if (file.size > MAX_BYTES) { showErr('That file is over 512 MB — too large to hash in the tab.'); return; }
    if (!(window.crypto && window.crypto.subtle && typeof window.crypto.subtle.digest === 'function')) {
      showErr('This browser does not expose the Web Crypto API (crypto.subtle) — use a current browser over HTTPS.');
      return;
    }
    info.hidden = false;
    info.textContent = file.name + ' · ' + fmtSize(file.size) + ' · hashing…';
    file.arrayBuffer().then(function (buf) {
      return Promise.all(ALGOS.map(function (a) { return window.crypto.subtle.digest(a, buf); }));
    }).then(function (list) {
      ALGOS.forEach(function (a, i) {
        var h = hex(list[i]);
        current[a] = h;
        if (OUT[a]) OUT[a].textContent = h;
      });
      info.textContent = file.name + ' · ' + fmtSize(file.size) + ' · hashed locally';
      checkCompare();
    }).catch(function (e) {
      info.hidden = true;
      showErr('Could not read that file: ' + (e && e.message ? e.message : 'unknown error') + '.');
    });
  }

  ['dragenter', 'dragover'].forEach(function (ev) {
    zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('sha-over'); });
  });
  ['dragleave', 'dragend'].forEach(function (ev) {
    zone.addEventListener(ev, function () { zone.classList.remove('sha-over'); });
  });
  zone.addEventListener('drop', function (e) {
    e.preventDefault();
    zone.classList.remove('sha-over');
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) hashFile(f);
  });
  fileIn.addEventListener('change', function () {
    var f = fileIn.files && fileIn.files[0];
    fileIn.value = '';
    if (f) hashFile(f);
  });
  cmp.addEventListener('input', checkCompare);
})();
