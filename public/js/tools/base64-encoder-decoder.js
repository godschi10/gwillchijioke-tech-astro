/* ============================================================
   Base64 Encoder & Decoder — v1 client-side only, no network.
   UTF-8 safe on both legs: TextEncoder -> bytes -> btoa on a
   binary string, and atob -> bytes -> TextDecoder(fatal) -> text.
   The optional file -> data URI leg uses FileReader (local only).
   Scoped to #b64-app; classes prefixed b64-.
   ------------------------------------------------------------ */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var input = $('b64-in'), output = $('b64-out'), err = $('b64-err'),
      btnEnc = $('b64-encode'), btnDec = $('b64-decode'), btnCopy = $('b64-copy'),
      btnClear = $('b64-clear'), fileIn = $('b64-file');
  var MAX_FILE = 100 * 1024;
  var BAD_B64 = 'That is not valid Base64 — check for stray characters.';

  function showErr(msg) { err.textContent = msg; err.hidden = false; }
  function clearErr() { err.hidden = true; err.textContent = ''; }

  /* bytes -> Base64 (binary string in 32K chunks, then btoa) */
  function bytesToB64(bytes) {
    var bin = '', chunk = 0x8000, i;
    for (i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }
  /* Base64 -> bytes */
  function b64ToBytes(str) {
    var bin = atob(str), out = new Uint8Array(bin.length), i;
    for (i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function encode() {
    clearErr();
    var text = input.value;
    if (!text) { output.value = ''; showErr('Type or paste some text to encode.'); return; }
    try {
      output.value = bytesToB64(new TextEncoder().encode(text));
    } catch (e) {
      output.value = '';
      showErr('Could not encode that text.');
    }
  }

  function decode() {
    clearErr();
    var s = String(input.value || '').replace(/\s+/g, '');
    if (!s) { output.value = ''; showErr('Paste some Base64 to decode.'); return; }
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(s) || s.length % 4 === 1) {
      output.value = '';
      showErr(BAD_B64);
      return;
    }
    var pad = s.length % 4;
    if (pad) s += pad === 2 ? '==' : '=';
    var bytes;
    try {
      bytes = b64ToBytes(s);
    } catch (e) {
      output.value = '';
      showErr(BAD_B64);
      return;
    }
    try {
      output.value = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (e) {
      output.value = '';
      showErr('That Base64 decodes to raw bytes, not UTF-8 text.');
    }
  }

  function copyOut() {
    var t = output.value;
    if (!t) return;
    function done() {
      var old = btnCopy.textContent;
      btnCopy.textContent = 'Copied';
      setTimeout(function () { btnCopy.textContent = old; }, 1400);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(done, function () { fallbackCopy(t, done); });
    } else fallbackCopy(t, done);
  }
  function fallbackCopy(t, done) {
    output.focus();
    output.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* nothing to do */ }
  }

  function readFile(file) {
    clearErr();
    if (!file) return;
    if (file.size > MAX_FILE) {
      showErr('That file is over 100 KB — data URIs get unwieldy past that.');
      return;
    }
    var fr = new FileReader();
    fr.onload = function () {
      output.value = String(fr.result || '');
      input.value = file.name;
    };
    fr.onerror = function () { showErr('Could not read that file.'); };
    fr.readAsDataURL(file);
  }

  if (btnEnc) btnEnc.addEventListener('click', encode);
  if (btnDec) btnDec.addEventListener('click', decode);
  if (btnCopy) btnCopy.addEventListener('click', copyOut);
  if (btnClear) btnClear.addEventListener('click', function () {
    input.value = '';
    output.value = '';
    clearErr();
    input.focus();
  });
  if (fileIn) fileIn.addEventListener('change', function () {
    readFile(fileIn.files && fileIn.files[0]);
    fileIn.value = '';
  });
})();
