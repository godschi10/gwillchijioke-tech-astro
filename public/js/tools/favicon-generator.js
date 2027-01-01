/* ============================================================
   Favicon & App Icon Generator — client-side only, no network.
   One image (<= 2 MB) is centre-cropped to a square and drawn
   with the Canvas API into 16 / 32 / 48 / 180 / 192 / 512 PNGs.
   favicon.ico packs the 16/32/48 PNGs into an ICONDIR container
   (6-byte header + 16-byte entries + embedded PNG payloads).
   The pack is a STORE-only ZIP (method 0) written by hand —
   no libraries, no upload. Scoped to #fav-app; classes fav-.
   ------------------------------------------------------------ */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var zone = $('fav-zone'), fileIn = $('fav-file'), err = $('fav-err'), info = $('fav-info'),
      grid = $('fav-grid'), dlBtn = $('fav-dl'), manifestPre = $('fav-manifest');
  var SIZES = [16, 32, 48, 180, 192, 512];
  var MAX = 2 * 1024 * 1024;
  var blobs = {};          // size -> PNG Blob
  var img = null;
  var url = '';

  function showErr(msg) { err.textContent = msg; err.hidden = false; }
  function clearErr() { err.hidden = true; err.textContent = ''; }

  function manifestText() {
    return JSON.stringify({
      name: 'My site',
      short_name: 'My site',
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }
      ],
      theme_color: '#0d0d0d',
      background_color: '#0d0d0d',
      display: 'standalone'
    }, null, 2) + '\n';
  }

  function tile(size) { return grid.querySelector('canvas[data-size="' + size + '"]'); }

  /* draw the centre square of the image into each tile canvas, export a PNG */
  function drawAll() {
    return Promise.all(SIZES.map(function (size) {
      var cv = tile(size);
      var ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, size, size);
      var side = Math.min(img.naturalWidth, img.naturalHeight);
      var sx = Math.floor((img.naturalWidth - side) / 2);
      var sy = Math.floor((img.naturalHeight - side) / 2);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
      return new Promise(function (resolve) {
        cv.toBlob(function (blob) { blobs[size] = blob; resolve(); }, 'image/png');
      });
    }));
  }

  function loadFile(file) {
    if (!file) return;
    clearErr();
    if (!/^image\//i.test(file.type || '')) {
      showErr('That is not an image — pick a PNG, JPG or WebP file.');
      return;
    }
    if (file.size > MAX) {
      showErr('That image is over 2 MB — pick a smaller one.');
      return;
    }
    if (url) { URL.revokeObjectURL(url); url = ''; }
    url = URL.createObjectURL(file);
    var im = new Image();
    im.onload = function () {
      if (!im.naturalWidth || !im.naturalHeight) {
        showErr('That image could not be decoded — try a PNG, JPG or WebP.');
        return;
      }
      img = im;
      drawAll().then(function () {
        var ok = SIZES.every(function (s) { return blobs[s]; });
        if (!ok) { showErr('The browser could not export the PNGs for this image.'); return; }
        dlBtn.disabled = false;
        info.hidden = false;
        info.textContent = file.name + ' · ' + im.naturalWidth + '×' + im.naturalHeight + ' → centre-cropped to a square';
      });
    };
    im.onerror = function () {
      showErr('That image could not be decoded — try a PNG, JPG or WebP.');
    };
    im.src = url;
  }

  /* ---------- ICONDIR + entries + embedded PNG payloads ---------- */
  function buildIco(list) {
    var head = 6 + 16 * list.length;
    var total = head, i;
    for (i = 0; i < list.length; i++) total += list[i].bytes.length;
    var buf = new Uint8Array(total);
    var dv = new DataView(buf.buffer);
    dv.setUint16(0, 0, true);              // reserved
    dv.setUint16(2, 1, true);              // type 1 = icon
    dv.setUint16(4, list.length, true);    // image count
    var entry = 6, offset = head;
    for (i = 0; i < list.length; i++) {
      var it = list[i];
      buf[entry] = it.size >= 256 ? 0 : it.size;      // width
      buf[entry + 1] = it.size >= 256 ? 0 : it.size;  // height
      buf[entry + 2] = 0;                             // colour count
      buf[entry + 3] = 0;                             // reserved
      dv.setUint16(entry + 4, 1, true);               // planes
      dv.setUint16(entry + 6, 32, true);              // bits per pixel
      dv.setUint32(entry + 8, it.bytes.length, true); // bytes in resource
      dv.setUint32(entry + 12, offset, true);         // image offset
      buf.set(it.bytes, offset);
      offset += it.bytes.length;
      entry += 16;
    }
    return buf;
  }

  /* ---------- STORE-only ZIP writer (method 0, no dependency) ---------- */
  var CRC_TABLE = null;
  function crcTable() {
    if (CRC_TABLE) return CRC_TABLE;
    var t = new Uint32Array(256), c, n, k;
    for (n = 0; n < 256; n++) {
      c = n;
      for (k = 0; k < 8; k++) { c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); }
      t[n] = c >>> 0;
    }
    CRC_TABLE = t;
    return t;
  }
  function crc32(bytes) {
    var t = crcTable(), c = 0xFFFFFFFF, i;
    for (i = 0; i < bytes.length; i++) { c = t[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function dosDateTime() {
    var d = new Date();
    var time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var date = (((d.getFullYear() - 1980) & 0x7F) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    return { time: time, date: date };
  }
  function buildZip(entries) {
    var dt = dosDateTime();
    var encoder = new TextEncoder();
    var chunks = [], central = [], localOffset = 0;
    entries.forEach(function (e) {
      var nameBytes = encoder.encode(e.name);
      var data = e.data;
      var crc = crc32(data);
      var local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x0800, true);           // UTF-8 names
      local.setUint16(8, 0, true);                // stored
      local.setUint16(10, dt.time, true);
      local.setUint16(12, dt.date, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true);
      local.setUint32(22, data.length, true);
      local.setUint16(26, nameBytes.length, true);
      local.setUint16(28, 0, true);
      chunks.push(new Uint8Array(local.buffer), nameBytes, data);

      var cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true);
      cd.setUint16(4, 20, true);
      cd.setUint16(6, 20, true);
      cd.setUint16(8, 0x0800, true);
      cd.setUint16(10, 0, true);
      cd.setUint16(12, dt.time, true);
      cd.setUint16(14, dt.date, true);
      cd.setUint32(16, crc, true);
      cd.setUint32(20, data.length, true);
      cd.setUint32(24, data.length, true);
      cd.setUint16(28, nameBytes.length, true);
      cd.setUint16(30, 0, true);
      cd.setUint16(32, 0, true);
      cd.setUint16(34, 0, true);
      cd.setUint16(36, 0, true);
      cd.setUint32(38, 0, true);
      cd.setUint32(42, localOffset, true);
      central.push(new Uint8Array(cd.buffer), nameBytes);
      localOffset += 30 + nameBytes.length + data.length;
    });
    var cdSize = 0;
    central.forEach(function (c) { cdSize += c.length; });
    var eocd = new DataView(new ArrayBuffer(22));
    eocd.setUint32(0, 0x06054b50, true);
    eocd.setUint16(4, 0, true);
    eocd.setUint16(6, 0, true);
    eocd.setUint16(8, entries.length, true);
    eocd.setUint16(10, entries.length, true);
    eocd.setUint32(12, cdSize, true);
    eocd.setUint32(16, localOffset, true);
    eocd.setUint16(20, 0, true);
    var total = localOffset + cdSize + 22;
    var out = new Uint8Array(total), pos = 0;
    chunks.concat(central).concat([new Uint8Array(eocd.buffer)]).forEach(function (c) { out.set(c, pos); pos += c.length; });
    return new Blob([out], { type: 'application/zip' });
  }

  function bytesOf(blob) {
    return blob.arrayBuffer().then(function (b) { return new Uint8Array(b); });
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
    if (!img) return;
    clearErr();
    Promise.all(SIZES.map(function (s) { return bytesOf(blobs[s]); })).then(function (arr) {
      var by = {};
      SIZES.forEach(function (s, i) { by[s] = arr[i]; });
      var ico = buildIco([
        { size: 16, bytes: by[16] },
        { size: 32, bytes: by[32] },
        { size: 48, bytes: by[48] }
      ]);
      var entries = [
        { name: 'favicon.ico', data: ico },
        { name: 'favicon-16.png', data: by[16] },
        { name: 'favicon-32.png', data: by[32] },
        { name: 'favicon-48.png', data: by[48] },
        { name: 'apple-touch-icon.png', data: by[180] },
        { name: 'icon-192.png', data: by[192] },
        { name: 'icon-512.png', data: by[512] },
        { name: 'manifest.json', data: new TextEncoder().encode(manifestText()) }
      ];
      saveBlob(buildZip(entries), 'favicon-pack.zip');
      info.hidden = false;
      info.textContent = 'favicon-pack.zip · 8 files · built in your browser';
    }).catch(function (e) {
      showErr('Could not build the pack: ' + (e && e.message ? e.message : 'unknown error') + '.');
    });
  }

  ['dragenter', 'dragover'].forEach(function (ev) {
    zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('fav-over'); });
  });
  ['dragleave', 'dragend'].forEach(function (ev) {
    zone.addEventListener(ev, function () { zone.classList.remove('fav-over'); });
  });
  zone.addEventListener('drop', function (e) {
    e.preventDefault();
    zone.classList.remove('fav-over');
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) loadFile(f);
  });
  fileIn.addEventListener('change', function () {
    var f = fileIn.files && fileIn.files[0];
    fileIn.value = '';
    if (f) loadFile(f);
  });
  dlBtn.addEventListener('click', download);

  manifestPre.textContent = manifestText();
})();
