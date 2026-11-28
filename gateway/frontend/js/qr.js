/* Lockly QR — minimal static QR encoder (byte mode, ECC level L, versions 1–5, mask 0).
   Produces scannable, high-contrast SVG with a 4-module quiet zone. Demo tokens only. */
(function () {
  'use strict';

  /* GF(256) tables for Reed–Solomon (primitive 0x11D) */
  var EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();
  function gmul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }

  /* data + ecc capacities for versions 1–5, level L (single block) */
  var VER = [
    null,
    { data: 19, ec: 7 },
    { data: 34, ec: 10 },
    { data: 55, ec: 15 },
    { data: 80, ec: 20 },
    { data: 108, ec: 26 }
  ];
  var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30]];

  function rsDivisor(degree) {
    var result = new Uint8Array(degree);
    result[degree - 1] = 1;
    var root = 1;
    for (var i = 0; i < degree; i++) {
      for (var j = 0; j < degree; j++) {
        result[j] = gmul(result[j], root);
        if (j + 1 < degree) result[j] ^= result[j + 1];
      }
      root = gmul(root, 2);
    }
    return result;
  }
  function rsRemainder(data, divisor) {
    var result = new Uint8Array(divisor.length);
    for (var d = 0; d < data.length; d++) {
      var factor = data[d] ^ result[0];
      result.copyWithin(0, 1);
      result[result.length - 1] = 0;
      for (var i = 0; i < result.length; i++) result[i] ^= gmul(divisor[i], factor);
    }
    return result;
  }

  function utf8(text) {
    if (window.TextEncoder) return Array.from(new TextEncoder().encode(text));
    var out = [];
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xC0 | (c >> 6), 0x80 | (c & 63));
      else out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }

  function encodeCodewords(bytes) {
    var version = 0;
    for (var v = 1; v <= 5; v++) {
      /* 4 mode bits + 8 count bits + payload */
      if (4 + 8 + bytes.length * 8 <= VER[v].data * 8) { version = v; break; }
    }
    if (!version) throw new Error('QR payload too long for demo encoder (max ' + (VER[5].data - 2) + ' bytes)');

    /* bit stream */
    var bits = [];
    function push(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); }
    push(4, 4);                 /* byte mode */
    push(bytes.length, 8);      /* count, versions 1–9 */
    for (var i = 0; i < bytes.length; i++) push(bytes[i], 8);

    var cap = VER[version].data * 8;
    for (var t = 0; t < 4 && bits.length < cap; t++) bits.push(0);          /* terminator */
    while (bits.length % 8 !== 0) bits.push(0);                              /* byte align */
    var pads = [0xEC, 0x11], p = 0;
    while (bits.length < cap) { push(pads[p++ % 2], 8); }

    var data = new Uint8Array(bits.length / 8);
    for (var b = 0; b < bits.length; b++) data[b >>> 3] |= bits[b] << (7 - (b & 7));

    var ecc = rsRemainder(data, rsDivisor(VER[version].ec));
    var all = new Uint8Array(data.length + ecc.length);
    all.set(data, 0); all.set(ecc, data.length);
    return { version: version, codewords: all };
  }

  function buildMatrix(version, codewords) {
    var size = version * 4 + 17;
    var mods = [], isFn = [];
    for (var y = 0; y < size; y++) { mods.push(new Array(size).fill(false)); isFn.push(new Array(size).fill(false)); }
    function set(x, y, dark) {
      if (x < 0 || y < 0 || x >= size || y >= size) return;
      mods[y][x] = dark; isFn[y][x] = true;
    }
    /* finders + separators */
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var dist = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, dist !== 2 && dist !== 4);
      }
    }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    /* timing */
    for (var i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    /* alignment (one center for v2–5) */
    var pos = ALIGN[version];
    if (pos.length > 1) {
      var ax = pos[pos.length - 1], ay = ax;
      for (var ddy = -2; ddy <= 2; ddy++) for (var ddx = -2; ddx <= 2; ddx++)
        set(ax + ddx, ay + ddy, Math.max(Math.abs(ddx), Math.abs(ddy)) !== 1);
    }
    /* reserve format areas + dark module */
    function reserve(x, y) { mods[y][x] = false; isFn[y][x] = true; }
    for (var f = 0; f <= 8; f++) { if (f !== 6) { reserve(8, f); reserve(f, 8); } }
    reserve(8, 6); reserve(6, 8);
    for (var g = 0; g < 8; g++) reserve(size - 1 - g, 8);
    for (var h = 0; h < 7; h++) reserve(8, size - 1 - h);
    set(8, size - 8, true); /* dark module */

    /* codeword placement (zigzag) */
    var bitIndex = 0, totalBits = codewords.length * 8;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j = 0; j < 2; j++) {
          var x = right - j;
          var upward = ((right + 1) & 2) === 0;
          var y = upward ? size - 1 - vert : vert;
          if (!isFn[y][x] && bitIndex < totalBits) {
            mods[y][x] = ((codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) !== 0;
            bitIndex++;
          }
        }
      }
    }

    /* mask 0: (x + y) % 2 == 0 over data modules */
    for (var my = 0; my < size; my++) for (var mx = 0; mx < size; mx++)
      if (!isFn[my][mx] && (mx + my) % 2 === 0) mods[my][mx] = !mods[my][mx];

    /* format info: ECC L = 1, mask 0 */
    var fdata = (1 << 3) | 0, rem = fdata;
    for (var r = 0; r < 10; r++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    var fbits = ((fdata << 10) | rem) ^ 0x5412;
    function fbit(i) { return ((fbits >> i) & 1) !== 0; }
    for (var a = 0; a <= 5; a++) set(8, a, fbit(a));
    set(8, 7, fbit(6)); set(8, 8, fbit(7)); set(7, 8, fbit(8));
    for (var b2 = 9; b2 < 15; b2++) set(14 - b2, 8, fbit(b2));
    for (var c = 0; c < 8; c++) set(size - 1 - c, 8, fbit(c));
    for (var d2 = 8; d2 < 15; d2++) set(8, size - 15 + d2, fbit(d2));
    set(8, size - 8, true);

    return { size: size, modules: mods };
  }

  function qrMatrix(text) {
    var enc = encodeCodewords(utf8(String(text)));
    return buildMatrix(enc.version, enc.codewords);
  }

  /* SVG with 4-module quiet zone; dark modules on white — scannable in both themes. */
  function qrSvg(text, opts) {
    opts = opts || {};
    var quiet = opts.quiet == null ? 4 : opts.quiet;
    var m;
    try { m = qrMatrix(text); }
    catch (e) { return '<svg viewBox="0 0 10 10" role="img" aria-label="QR unavailable"><rect width="10" height="10" fill="#fff"/><text x="5" y="6" text-anchor="middle" font-size="2" fill="#64748B">QR n/a</text></svg>'; }
    var dim = m.size + quiet * 2;
    var path = '';
    for (var y = 0; y < m.size; y++) for (var x = 0; x < m.size; x++)
      if (m.modules[y][x]) path += 'M' + (x + quiet) + ' ' + (y + quiet) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + dim + ' ' + dim + '" shape-rendering="crispEdges" role="img" aria-label="' +
      (opts.label || 'QR code') + '">' +
      '<rect width="' + dim + '" height="' + dim + '" fill="#FFFFFF"/>' +
      '<path d="' + path + '" fill="#0F172A"/></svg>';
  }

  window.LocklyQR = { svg: qrSvg, matrix: qrMatrix };
})();
