/* Lockly charts — SVG marks per dataviz method: validated categorical palette,
   thin marks, recessive grid, hover tooltips via data-tip, legends for ≥2 series.
   Text always wears text tokens; status colors ship with label+icon elsewhere. */
(function () {
  'use strict';
  var C = window.LocklyCore;
  var esc = C.esc;

  function fmtVal(v, unit) {
    if (v == null || isNaN(v)) return '—';
    var n = Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 100) / 100;
    return n + (unit || '');
  }

  function niceMax(v) {
    if (v <= 0) return 1;
    var mag = Math.pow(10, Math.floor(Math.log10(v)));
    var norm = v / mag;
    var nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
    return nice * mag;
  }

  /* ---------- line chart (1–4 series; legend only when ≥2) ---------- */
  function line(o) {
    var W = 640, H = o.h || 200, padL = 44, padR = 16, padT = 14, padB = 28;
    var series = o.series || [];
    var labels = o.labels || [];
    var all = [];
    series.forEach(function (s) { s.values.forEach(function (v) { if (v != null) all.push(v); }); });
    var maxV = niceMax(Math.max.apply(null, all.concat([0.0001])));
    var minV = o.minZero === false ? Math.min.apply(null, all.concat([0])) : 0;
    var n = Math.max(labels.length, 1);
    var x = function (i) { return padL + (W - padL - padR) * (n === 1 ? 0.5 : i / (n - 1)); };
    var y = function (v) { return padT + (H - padT - padB) * (1 - (v - minV) / ((maxV - minV) || 1)); };

    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart-svg" role="img" aria-label="' + esc(o.title || 'chart') + '">';
    /* grid: 4 recessive horizontal lines + value labels */
    for (var g = 0; g <= 3; g++) {
      var gv = minV + (maxV - minV) * g / 3;
      var gy = y(gv);
      s += '<line class="grid-line" x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '"/>';
      s += '<text class="axis-text" x="' + (padL - 8) + '" y="' + (gy + 4) + '" text-anchor="end">' + fmtVal(gv, o.yUnit || '') + '</text>';
    }
    /* x labels: ~6 ticks */
    var step = Math.max(1, Math.ceil(n / 6));
    labels.forEach(function (lb, i) {
      if (i % step === 0 || i === n - 1)
        s += '<text class="axis-text" x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(String(lb)) + '</text>';
    });
    /* series lines (2px) */
    series.forEach(function (ser, si) {
      var pts = [];
      ser.values.forEach(function (v, i) { if (v != null) pts.push(x(i) + ',' + y(v)); });
      if (pts.length) s += '<polyline class="line-' + (si + 1) + '" points="' + pts.join(' ') + '"/>';
      /* hover columns: one target per x with full readout */
      ser.values.forEach(function () {}); /* noop keeps lint calm */
    });
    /* hover targets spanning full plot height (one per x) */
    var band = (W - padL - padR) / Math.max(n, 1);
    labels.forEach(function (lb, i) {
      var parts = series.map(function (ser) {
        return esc(ser.name) + ': ' + fmtVal(ser.values[i], o.yUnit || '');
      }).join(' · ');
      s += '<rect x="' + (x(i) - band / 2) + '" y="' + padT + '" width="' + band + '" height="' + (H - padT - padB) +
        '" fill="transparent" data-tip="' + esc(String(lb) + ' — ' + parts) + '"/>';
    });
    s += '</svg>';
    return s;
  }

  /* ---------- vertical bars, 4px rounded ends, 2px gaps ---------- */
  function bars(o) {
    var W = 640, H = o.h || 200, padL = 44, padR = 12, padT = 14, padB = 30;
    var data = o.data || []; /* [{label, value, tip?}] */
    var maxV = niceMax(Math.max.apply(null, data.map(function (d) { return d.value; }).concat([0.0001])));
    var n = Math.max(data.length, 1);
    var innerW = W - padL - padR;
    var band = innerW / n;
    var barW = Math.max(4, Math.min(48, band - 4));
    var y = function (v) { return padT + (H - padT - padB) * (1 - v / maxV); };
    var cls = o.color || 'bar-1';
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart-svg" role="img" aria-label="' + esc(o.title || 'bars') + '">';
    for (var g = 0; g <= 3; g++) {
      var gv = maxV * g / 3, gy = y(gv);
      s += '<line class="grid-line" x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '"/>' +
        '<text class="axis-text" x="' + (padL - 8) + '" y="' + (gy + 4) + '" text-anchor="end">' + fmtVal(gv, o.yUnit || '') + '</text>';
    }
    data.forEach(function (d, i) {
      var bx = padL + band * i + (band - barW) / 2;
      var by = y(d.value);
      var bh = Math.max(2, (H - padB) - by);
      var tip = d.tip || (esc(String(d.label)) + ': ' + fmtVal(d.value, o.yUnit || ''));
      s += '<rect class="' + cls + '" x="' + bx + '" y="' + by + '" width="' + barW + '" height="' + bh +
        '" rx="4" data-tip="' + tip + '"/>';
      var step = Math.max(1, Math.ceil(n / 8));
      if (i % step === 0)
        s += '<text class="axis-text" x="' + (bx + barW / 2) + '" y="' + (H - 10) + '" text-anchor="middle">' + esc(String(d.label)) + '</text>';
    });
    s += '</svg>';
    return s;
  }

  /* ---------- donut (≤4 parts) with legend + center total ---------- */
  function donut(o) {
    var parts = o.parts || [];
    var total = parts.reduce(function (a, p) { return a + p.value; }, 0) || 1;
    var cx = 90, cy = 90, r = 66, sw = 26;
    var circ = 2 * Math.PI * r;
    var s = '<svg viewBox="0 0 180 180" class="chart-svg donut-svg" role="img" aria-label="' + esc(o.title || 'donut') + '">';
    var off = 0;
    parts.forEach(function (p, i) {
      var len = (p.value / total) * circ;
      var color = 'var(--chart-' + (i + 1) + ')';
      s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + sw +
        '" stroke-dasharray="' + Math.max(0, len - 2) + ' ' + (circ - Math.max(0, len - 2)) +
        '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')" data-tip="' +
        esc(p.label + ': ' + p.value + (o.unit || '') + ' (' + Math.round(p.value / total * 100) + '%)') + '"/>';
      off += len;
    });
    s += '<text x="' + cx + '" y="' + (cy - 2) + '" text-anchor="middle" style="font-size:26px;font-weight:700;fill:var(--text)">' +
      esc(o.center || String(total)) + '</text>';
    s += '<text x="' + cx + '" y="' + (cy + 20) + '" text-anchor="middle" class="axis-text">' + esc(o.centerSub || '') + '</text>';
    s += '</svg>';
    return s;
  }

  function legend(parts) {
    if (!parts || parts.length < 2) return '';
    return '<div class="chart-legend">' + parts.map(function (p, i) {
      return '<span class="lg"><span class="sw" style="background:var(--chart-' + (i + 1) + ')"></span>' + esc(p.label) + '</span>';
    }).join('') + '</div>';
  }

  /* ---------- sparkline (no axes; used inside KPI/sensor cards) ---------- */
  function spark(values, cls) {
    var W = 220, H = 48, pad = 4;
    var max = Math.max.apply(null, values), min = Math.min.apply(null, values);
    var rng = (max - min) || 1;
    var pts = values.map(function (v, i) {
      var x = pad + (W - pad * 2) * (i / Math.max(values.length - 1, 1));
      var y = pad + (H - pad * 2) * (1 - (v - min) / rng);
      return x.toFixed(1) + ',' + y.toFixed(1);
    });
    var strokeVar = 'var(--' + (cls || 'line-1').replace('line-', 'chart-') + ')';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart-svg" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
      '<polyline class="' + (cls || 'line-1') + '" fill="none" stroke="' + strokeVar + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="' + pts.join(' ') + '"/></svg>';
  }

  /* ---------- sequential heat grid (7 cols = weekday) ---------- */
  function heat(o) {
    /* o.matrix: array of arrays (rows = weeks), values 0..1 already normalized */
    var m = o.matrix || [];
    var rows = m.length, cols = rows ? m[0].length : 0;
    var s = '<div class="heat" style="grid-template-columns:repeat(' + cols + ',1fr)" role="img" aria-label="' + esc(o.title || 'heatmap') + '">';
    m.forEach(function (row, ri) {
      row.forEach(function (cell, ci) {
        var lvl = Math.max(1, Math.min(8, Math.round((cell.v || 0) * 7) + 1));
        s += '<div class="cell" style="background:var(--seq-' + lvl + ')" data-tip="' +
          esc(cell.tip || ('r' + ri + ' c' + ci + ': ' + fmtVal(cell.v))) + '"></div>';
      });
    });
    s += '</div>';
    return s;
  }

  /* ---------- accessible table twin for a chart ---------- */
  function table(headers, rows) {
    return '<div class="table-wrap"><table class="table"><thead><tr>' +
      headers.map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  window.LocklyCharts = { line: line, bars: bars, donut: donut, legend: legend, spark: spark, heat: heat, table: table };
})();
