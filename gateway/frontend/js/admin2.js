/* Lockly admin — payments/analytics (35), AI logs (36), alerts (37), recovery (38), settings (39). */
(function () {
  'use strict';
  var C = window.LocklyCore, U = window.LocklyUI, G = window.LocklyG, CH = window.LocklyCharts;
  var esc = C.esc, L = C.L, I = G.I, illo = G.illo;
  var S, screens = window.LocklyScreens = window.LocklyScreens || {};
  var modals = window.LocklyModals = window.LocklyModals || {};
  var acts = window.LocklyActs = window.LocklyActs || {};
  function g() { S = C.getState(); return S; }
  var cfgPristine = null;

  function incidentsNow() {
    g();
    var list = S.db.incidents.slice();
    if (S.demo.incident === 'open-crit') {
      list.unshift({
        id: 'INC-0017', severity: 'critical', status: 'open', synthetic: true,
        kind: { en: 'Suspected tampering (vibration pattern)', th: 'สงสัยว่ามีการงัดแงะ (รูปแบบแรงสั่น)' },
        detail: { en: 'MPU6050 anomaly during occupied hours — MPU anomaly does not by itself prove tampering. Physical verification required.', th: 'ค่า MPU6050 ผิดปกติช่วงมีของอยู่ — ค่าสั่นไม่ใช่หลักฐานเพียงพอ ต้องตรวจสอบทางกายภาพ' },
        at: C.vnow() - 12 * 60000, vibration: true
      });
    }
    if (S.demo.incident === 'none') {
      list = list.map(function (i) {
        if (i.status !== 'resolved') { i = Object.assign({}, i); i.status = 'resolved'; i.resolvedAt = i.resolvedAt || C.vnow(); }
        return i;
      });
    }
    return list;
  }

  /* ============ 35 Payments & analytics ============ */
  screens['35'] = {
    chrome: 'admin', page: 'pay', title: ['Payments & analytics', 'การชำระและวิเคราะห์'],
    main: function () {
      g();
      var tab = S.admin.pay || 'overview';
      var pd = S.admin.payDate || 'all';
      function inPayDate(t) {
        if (pd === 'today') return t.day === 0;
        if (pd === 'week') return t.day <= 6;
        return true;
      }
      var completed = C.completedTx();
      var all = S.db.tx.filter(function (t) { return t.storage !== 'cancelled' && inPayDate(t); });
      var paidList = all.filter(function (t) { return t.payment === 'paid'; });
      var totalFees = paidList.reduce(function (a, t) { return a + t.fee.total; }, 0);
      var avg = paidList.length ? totalFees / paidList.length : 0;
      var head = '<div class="od-row" style="justify-content:space-between;flex-wrap:wrap;gap:10px">' +
        '<div class="h2">' + esc(L('Payments & billing analytics', 'การชำระและวิเคราะห์ค่าบริการ')) + '</div></div>' +
        U.banner({ kind: 'warn', title: L('Simulated payments only', 'ชำระเงินจำลองเท่านั้น'), text: esc(L('All money KPIs are demo fixtures — not real financial results.', 'ตัวเลขทางการเงินทั้งหมดเป็นข้อมูลจำลอง — ไม่ใช่ผลลัพธ์ทางการเงินจริง')) }) +
        U.tabs([
          { id: 'overview', label: L('Overview', 'ภาพรวม') },
          { id: 'payments', label: L('Payments', 'การชำระ') },
          { id: 'utilization', label: L('Utilization', 'การใช้งาน') },
          { id: 'billing', label: L('Billing sandbox', ' sandbox ค่าบริการ') }
        ], tab, 'admin-pay-tab') +
        '<div class="od-row" style="justify-content:flex-end">' +
        U.sel({ bind: 'admin.payDate', label: L('Date range', 'ช่วงวันที่'), value: pd, options: [['all', L('All time', 'ทั้งหมด')], ['today', L('Today', 'วันนี้')], ['week', L('7 days', '7 วัน')]] }) +
        '</div>';

      var body = '';
      if (tab === 'overview') {
        var byDay = [];
        for (var d = 6; d >= 0; d--) {
          var dayTx = all.filter(function (t) { return t.day === d; });
          byDay.push({
            label: C.fmtDay(C.vnow() - d * 86400000).split(' ')[0],
            value: Math.round(dayTx.reduce(function (a, t) { return a + (t.payment === 'paid' ? t.fee.total : 0); }, 0) * 100) / 100,
            tip: null
          });
        }
        byDay.forEach(function (b) { b.tip = esc(b.label + ': ' + C.fmtMoney(b.value)); });
        var statusCounts = [
          { label: L('Paid', 'ชำระแล้ว'), value: all.filter(function (t) { return t.payment === 'paid'; }).length },
          { label: L('Unpaid', 'ยังไม่ชำระ'), value: all.filter(function (t) { return t.payment === 'unpaid'; }).length },
          { label: L('Failed', 'ล้มเหลว'), value: all.filter(function (t) { return t.payment === 'failed'; }).length },
          { label: L('Expired', 'หมดอายุ'), value: all.filter(function (t) { return t.payment === 'expired'; }).length }
        ];
        var baseTotal = paidList.reduce(function (a, t) { return a + t.fee.base; }, 0);
        var storageTotal = Math.max(0, totalFees - baseTotal);
        body = '<div class="grid-4">' +
          U.kpi({ label: L('Total fees (paid)', 'ค่าบริการรวม (ชำระแล้ว)'), value: '<span class="num">' + esc(C.fmtMoney(totalFees)) + '</span>', sub: esc(L('simulated', 'จำลอง')) }) +
          U.kpi({ label: L('Average fee', 'ค่าเฉลี่ย'), value: '<span class="num">' + esc(C.fmtMoney(avg)) + '</span>' }) +
          U.kpi({ label: L('Paid count', 'จำนวนที่ชำระ'), value: '<span class="num">' + paidList.length + '</span>' }) +
          U.kpi({ label: L('Unpaid / pending', 'ค้างชำระ'), value: '<span class="num">' + (all.length - paidList.length) + '</span>' }) +
          '</div>' +
          '<div class="a-grid-bento">' +
          '<div class="col-8 card od-stack" style="--od-gap:10px">' +
          '<div class="od-row" style="justify-content:space-between"><span class="strong">' + esc(L('Fee trend — paid fees by day', 'แนวโน้มค่าบริการตามวัน')) + '</span>' +
          '<button type="button" class="btn btn-outline btn-sm" data-act="admin-pay-table" data-fk="ft">' + I('clipboard') + esc(L('Table', 'ตาราง')) + '</button></div>' +
          '<div class="chart">' + CH.bars({ data: byDay, h: 200, yUnit: '', color: 'bar-1', title: L('Fees by day', 'ค่าบริการตามวัน') }) + '</div>' +
          (S.admin.payTable ? CH.table([L('Day', 'วัน'), L('Paid fees', 'ค่าที่ชำระ')], byDay.map(function (b) { return [b.label, C.fmtMoney(b.value)]; })) : '') +
          '</div>' +
          '<div class="col-4 card od-stack center" style="--od-gap:10px">' +
          '<span class="strong">' + esc(L('Base vs storage fee', 'ค่าฐานเทียบค่าจัดเก็บ')) + '</span>' +
          CH.donut({ parts: [{ label: L('Base', 'ค่าฐาน'), value: Math.round(baseTotal * 100) / 100 }, { label: L('Storage', 'จัดเก็บ'), value: Math.round(storageTotal * 100) / 100 }], center: esc(C.fmtMoney(totalFees)), centerSub: L('paid total', 'รวมที่ชำระ'), unit: ' ' + L('THB', 'บาท') }) +
          CH.legend([{ label: L('Base', 'ค่าฐาน') }, { label: L('Storage', 'จัดเก็บ') }]) +
          '</div>' +
          '<div class="col-6 card od-stack" style="--od-gap:10px">' +
          '<span class="strong">' + esc(L('Payment status distribution', 'สัดส่วนสถานะการชำระ')) + '</span>' +
          '<div class="chart">' + CH.bars({ data: statusCounts, h: 170, color: 'bar-3', title: L('Payment statuses', 'สถานะการชำระ') }) + '</div>' +
          '<div class="pill-row">' + statusCounts.map(function (s, i) { return '<span class="chip"><span class="dot" style="background:var(--chart-3)"></span>' + esc(s.label) + ' · <span class="num">' + s.value + '</span></span>'; }).join('') + '</div>' +
          '</div>' +
          '<div class="col-6 card od-stack" style="--od-gap:10px">' +
          '<span class="strong">' + esc(L('Deposit vs retrieval trend', 'แนวโน้มฝากเทียบรับคืน')) + '</span>' +
          (function () {
            var dep = [], ret = [];
            for (var i = 6; i >= 0; i--) {
              dep.push(S.db.tx.filter(function (t) { return t.day === i; }).length);
              ret.push(S.db.tx.filter(function (t) { return t.retrievedAt && Math.floor((C.vnow() - t.retrievedAt) / 86400000) === i; }).length);
            }
            return '<div class="chart">' + CH.line({
              labels: [0, 1, 2, 3, 4, 5, 6].map(function (i) { return C.fmtDay(C.vnow() - i * 86400000).split(' ')[0]; }).reverse(),
              series: [
                { name: L('Deposits', 'การฝาก'), values: dep.slice().reverse() },
                { name: L('Retrievals', 'การรับคืน'), values: ret.slice().reverse() }
              ], h: 170
            }) + '</div>' + CH.legend([{ label: L('Deposits', 'การฝาก') }, { label: L('Retrievals', 'การรับคืน') }]);
          })() +
          '</div></div>';
      } else if (tab === 'payments') {
        body = '<div class="table-wrap"><table class="table"><thead><tr>' +
          ['Session', L('Storage', 'การฝาก'), L('Amount', 'จำนวน'), L('Status', 'สถานะ'), L('Paid at', 'ชำระเมื่อ')].map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') +
          '</tr></thead><tbody>' + all.map(function (t) {
            return '<tr><td class="num">PS-' + esc(t.id.slice(3)) + '</td><td class="num">' + esc(t.id) + '</td>' +
              '<td class="num">' + esc(C.fmtMoney(t.fee.total)) + '</td><td>' + U.st(t.payment) + '</td>' +
              '<td class="num">' + esc(t.paidAt ? C.fmtDateTime(t.paidAt) : '—') + '</td></tr>';
          }).join('') + '</tbody></table></div>' +
          '<span class="caption">' + esc(L('Idempotent simulated confirmations — never charged twice.', 'การยืนยันแบบ idempotent — ไม่เรียกเก็บซ้ำ')) + '</span>';
      } else if (tab === 'utilization') {
        var matrix = [];
        var r = C.seededRand(99);
        for (var w = 0; w < 4; w++) {
          var row = [];
          for (var dd = 0; dd < 7; dd++) {
            var v = Math.round((0.15 + r() * 0.7) * 100) / 100;
            row.push({ v: v, tip: esc('week ' + (w + 1) + ' day ' + (dd + 1) + ': ' + Math.round(v * 100) + '% occupied') });
          }
          matrix.push(row);
        }
        var durations = all.map(function (t) { return Math.max(0.25, C.hoursBetween(t.depositedAt, t.retrievedAt || t.billingEnd || C.vnow())); });
        var durBins = [
          { label: '<1h', value: durations.filter(function (h) { return h < 1; }).length },
          { label: '1–3h', value: durations.filter(function (h) { return h >= 1 && h < 3; }).length },
          { label: '3–6h', value: durations.filter(function (h) { return h >= 3 && h < 6; }).length },
          { label: '>6h', value: durations.filter(function (h) { return h >= 6; }).length }
        ];
        var weightBins = [
          { label: '0–1', value: all.filter(function (t) { return t.weight < 1; }).length },
          { label: '1–2', value: all.filter(function (t) { return t.weight >= 1 && t.weight < 2; }).length },
          { label: '2–4', value: all.filter(function (t) { return t.weight >= 2 && t.weight < 4; }).length },
          { label: '4–5', value: all.filter(function (t) { return t.weight >= 4; }).length }
        ];
        var labels = {};
        S.db.inspections.forEach(function (i) { var k = i.label.en; labels[k] = (labels[k] || 0) + 1; });
        var labelBins = Object.keys(labels).map(function (k) { return { label: k.slice(0, 10), value: labels[k] }; });
        body = '<div class="a-grid-bento">' +
          '<div class="col-8 card od-stack" style="--od-gap:10px">' +
          '<div class="od-row" style="justify-content:space-between"><span class="strong">' + esc(L('Utilization heatmap', 'แผนที่การใช้งาน')) + '</span>' +
          '<span class="caption">' + esc(L('denominator: defined available service time', 'ส่วนแบ่ง: เวลาให้บริการที่กำหนด')) + '</span></div>' +
          CH.heat({ matrix: matrix, title: L('Occupancy by week/day', 'การใช้งานตามสัปดาห์/วัน') }) +
          '<div class="chart-legend">' + [1, 3, 5, 8].map(function (lv) {
            return '<span class="lg"><span class="sw" style="background:var(--seq-' + lv + ')"></span>' + (lv === 1 ? L('low', 'ต่ำ') : lv === 8 ? L('high', 'สูง') : '') + '</span>';
          }).join('') + '</div>' +
          '<span class="caption">' + esc(L('Instantaneous occupancy is a different metric.', 'การใช้งาน ณ ขณะนั้นเป็นอีกตัวชี้วัดหนึ่ง')) + '</span></div>' +
          '<div class="col-4 card od-stack" style="--od-gap:10px"><span class="strong">' + esc(L('AI item types', 'ประเภทสิ่งของจาก AI')) + '</span>' +
          '<div class="chart">' + CH.bars({ data: labelBins, h: 170, color: 'bar-4', title: L('AI labels', 'ป้าย AI') }) + '</div></div>' +
          '<div class="col-6 card od-stack" style="--od-gap:10px"><span class="strong">' + esc(L('Duration distribution', 'การกระจายระยะเวลา')) + '</span>' +
          '<div class="chart">' + CH.bars({ data: durBins, h: 170, color: 'bar-1', title: L('Durations', 'ระยะเวลา') }) + '</div></div>' +
          '<div class="col-6 card od-stack" style="--od-gap:10px"><span class="strong">' + esc(L('Weight distribution', 'การกระจายน้ำหนัก')) + '</span>' +
          '<div class="chart">' + CH.bars({ data: weightBins, h: 170, color: 'bar-2', yUnit: ' kg', title: L('Weights (kg)', 'น้ำหนัก (กก.)') }) + '</div></div>' +
          '</div>';
      } else {
        var cfg = S.db.cfg;
        body = '<div class="a-grid-bento">' +
          '<div class="col-6 card od-stack" style="--od-gap:14px">' +
          '<div class="strong">' + esc(L('Pricing calculator sandbox', 'sandbox เครื่องคิดค่าบริการ')) + '</div>' +
          U.banner({ kind: 'info', text: esc(L('Sliders never change real settings — reset freely.', 'สไลเดอร์ไม่เปลี่ยนค่าจริง — รีเซ็ตได้เสมอ')) }) +
          U.sel({ bind: 'admin.sbxBase', label: L('Base fee', 'ค่าฐาน'), value: S.admin.sbxBase || '10', options: [['10', '฿10'], ['15', '฿15'], ['20', '฿20']] }) +
          U.sel({ bind: 'admin.sbxRate', label: L('Rate / kg / h', 'อัตรา / กก. / ชม.'), value: S.admin.sbxRate || '5', options: [['5', '฿5'], ['7', '฿7'], ['10', '฿10']] }) +
          U.sel({ bind: 'admin.sbxKg', label: L('Weight', 'น้ำหนัก'), value: S.admin.sbxKg || '4', options: [['1', '1 kg'], ['2.5', '2.5 kg'], ['4', '4 kg'], ['5', '5 kg']] }) +
          U.sel({ bind: 'admin.sbxH', label: L('Hours', 'ชั่วโมง'), value: S.admin.sbxH || '3.5', options: [['1', '1 h'], ['3.5', '3.5 h'], ['6', '6 h']] }) +
          '<div class="well card-tight od-row" style="justify-content:space-between">' +
          '<span class="small">' + esc(L('Preview only', 'ตัวอย่างเท่านั้น')) + '</span>' +
          '<span class="h3 num">' + esc(C.feeFor(parseFloat(S.admin.sbxKg || '4'), parseFloat(S.admin.sbxH || '3.5')).total.toFixed(2).replace(/^/, '฿')) + '</span></div>' +
          U.btn({ label: L('Reset sandbox', 'รีเซ็ต sandbox'), act: 'admin-sbx-reset', variant: 'outline', size: 'sm', icon: 'refresh' }) +
          '</div>' +
          '<div class="col-6 card od-stack" style="--od-gap:12px">' +
          '<div class="strong">' + esc(L('Billing rules in effect', 'กฎค่าบริการที่ใช้')) + '</div>' +
          U.kv([
            [L('Stored base', 'ค่าฐานที่บันทึก'), '<span class="num">' + esc(C.fmtMoney(cfg.base)) + '</span>'],
            [L('Stored rate', 'อัตราที่บันทึก'), '<span class="num">' + esc(C.fmtMoney(cfg.rate) + '/kg/h') + '</span>'],
            [L('Rounding', 'การปัดเศษ'), esc(L('none (demo)', 'ไม่ปัด (เดโม)'))],
            [L('Max weight', 'น้ำหนักสูงสุด'), '<span class="num">' + esc(C.fmtKg(cfg.maxKg)) + '</span>'],
            [L('Storage time limit', 'เวลาฝากสูงสุด'), esc(L('not finalized (open decision)', 'ยังไม่กำหนด (ตัดสินใจเปิด)'))]
          ]) +
          '<span class="caption">' + esc(L('Historical records always use their stored pricing snapshot.', 'บันทึกย้อนหลังใช้อัตราที่บันทึกไว้เสมอ')) + '</span>' +
          U.btn({ label: L('Open settings', 'เปิดการตั้งค่า'), act: 'admin-go', val: '39', variant: 'outline', size: 'sm', icon: 'settings' }) +
          '</div></div>';
      }
      return '<div class="reveal od-stack" style="--od-gap:16px">' + head + body + '</div>';
    }
  };

  /* ============ 36 AI inspection logs ============ */
  screens['36'] = {
    chrome: 'admin', page: 'ai', title: ['AI inspection logs', 'บันทึกการตรวจสอบ AI'],
    main: function () {
      g();
      var tab = S.admin.ai || 'overview';
      var ins = S.db.inspections;
      var approved = ins.filter(function (i) { return i.result === 'approved'; }).length;
      var rejected = ins.filter(function (i) { return i.result === 'rejected'; }).length;
      var incon = ins.filter(function (i) { return i.result === 'inconclusive'; }).length;
      var rate = ins.length ? Math.round(approved / ins.length * 100) : 0;
      var head = '<div class="od-row" style="justify-content:space-between;flex-wrap:wrap;gap:10px">' +
        '<div style="display:flex;gap:16px;align-items:center"><div style="width:72px">' + illo.chip() + '</div>' +
        '<div><div class="h2">' + esc(L('AI inspection', 'ตรวจสอบด้วย AI')) + '</div>' +
        '<div class="small">' + esc(L('Model: ', 'โมเดล: ')) + esc(S.db.cfg ? S.db.cfg.model || C.CFG.model : C.CFG.model) + ' · ' + U.st(S.demo.net === 'offline' ? 'offline' : 'online') + '</div></div></div></div>' +
        U.tabs([
          { id: 'overview', label: L('AI Overview', 'ภาพรวม AI') },
          { id: 'gallery', label: L('Gallery', 'แกลเลอรี') },
          { id: 'logs', label: L('Inspection Logs', 'บันทึกตรวจสอบ') }
        ], tab, 'admin-ai-tab');
      var body = '';
      if (tab === 'overview') {
        body = '<div class="grid-4">' +
          U.kpi({ label: L('Approved', 'ผ่าน'), value: '<span class="num">' + approved + '</span>' }) +
          U.kpi({ label: L('Rejected', 'ไม่ผ่าน'), value: '<span class="num">' + rejected + '</span>' }) +
          U.kpi({ label: L('Inconclusive', 'ไม่แน่ชัด'), value: '<span class="num">' + incon + '</span>' }) +
          U.kpi({ label: L('Approval rate (not accuracy)', 'อัตราผ่าน (ไม่ใช่ความแม่นยำ)'), value: '<span class="num">' + rate + '%</span>', sub: esc(L('needs ground truth for accuracy', 'ต้องมีข้อมูลจริงเทียบเพื่อความแม่นยำ')) }) +
          '</div>' +
          '<div class="a-grid-bento">' +
          '<div class="col-6 card od-stack" style="--od-gap:10px"><span class="strong">' + esc(L('Outcome distribution', 'สัดส่วนผลลัพธ์')) + '</span>' +
          '<div class="chart">' + CH.bars({ data: [{ label: L('Approved', 'ผ่าน'), value: approved }, { label: L('Rejected', 'ไม่ผ่าน'), value: rejected }, { label: L('Inconclusive', 'ไม่แน่ชัด'), value: incon }], h: 170, color: 'bar-1' }) + '</div></div>' +
          '<div class="col-6 card od-stack" style="--od-gap:10px"><span class="strong">' + esc(L('Latency trend (ms)', 'แนวโน้มหน่วงเวลา (มส.)')) + '</span>' +
          '<div class="chart">' + CH.line({ labels: ins.slice().reverse().map(function (i) { return i.id; }), series: [{ name: L('Latency', 'หน่วงเวลา'), values: ins.slice().reverse().map(function (i) { return i.ms; }) }], h: 170, yUnit: 'ms' }) + '</div>' +
          '<span class="caption">' + esc(L('Latency only when actually recorded.', 'แสดงเฉพาะค่าที่บันทึกจริง')) + '</span></div>' +
          '</div>';
      } else if (tab === 'gallery') {
        body = '<div class="od-row" style="justify-content:space-between;flex-wrap:wrap">' +
          '<span class="small">' + esc(L('Authorized captured images (synthetic fixtures)', 'รูปที่ถ่ายที่ได้รับอนุญาต (ภาพจำลอง)')) + '</span>' +
          '<label class="switch"><input type="checkbox" data-bind="demo.boxes" data-fk="boxes"' + (S.demo.boxes ? ' checked' : '') +
          (S.demo.boxes ? '' : ' disabled aria-disabled="true"') + '><span class="track"></span>' +
          '<span class="small">' + esc(L('Bounding boxes', 'กรอบตรวจจับ')) + '</span></label></div>' +
          (S.demo.boxes ? '' : '<span class="caption">' + esc(L('Unavailable — model output contains no coordinates (fixture).', 'ไม่พร้อมใช้งาน — ผลโมเดลไม่มีพิกัด (ข้อมูลจำลอง)')) + '</span>') +
          '<div class="gallery-grid">' + ins.map(function (i) {
            return '<button type="button" class="gallery-item" data-act="admin-ai-sel" data-val="' + esc(i.id) + '" data-fk="gal-' + esc(i.id) + '">' +
              '<div class="gi-img">' + illo.package({}) + '</div>' +
              '<div class="gi-meta"><span class="strong num">' + esc(i.id) + '</span>' +
              '<span>' + esc(i.label.en) + '</span>' + U.st(i.result) + '</div></button>';
          }).join('') + '</div>';
      } else {
        var q = (S.admin.aiQ || '').toLowerCase();
        var list = ins.filter(function (i) { return !q || (i.id + ' ' + i.label.en + ' ' + i.result).toLowerCase().indexOf(q) >= 0; });
        var aiSort = S.admin.aiSort || 'newest';
        list = list.slice().sort(function (a, b) {
          if (aiSort === 'confidence') return b.conf - a.conf;
          if (aiSort === 'latency') return b.ms - a.ms;
          return b.at - a.at;
        });
        var page = S.admin.aiPage || 0;
        var per = 6;
        var pages = Math.max(1, Math.ceil(list.length / per));
        var slice = list.slice(page * per, page * per + per);
        body = '<div class="od-row" style="gap:10px">' +
          '<div class="search-wrap" style="min-width:200px">' + I('search') +
          '<input class="input search-input" type="search" data-bind="admin.aiQ" data-fk="aiq" value="' + esc(S.admin.aiQ || '') + '" placeholder="' + esc(L('Search ID or label', 'ค้นหา ID หรือป้าย')) + '" aria-label="' + esc(L('Search inspections', 'ค้นการตรวจสอบ')) + '"></div>' +
          U.sel({ bind: 'admin.aiSort', label: L('Sort', 'เรียง'), value: aiSort, options: [['newest', L('Newest', 'ใหม่สุด')], ['confidence', L('Confidence', 'ความมั่นใจ')], ['latency', L('Latency', 'หน่วงเวลา')]] }) +
          '<span class="grow"></span>' +
          '<span class="caption num">' + esc((page * per + 1) + '–' + Math.min(list.length, (page + 1) * per) + ' / ' + list.length) + '</span>' +
          U.btn({ label: '‹', act: 'admin-ai-page', val: String(page - 1), variant: 'outline', size: 'sm', disabled: page === 0 }) +
          U.btn({ label: '›', act: 'admin-ai-page', val: String(page + 1), variant: 'outline', size: 'sm', disabled: page >= pages - 1 }) +
          '</div>' +
          '<div class="table-wrap"><table class="table"><thead><tr>' +
          ['ID', L('Label', 'ป้าย'), L('Result', 'ผล'), L('Confidence', 'ความมั่นใจ'), L('Latency', 'หน่วงเวลา'), L('Model', 'โมเดล'), L('Context', 'บริบท')].map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') +
          '</tr></thead><tbody>' + slice.map(function (i) {
            return '<tr><td class="num">' + esc(i.id) + '</td><td>' + esc(L(i.label.en, i.label.th)) + '</td><td>' + U.st(i.result) + '</td>' +
              '<td class="num">' + i.conf.toFixed(2) + '</td><td class="num">' + i.ms + ' ms</td>' +
              '<td class="num">' + esc(C.CFG.model) + '</td>' +
              '<td>' + esc(i.tx ? i.tx : L('no storage link', 'ไม่เชื่อมการฝาก')) + '</td></tr>';
          }).join('') + '</tbody></table></div>' +
          '<span class="caption">' + esc(L('Model score ≠ correctness. Read-only — no admin bypass.', 'คะแนนโมเดล ≠ ความถูกต้อง อ่านอย่างเดียว — แอดมินข้ามไม่ได้')) + '</span>';
      }
      return '<div class="reveal od-stack" style="--od-gap:16px">' + head + body + '</div>';
    }
  };

  /* ============ 37 Alerts & security ============ */
  screens['37'] = {
    chrome: 'admin', page: 'alerts', title: ['Alerts & security', 'แจ้งเตือนและความปลอดภัย'],
    main: function () {
      g();
      var tab = S.admin.alerts || 'overview';
      var all = incidentsNow();
      var openList = all.filter(function (i) { return i.status !== 'resolved'; });
      var resolved = all.filter(function (i) { return i.status === 'resolved'; });
      var crit = openList.filter(function (i) { return i.severity === 'critical'; }).length;
      var head = '<div class="od-row" style="justify-content:space-between;flex-wrap:wrap;gap:10px">' +
        '<div style="display:flex;gap:16px;align-items:center"><div style="width:72px">' + illo.shield({}) + '</div>' +
        '<div><div class="h2">' + esc(L('Alerts & security', 'แจ้งเตือนและความปลอดภัย')) + '</div>' +
        '<div class="small">' + esc(L('Protection status', 'สถานะการปกป้อง')) + ' · ' + (openList.length ? U.st('open') : U.st('resolved')) + '</div></div></div>' +
        '<div class="pill-row">' +
        '<span class="chip chip-danger"><span class="dot"></span>' + esc(L('Critical', 'วิกฤต')) + ' <span class="num">' + crit + '</span></span>' +
        '<span class="chip chip-warn"><span class="dot"></span>' + esc(L('Open', 'เปิด')) + ' <span class="num">' + openList.length + '</span></span>' +
        '<span class="chip chip-ok"><span class="dot"></span>' + esc(L('Resolved', 'ปิดแล้ว')) + ' <span class="num">' + resolved.length + '</span></span>' +
        '</div></div>' +
        U.tabs([
          { id: 'overview', label: L('Overview', 'ภาพรวม') },
          { id: 'active', label: L('Active Incidents', 'กรณีที่เปิด'), badge: openList.length },
          { id: 'history', label: L('Security History', 'ประวัติความปลอดภัย') },
          { id: 'audit', label: L('Audit Trail', 'บันทึกตรวจสอบ') }
        ], tab, 'admin-alerts-tab');
      var body = '';
      function incCard(i) {
        var sev = i.severity === 'critical' ? 'chip-danger' : i.severity === 'warning' ? 'chip-warn' : 'chip-info';
        var canAck = i.status === 'open';
        var canResolve = i.status !== 'resolved' && (
          (i.severity === 'warning' && S.demo.fresh === 'fresh') ||
          (i.severity === 'critical' && S.demo.incident !== 'open-crit')
        );
        return '<div class="list-card"><div class="lc-top">' +
          '<div><span class="strong">' + esc(L(i.kind.en, i.kind.th)) + '</span>' +
          '<div class="caption num">' + esc(i.id + ' · ' + C.fmtDateTime(i.at)) + '</div></div>' +
          '<span class="pill-row"><span class="chip ' + sev + '"><span class="dot"></span>' + esc(i.severity) + '</span>' + U.st(i.status === 'acknowledged' ? 'acknowledged_i' : i.status) + '</span></div>' +
          '<div class="small">' + esc(L(i.detail.en, i.detail.th)) + '</div>' +
          (i.vibration ? '<div class="chart">' + CH.spark(C.SERIES.imu, 'line-4') + '</div>' : '') +
          (i.status !== 'resolved' ? '<div class="btn-row">' +
            (canAck ? U.btn({ label: L('Acknowledge', 'รับทราบ'), act: 'admin-inc-ack', val: i.id, variant: 'outline', size: 'sm' }) : '') +
            (canResolve ? U.btn({ label: L('Resolve', 'ปิดกรณี'), act: 'admin-inc-resolve', val: i.id, variant: 'primary', size: 'sm', icon: 'check' })
              : U.btn({ label: L('Resolve', 'ปิดกรณี'), act: 'noop', variant: 'outline', size: 'sm', disabled: true, reason: i.severity === 'warning' ? L('Restore fresh readings first', 'ต้องคืนค่าข้อมูลสดก่อน') : L('Physical verification required (demo switch)', 'ต้องตรวจสอบกายภาพ (สวิตช์เดโม)') })) +
            '</div>' : '<div class="caption">' + esc(L('Acknowledged ≠ resolved until conditions are met.', 'รับทราบ ≠ ปิด จนกว่าจะครบเงื่อนไข')) + '</div>') +
          '</div>';
      }
      if (tab === 'overview') {
        body = '<div class="grid-3">' +
          U.kpi({ label: L('Active incidents', 'กรณีที่เปิด'), value: '<span class="num">' + openList.length + '</span>' }) +
          U.kpi({ label: L('Vibration window 24 h', 'แรงสั่น 24 ชม.'), value: '<span class="num">' + Math.round(Math.max.apply(null, C.SERIES.imu) * 100) / 100 + '</span>', sub: esc(L('peak (fixture)', 'ค่าสูงสุด (จำลอง)')) }) +
          U.kpi({ label: L('Protection', 'การปกป้อง'), value: '<span style="font-size:18px">' + esc(S.demo.net === 'offline' ? L('Degraded', 'เสื่อมสภาพ') : L('Active', 'ทำงาน')) + '</span>' }) +
          '</div>' +
          '<div class="a-grid-bento">' +
          '<div class="col-6 card od-stack" style="--od-gap:10px"><span class="strong">' + esc(L('Vibration (MPU6050 proxy)', 'แรงสั่น (ค่าประมาณ MPU6050)')) + '</span>' +
          '<div class="chart">' + CH.line({ labels: seriesLbl(), series: [{ name: L('Vibration', 'แรงสั่น'), values: C.SERIES.imu }], h: 170 }) + '</div>' +
          '<span class="caption">' + esc(L('An anomaly is not proof of tampering.', 'ค่าผิดปกติไม่ใช่หลักฐานการงัดแงะ')) + '</span></div>' +
          '<div class="col-6 card od-stack" style="--od-gap:8px"><span class="strong">' + esc(L('Event timeline', 'ไทม์ไลน์เหตุการณ์')) + '</span>' +
          '<div class="timeline">' + all.slice(0, 5).map(function (i) {
            return '<div class="tl-item ' + (i.severity === 'critical' ? 'is-danger' : i.status === 'resolved' ? 'is-ok' : 'is-warn') + '">' +
              '<span class="tl-dot">' + I('siren') + '</span><div class="tl-body">' +
              '<span class="small strong">' + esc(L(i.kind.en, i.kind.th)) + '</span>' +
              '<span class="caption num">' + esc(C.fmtDateTime(i.at)) + '</span></div></div>';
          }).join('') + '</div></div></div>';
      } else if (tab === 'active') {
        body = openList.length ? '<div class="od-stack" style="--od-gap:12px">' + openList.map(incCard).join('') + '</div>'
          : U.empty({ icon: 'shield', title: L('No active incidents', 'ไม่มีกรณีที่เปิด'), text: L('All clear — nothing needs review now.', 'เรียบร้อย — ไม่มีอะไรต้องตรวจสอบ') });
      } else if (tab === 'history') {
        body = '<div class="od-stack" style="--od-gap:12px">' + resolved.map(incCard).join('') + '</div>';
      } else {
        body = '<div class="table-wrap"><table class="table"><thead><tr>' +
          ['ID', L('Action', 'การดำเนินการ'), L('Actor', 'ผู้ดำเนินการ'), L('At', 'เวลา')].map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') +
          '</tr></thead><tbody>' + S.db.audit.map(function (a) {
            return '<tr><td class="num">' + esc(a.id) + '</td><td>' + esc(L(a.act.en, a.act.th)) + '</td>' +
              '<td class="num">' + esc(a.who) + '</td><td class="num">' + esc(C.fmtDateTime(a.at)) + '</td></tr>';
          }).join('') + '</tbody></table></div>';
      }
      function seriesLbl() {
        var out = [], base = C.vnow() - 47 * 1800000;
        for (var i = 0; i < 48; i++) out.push(C.fmtTime(base + i * 1800000));
        return out;
      }
      return '<div class="reveal od-stack" style="--od-gap:16px">' + head + body + '</div>';
    }
  };

  /* ============ 38 Access recovery management ============ */
  screens['38'] = {
    chrome: 'admin', page: 'recovery', title: ['Access recovery management', 'จัดการกู้คืนสิทธิ์'],
    main: function () {
      g();
      var tab = S.admin.recovery || 'overview';
      var cases = S.db.cases;
      var byMethod = {
        code: cases.filter(function (c) { return c.method === 'code'; }).length,
        device: cases.filter(function (c) { return c.method === 'device'; }).length,
        assist: cases.filter(function (c) { return c.method === 'assisted'; }).length
      };
      var sel = cases.find(function (c) { return c.id === S.admin.caseSel; }) || cases[0];
      var head = '<div class="od-row" style="justify-content:space-between;flex-wrap:wrap;gap:10px">' +
        '<div style="display:flex;gap:16px;align-items:center"><div style="width:72px">' + illo.shield({ key: true }) + '</div>' +
        '<div><div class="h2">' + esc(L('Access recovery', 'กู้คืนสิทธิ์การเข้าถึง')) + '</div>' +
        '<div class="small">' + esc(L('Assisted cases need independently verified evidence', 'กรณีช่วยเหลือต้องมีหลักฐานที่ยืนยันอิสระ')) + '</div></div></div></div>' +
        U.tabs([
          { id: 'overview', label: L('Overview', 'ภาพรวม') },
          { id: 'requests', label: L('Requests', 'คำขอ'), badge: cases.filter(function (c) { return c.status === 'pending'; }).length },
          { id: 'history', label: L('Access History', 'ประวัติสิทธิ์') }
        ], tab, 'admin-rec-tab');
      var body = '';
      if (tab === 'overview') {
        body = '<div class="grid-4">' +
          U.kpi({ label: L('Pending assisted', 'ช่วยเหลือรอดำเนินการ'), value: '<span class="num">' + cases.filter(function (c) { return c.status === 'pending'; }).length + '</span>' }) +
          U.kpi({ label: L('By recovery code', 'ด้วยรหัสกู้คืน'), value: '<span class="num">' + byMethod.code + '</span>' }) +
          U.kpi({ label: L('By trusted device', 'ด้วยอุปกรณ์เชื่อถือ'), value: '<span class="num">' + byMethod.device + '</span>' }) +
          U.kpi({ label: L('Assisted total', 'ช่วยเหลือทั้งหมด'), value: '<span class="num">' + byMethod.assist + '</span>' }) +
          '</div>' +
          U.banner({ kind: 'info', text: esc(L('Storage ID, item photo or pickup PIN alone never prove ownership — shared recipients may know them.', 'เลขที่การฝาก รูปสิ่งของ หรือ PIN อย่างเดียวไม่พิสูจน์ความเป็นเจ้าของ — ผู้รับแชร์อาจรู้ข้อมูลเหล่านี้')) });
      } else if (tab === 'requests') {
        body = '<div class="split-table"><div class="od-stack" style="--od-gap:10px">' +
          cases.map(function (c) {
            return '<button type="button" class="list-card" data-act="admin-case-sel" data-val="' + esc(c.id) + '" data-fk="case-' + esc(c.id) + '" aria-selected="' + (sel && sel.id === c.id) + '">' +
              '<div class="lc-top"><span class="strong num">' + esc(c.id) + '</span>' + U.st(c.status === 'pending' ? 'pending_r' : c.status === 'approved' ? 'approved_r' : 'rejected_r') + '</div>' +
              '<div class="small">' + esc(L(c.reason.en, c.reason.th)) + '</div>' +
              '<div class="caption">' + esc(c.method + ' · ' + c.storage + ' · ' + C.fmtDateTime(c.createdAt)) + '</div></button>';
          }).join('') + '</div>' +
          (sel ? '<div class="inspector">' +
            '<div class="od-row" style="justify-content:space-between"><span class="h3 num">' + esc(sel.id) + '</span>' + U.st(sel.status === 'pending' ? 'pending_r' : sel.status === 'approved' ? 'approved_r' : 'rejected_r') + '</div>' +
            U.kv([
              [L('Method', 'วิธี'), esc(sel.method)],
              [L('Storage', 'การฝาก'), '<span class="num">' + esc(sel.storage) + '</span>'],
              [L('Reason', 'เหตุผล'), esc(L(sel.reason.en, sel.reason.th))],
              [L('Prior claim', 'การรับสิทธิ์ก่อนหน้า'), esc(L('claimed fixture session', 'เซสชันตัวอย่างที่เคยรับสิทธิ์'))]
            ]) +
            '<div class="caps">' + esc(L('Independent evidence', 'หลักฐานอิสระ')) + '</div>' +
            '<ul class="od-stack" style="--od-gap:6px">' + sel.evidence.map(function (e) {
              var ok = e.ok && S.demo.evidence !== 'insufficient';
              return '<li class="small">' + I(ok ? 'check' : 'x') + ' <span class="strong">' + esc(L(e.k.en, e.k.th)) + '</span> — ' + esc(L(e.v.en, e.v.th)) + '</li>';
            }).join('') + '</ul>' +
            (S.demo.evidence === 'insufficient' ? U.banner({ kind: 'danger', title: L('Evidence insufficient', 'หลักฐานไม่เพียงพอ'), text: esc(L('Approval disabled — reject or request more information.', 'ปุ่มอนุมัติถูกปิด — ปฏิเสธหรือขอข้อมูลเพิ่ม')) }) : '') +
            '<div class="field"><label for="case-notes">' + esc(L('Investigation notes', 'บันทึกการตรวจสอบ')) + '</label>' +
            '<textarea class="textarea" id="case-notes" data-bind="admin.caseNotes" data-fk="cn">' + esc(S.admin.caseNotes || '') + '</textarea></div>' +
            (sel.status === 'pending' ? '<div class="btn-row">' +
              U.btn({ label: L('Approve', 'อนุมัติ'), act: 'admin-case-approve', val: sel.id, variant: 'primary', icon: 'check',
                disabled: S.demo.evidence === 'insufficient', reason: S.demo.evidence === 'insufficient' ? L('Insufficient evidence', 'หลักฐานไม่เพียงพอ') : null }) +
              U.btn({ label: L('Reject', 'ปฏิเสธ'), act: 'admin-case-reject', val: sel.id, variant: 'danger', icon: 'x' }) +
              '</div>' : '<div class="caption">' + esc(L('Decision recorded — access delivery is a separate secure step.', 'บันทึกการตัดสินแล้ว — การส่งสิทธิ์เป็นขั้นตอนปลอดภัยแยกต่างหาก')) + '</div>') +
            '</div>' : '') + '</div>';
      } else {
        var rq = (S.admin.recQ || '').toLowerCase();
        var hist = cases.filter(function (c) {
          return !rq || (c.id + ' ' + c.method + ' ' + c.storage + ' ' + c.status).toLowerCase().indexOf(rq) >= 0;
        });
        body = '<div class="search-wrap" style="max-width:320px">' + I('search') +
          '<input class="input search-input" type="search" data-bind="admin.recQ" data-fk="recq" value="' + esc(S.admin.recQ || '') +
          '" placeholder="' + esc(L('Search case, method or storage', 'ค้นหาเคส วิธี หรือการฝาก')) + '" aria-label="' + esc(L('Search recovery history', 'ค้นประวัตกู้คืน')) + '"></div>' +
          '<div class="table-wrap"><table class="table"><thead><tr>' +
          ['ID', L('Method', 'วิธี'), L('Storage', 'การฝาก'), L('Status', 'สถานะ'), L('Decided', 'ตัดสินเมื่อ')].map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') +
          '</tr></thead><tbody>' + hist.map(function (c) {
            return '<tr><td class="num">' + esc(c.id) + '</td><td>' + esc(c.method) + '</td><td class="num">' + esc(c.storage) + '</td>' +
              '<td>' + U.st(c.status === 'pending' ? 'pending_r' : c.status === 'approved' ? 'approved_r' : 'rejected_r') + '</td>' +
              '<td class="num">' + esc(c.decidedAt ? C.fmtDateTime(c.decidedAt) : '—') + '</td></tr>';
          }).join('') + '</tbody></table></div>' +
          '<span class="caption">' + esc(L('No plaintext secrets. Automatic code/device flows are audited separately.', 'ไม่มีข้อมูลลับเปล่า ๆ รหัส/อุปกรณ์อัตโนมัติถูกบันทึกแยก')) + '</span>';
      }
      return '<div class="reveal od-stack" style="--od-gap:16px">' + head + body + '</div>';
    }
  };

  /* ============ 39 System settings ============ */
  var CATS = [
    ['general', 'General', 'ทั่วไป'], ['pricing', 'Pricing & Billing', 'ราคาและค่าบริการ'],
    ['hardware', 'Hardware & Sensors', 'ฮาร์ดแวร์และเซ็นเซอร์'], ['ai', 'AI Inspection', 'ตรวจสอบ AI'],
    ['access', 'Access & Security', 'การเข้าถึงและความปลอดภัย'], ['kiosk', 'Kiosk Experience', 'ประสบการณ์ตู้'],
    ['notify', 'Notifications', 'การแจ้งเตือน'], ['data', 'Data & System', 'ข้อมูลและระบบ']
  ];
  screens['39'] = {
    chrome: 'admin', page: 'settings', title: ['System settings', 'การตั้งค่าระบบ'],
    main: function () {
      g();
      if (!cfgPristine) cfgPristine = JSON.parse(JSON.stringify(S.db.cfg));
      var cat = S.admin.setCat || 'general';
      var cfg = S.db.cfg;
      var setQ = (S.admin.setQ || '').toLowerCase();
      var visibleCats = CATS.filter(function (c) {
        return !setQ || (c[1] + ' ' + c[2]).toLowerCase().indexOf(setQ) >= 0;
      });
      var catCards = '<div class="search-wrap" style="margin-bottom:10px">' + I('search') +
        '<input class="input search-input" type="search" data-bind="admin.setQ" data-fk="setq" value="' + esc(S.admin.setQ || '') +
        '" placeholder="' + esc(L('Search settings', 'ค้นหาการตั้งค่า')) + '" aria-label="' + esc(L('Search settings categories', 'ค้นหาหมวดการตั้งค่า')) + '"></div>' +
        '<div class="cat-list">' + (visibleCats.length ? visibleCats.map(function (c) {
          return '<button type="button" data-act="admin-set-cat" data-val="' + c[0] + '" data-fk="cat-' + c[0] + '" aria-current="' + (cat === c[0]) + '">' + esc(L(c[1], c[2])) + '</button>';
        }).join('') : '<div class="small muted">' + esc(L('No categories match', 'ไม่พบหมวดที่ค้นหา')) + '</div>') + '</div>';
      var form = '';
      var operational = cat === 'pricing' || cat === 'hardware' || cat === 'ai' || cat === 'access';
      if (cat === 'general') {
        form = '<div class="form-grid">' +
          U.sel({ bind: 'admin.setStation', label: L('Station', 'สถานี'), value: S.admin.setStation || '01', options: [['01', 'Station 01']] }) +
          U.sel({ bind: 'admin.setTimezone', label: L('Timezone', 'เขตเวลา'), value: S.admin.setTimezone || 'Asia/Bangkok', options: [['Asia/Bangkok', 'Asia/Bangkok (UTC+7)']] }) +
          U.sel({ bind: 'admin.setLocale', label: L('Default locale', 'ภาษาหลัก'), value: S.admin.setLocale || 'en', options: [['en', 'English'], ['th', 'ไทย']] }) +
          U.sel({ bind: 'admin.setTheme', label: L('Default theme', 'ธีมหลัก'), value: S.admin.setTheme || 'light', options: [['light', L('Light', 'สว่าง')], ['dark', L('Dark', 'มืด')]] }) +
          '</div>';
      } else if (cat === 'pricing') {
        form = '<div class="form-grid">' +
          U.field({ bind: 'db.cfg.base', label: L('Base fee (THB)', 'ค่าฐาน (บาท)'), type: 'number', value: cfg.base, err: S.admin.priceErr || '', help: L('Applied after secure deposit', 'ใช้หลังฝากสำเร็จ') }) +
          U.field({ bind: 'db.cfg.rate', label: L('Rate per kg-hour (THB)', 'อัตราต่อกก.-ชม. (บาท)'), type: 'number', value: cfg.rate, err: '' }) +
          U.field({ bind: 'db.cfg.maxKg', label: L('Max weight (kg)', 'น้ำหนักสูงสุด (กก.)'), type: 'number', value: cfg.maxKg }) +
          U.sel({ bind: 'admin.rounding', label: L('Rounding', 'การปัดเศษ'), value: S.admin.rounding || 'none', options: [['none', L('None', 'ไม่ปัด')], ['0.5', L('To ฿0.50', 'ปัด ฿0.50')], ['1', L('To ฿1', 'ปัด ฿1')]] }) +
          '</div>' + U.banner({ kind: 'warn', text: esc(L('Pricing changes never alter historical snapshots. Storage time limits remain an open decision.', 'การเปลี่ยนราคาไม่กระทบบันทึกย้อนหลัง เวลาฝากสูงสุดยังเป็นข้อตัดสินใจเปิด')) });
      } else if (cat === 'hardware') {
        form = '<div class="form-grid">' +
          U.field({ bind: 'db.cfg.tare', label: L('Load-cell tare offset (kg)', 'ค่าเทียบเซลล์โหลด (กก.)'), type: 'number', value: cfg.tare || 0.02 }) +
          U.field({ bind: 'db.cfg.stabilityMs', label: L('Stability window (ms)', 'หน้าต่างคงที่ (มส.)'), type: 'number', value: cfg.stabilityMs }) +
          U.field({ bind: 'db.cfg.tempWarn', label: L('Temp warning (°C)', 'อุณหภูมิเตือน (°C)'), type: 'number', value: cfg.tempWarn }) +
          U.field({ bind: 'db.cfg.fw', label: L('Firmware ACK mode', 'โหมด ACK ฝังตัว'), value: cfg.fw || 'message-receipt', fk: false, readonly: true, help: L('Read-only until Node team confirms semantics', 'อ่านอย่างเดียวจนทีมยืนยัน') }) +
          '</div>' + U.banner({ kind: 'info', text: esc(L('Firmware fields are read-only until the Node team confirms semantics. Hardware-sensitive saves require maintenance mode.', 'ช่องฝังตัวเป็นอ่านอย่างเดียวจนทีมยืนยัน บันทึกที่กระทบฮาร์ดแวร์ต้องอยู่โหมดปรับปรุง')) });
      } else if (cat === 'ai') {
        form = '<div class="form-grid">' +
          U.field({ bind: 'db.cfg.aiTimeout', label: L('Timeout (ms)', 'หมดเวลา (มส.)'), type: 'number', value: cfg.aiTimeout }) +
          U.field({ bind: 'db.cfg.aiRetry', label: L('Retries', 'จำนวนครั้ง'), type: 'number', value: cfg.aiRetry || 2 }) +
          U.field({ bind: 'db.cfg.threshold', label: L('Confidence threshold', 'เกณฑ์ความมั่นใจ'), type: 'number', value: cfg.threshold || 0.65, help: L('Semantics team-dependent', 'ความหมายขึ้นกับทีม') }) +
          U.field({ bind: 'db.cfg.model', label: L('Model label', 'ชื่อโมเดล'), value: cfg.model || C.CFG.model }) +
          '</div>' + U.banner({ kind: 'info', text: esc(L('Model/provider is unresolved — labels are fixture values.', 'โมเดล/ผู้ให้บริการยังไม่ระบุ — ป้ายเป็นค่าจำลอง')) });
      } else if (cat === 'access') {
        form = '<div class="form-grid">' +
          U.field({ bind: 'db.cfg.pinLen', label: L('PIN length', 'ความยาว PIN'), type: 'number', value: cfg.pinLen }) +
          U.field({ bind: 'db.cfg.pinAttempts', label: L('PIN attempt limit', 'จำกัดครั้งใส่ PIN'), type: 'number', value: cfg.pinAttempts }) +
          U.field({ bind: 'db.cfg.pickupTtl', label: L('Pickup token TTL (ms)', 'อายุโทเค็นรับของ (มส.)'), type: 'number', value: cfg.pickupTtl }) +
          U.field({ bind: 'db.cfg.payTtl', label: L('Payment session TTL (ms)', 'อายุเซสชันชำระ (มส.)'), type: 'number', value: cfg.payTtl }) +
          '</div>' + U.banner({ kind: 'warn', text: esc(L('Never display stored PINs or secrets here. Recovery code format remains open.', 'ห้ามแสดง PIN หรือข้อมูลลับที่นี่ รูปแบบรหัสกู้คืนยังไม่ระบุ')) });
      } else if (cat === 'kiosk') {
        form = '<div class="form-grid">' +
          U.field({ bind: 'db.cfg.captureCount', label: L('Capture countdown (s)', 'นับถอยหลังถ่าย (วิ)'), type: 'number', value: cfg.captureCount }) +
          U.toggle({ bind: 'demo.presence', label: L('Ultrasonic presence → welcome', 'ตรวจจับการเข้าใกล้ → หน้าต้อนรับ'), checked: S.demo.presence }) +
          U.toggle({ bind: 'admin.kFlash', label: L('Single white-screen illumination', 'ไฟหน้าจอขาวครั้งเดียว'), checked: S.admin.kFlash !== false }) +
          U.field({ bind: 'db.cfg.successReturn', label: L('Success auto-return (ms)', 'กลับอัตโนมัติหลังสำเร็จ (มส.)'), type: 'number', value: cfg.successReturn }) +
          '</div>';
      } else if (cat === 'notify') {
        form = '<div class="form-grid">' +
          U.toggle({ bind: 'admin.nBuzzer', label: L('Buzzer on events', 'บัซเซอร์เมื่อมีเหตุ'), checked: S.admin.nBuzzer !== false }) +
          U.toggle({ bind: 'admin.nEmail', label: L('Email alerts (fixture)', 'อีเมลแจ้งเตือน (จำลอง)'), checked: !!S.admin.nEmail }) +
          '</div>' + U.banner({ kind: 'info', text: esc(L('No real notification channel is wired in the prototype.', 'ไม่มีช่องทางแจ้งเตือนจริงในต้นแบบ')) });
      } else {
        form = '<div class="form-grid">' +
          U.sel({ bind: 'admin.retention', label: L('Image retention', 'การเก็บรูปภาพ'), value: S.admin.retention || '30d', options: [['7d', '7 d'], ['30d', '30 d'], ['90d', '90 d']] }) +
          U.field({ bind: 'admin.diagId', label: L('Diagnostics correlation ID', 'ID เชื่อมข้อมูลวินิจฉัย'), value: S.admin.diagId || 'diag-fixture-01', fk: false }) +
          '</div>' +
          '<div class="card od-stack" style="--od-gap:8px"><div class="caps">' + esc(L('Configuration history', 'ประวัติค่ากำหนด')) + '</div>' +
          U.kv([
            [L('Current version', 'เวอร์ชันปัจจุบัน'), '<span class="num">v' + S.db.configVersion + '</span>'],
            [L('Last editor', 'ผู้แก้ล่าสุด'), 'admin@lockly.demo'],
            [L('Credentials exposed', 'ข้อมูลลับที่เปิดเผย'), esc(L('never', 'ไม่มี'))]
          ]) + '</div>';
      }
      return '<div class="reveal od-stack" style="--od-gap:16px">' +
        '<div class="od-row" style="justify-content:space-between;flex-wrap:wrap;gap:10px">' +
        '<div class="h2">' + esc(L('System settings', 'การตั้งค่าระบบ')) + '</div>' +
        (S.admin.dirty ? '<span class="chip chip-warn"><span class="dot"></span>' + esc(L('Unsaved changes', 'มีการเปลี่ยนแปลงยังไม่บันทึก')) + '</span>' : '') + '</div>' +
        '<div class="settings-layout"><div class="card card-tight">' + catCards + '</div>' +
        '<div class="card od-stack" style="--od-gap:16px">' +
        '<div class="h3">' + esc(L(CATS.find(function (c) { return c[0] === cat; })[1], CATS.find(function (c) { return c[0] === cat; })[2])) + '</div>' +
        form +
        (S.admin.savedFlash ? U.banner({ kind: 'ok', title: L('Configuration saved (backend accepted)', 'บันทึกค่ากำหนดแล้ว (ระบบยอมรับ)'), text: esc(L('Versioned and audited.', 'มีเวอร์ชันและบันทึกตรวจสอบ')) }) : '') +
        '<div class="btn-row" style="justify-content:flex-end">' +
        U.btn({ label: L('Discard', 'ละทิ้ง'), act: 'admin-set-discard', variant: 'outline', disabled: !S.admin.dirty }) +
        U.btn({ label: L('Save changes', 'บันทึกการเปลี่ยนแปลง'), act: 'admin-set-save', variant: 'primary', icon: 'check', disabled: !S.admin.dirty }) +
        '</div></div></div></div>';
    }
  };

  /* ---------------- acts ---------------- */
  acts['admin-pay-tab'] = function (val) { g(); S.admin.pay = val; C.render(); };
  acts['admin-pay-table'] = function () { g(); S.admin.payTable = !S.admin.payTable; C.render(); };
  acts['admin-sbx-reset'] = function () {
    g(); S.admin.sbxBase = '10'; S.admin.sbxRate = '5'; S.admin.sbxKg = '4'; S.admin.sbxH = '3.5';
    C.toast(L('Sandbox reset — no settings changed', 'รีเซ็ต sandbox — ไม่ได้เปลี่ยนค่าจริง')); C.render();
  };
  acts['admin-ai-tab'] = function (val) { g(); S.admin.ai = val; C.render(); };
  acts['admin-ai-sel'] = function (val) { g(); S.admin.aiSel = val; S.modal = 'ai:' + val; C.render(); };
  acts['admin-ai-page'] = function (val) {
    g();
    var p = parseInt(val, 10);
    if (!isNaN(p) && p >= 0) { S.admin.aiPage = p; C.render(); }
  };
  acts['admin-alerts-tab'] = function (val) { g(); S.admin.alerts = val; C.render(); };
  acts['admin-inc-ack'] = function (val) {
    g();
    var inc = S.db.incidents.find(function (i) { return i.id === val; }) || incidentsNow().find(function (i) { return i.id === val; });
    if (inc) { inc.status = 'acknowledged'; if (!S.db.incidents.find(function (x) { return x.id === inc.id; })) S.db.incidents.unshift(inc); }
    C.audit('Incident ' + val + ' acknowledged', 'รับทราบกรณี ' + val);
    C.toast(L('Acknowledged — not yet resolved', 'รับทราบแล้ว — ยังไม่ปิดกรณี'));
    C.render();
  };
  acts['admin-inc-resolve'] = function (val) {
    g();
    var inc = S.db.incidents.find(function (i) { return i.id === val; });
    if (!inc) {
      if (val === 'INC-0017') { S.demo.incident = S.demo.incident === 'open-crit' ? 'open-warn' : S.demo.incident; C.toast(L('Tamper case resolved after verification (demo switch)', 'ปิดกรณีหลังตรวจสอบแล้ว (สวิตช์เดโม)')); C.render(); return; }
      return;
    }
    if (inc.severity === 'warning' && S.demo.fresh !== 'fresh') { C.toast(L('Restore fresh readings first', 'ต้องคืนค่าข้อมูลสดก่อน'), 'err'); return; }
    inc.status = 'resolved'; inc.resolvedAt = C.vnow();
    C.audit('Incident ' + val + ' resolved', 'ปิดกรณี ' + val);
    C.toast(L('Resolved — deposits are not auto-resumed', 'ปิดกรณีแล้ว — ไม่เปิดการฝากอัตโนมัติ'));
    C.render();
  };
  acts['admin-rec-tab'] = function (val) { g(); S.admin.recovery = val; C.render(); };
  acts['admin-case-sel'] = function (val) { g(); S.admin.caseSel = val; C.render(); };
  acts['admin-case-approve'] = function (val) {
    g();
    if (S.demo.evidence === 'insufficient') { C.toast(L('Approval blocked — insufficient evidence', 'อนุมัติไม่ได้ — หลักฐานไม่เพียงพอ'), 'err'); return; }
    var c = S.db.cases.find(function (x) { return x.id === val; });
    if (c) { c.status = 'approved'; c.decidedAt = C.vnow(); c.notes = S.admin.caseNotes || ''; }
    C.audit('Recovery ' + val + ' approved', 'อนุมัติการกู้คืน ' + val);
    C.toast(L('Approved — secure delivery is a separate step', 'อนุมัติแล้ว — การส่งสิทธิ์เป็นขั้นตอนแยก'));
    C.render();
  };
  acts['admin-case-reject'] = function (val) {
    g();
    var c = S.db.cases.find(function (x) { return x.id === val; });
    if (c) { c.status = 'rejected'; c.decidedAt = C.vnow(); c.notes = S.admin.caseNotes || ''; }
    C.audit('Recovery ' + val + ' rejected', 'ปฏิเสธการกู้คืน ' + val);
    C.toast(L('Rejected — claimant informed of alternatives', 'ปฏิเสธแล้ว — แจ้งทางเลือกให้ผู้ขอ'));
    C.render();
  };
  acts['admin-set-cat'] = function (val) { g(); S.admin.setCat = val; S.admin.savedFlash = false; C.render(); };
  acts['admin-set-save'] = function () {
    g();
    if (S.admin.setCat === 'pricing') {
      var base = parseFloat(S.db.cfg.base), rate = parseFloat(S.db.cfg.rate);
      if (isNaN(base) || base < 0 || isNaN(rate) || rate < 0) {
        S.admin.priceErr = L('Enter non-negative numbers', 'กรุณาใส่ตัวเลขไม่ติดลบ'); C.render(); return;
      }
      S.admin.priceErr = '';
    }
    S.modal = 'savecfg'; C.render();
  };
  acts['admin-set-save-confirm'] = function () {
    g();
    S.modal = null; S.admin.saving = true; C.render();
    window.setTimeout(function () {
      g();
      S.db.configVersion++;
      S.admin.dirty = false; S.admin.saving = false; S.admin.savedFlash = true;
      C.audit('Configuration v' + S.db.configVersion + ' saved', 'บันทึกค่ากำหนด v' + S.db.configVersion);
      C.toast(L('Configuration saved', 'บันทึกค่ากำหนดแล้ว'));
      C.render();
    }, 900);
  };
  acts['admin-set-discard'] = function () {
    g();
    if (cfgPristine) S.db.cfg = JSON.parse(JSON.stringify(cfgPristine));
    S.admin.dirty = false; S.admin.savedFlash = false; S.admin.priceErr = '';
    C.toast(L('Changes discarded', 'ละทิ้งการเปลี่ยนแปลงแล้ว'));
    C.render();
  };

  modals['savecfg'] = function () {
    var operational = ['pricing', 'hardware', 'ai', 'access'].indexOf(S.admin.setCat) >= 0;
    return U.modal('m-savecfg', L('Save configuration?', 'บันทึกค่ากำหนดหรือไม่'),
      '<p>' + esc(operational
        ? L('This is an operational change. It is versioned and written to the audit trail. Historical pricing snapshots stay untouched.', 'นี่คือการเปลี่ยนแปลงเชิงปฏิบัติการ จะบันทึกเวอร์ชันและลงประวัติตรวจสอบ บันทึกราคาย้อนหลังไม่ถูกแก้')
        : L('Save these settings to configuration v' + (S.db.configVersion + 1) + '?', 'บันทึกการตั้งค่านี้เป็น v' + (S.db.configVersion + 1) + ' หรือไม่?')) + '</p>',
      '<div class="btn-row" style="justify-content:flex-end">' +
      U.btn({ label: L('Cancel', 'ยกเลิก'), act: 'modal-close', variant: 'outline' }) +
      U.btn({ label: S.admin.saving ? L('Saving…', 'กำลังบันทึก…') : L('Save', 'บันทึก'), act: 'admin-set-save-confirm', variant: 'primary', loading: S.admin.saving, disabled: S.admin.saving }) + '</div>');
  };
  modals['ai'] = function () {
    var id = (S.modal || '').split(':')[1];
    var ins = S.db.inspections.find(function (i) { return i.id === id; });
    if (!ins) return U.modal('m-ai', L('Inspection', 'การตรวจสอบ'), '<p>—</p>', U.btn({ label: L('Close', 'ปิด'), act: 'modal-close', variant: 'primary' }));
    var zoomed = S.admin.aiZoom;
    return U.modal('m-ai', ins.id + ' — ' + L(ins.label.en, ins.label.th),
      '<div class="inspect-stage" style="aspect-ratio:4/3;' + (zoomed ? 'transform:scale(1.35);transform-origin:center' : '') + '">' +
      '<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 45%, #24443F, #0F172A)"></div>' +
      '<div style="position:absolute;width:52%;left:24%;top:22%">' + G.illo.package({}) + '</div>' +
      (S.demo.boxes ? '<div style="position:absolute;left:22%;top:18%;width:56%;height:64%;border:3px solid #22D3EE"></div>' : '') +
      '</div>' +
      U.kv([
        [L('Result', 'ผล'), U.st(ins.result)],
        [L('Model score', 'คะแนนโมเดล'), '<span class="num">' + ins.conf.toFixed(2) + '</span>'],
        [L('Latency', 'หน่วงเวลา'), '<span class="num">' + ins.ms + ' ms</span>'],
        [L('Model', 'โมเดล'), '<span class="num">' + esc(C.CFG.model) + '</span>'],
        [L('Captured', 'ถ่ายเมื่อ'), C.fmtDateTime(ins.at)]
      ]) +
      '<p class="caption">' + esc(L('Score is not correctness; correctness needs ground truth.', 'คะแนนไม่ใช่ความถูกต้อง ความถูกต้องต้องมีข้อมูลจริงเทียบ')) + '</p>' +
      '<div class="btn-row">' +
      U.btn({ label: zoomed ? L('Reset zoom', 'รีเซ็ตซูม') : L('Zoom', 'ซูม'), act: 'admin-ai-zoom', variant: 'outline', size: 'sm', icon: 'eye' }) +
      U.btn({ label: L('Bounding boxes', 'กรอบตรวจจับ'), act: 'noop', variant: 'outline', size: 'sm', disabled: !S.demo.boxes, reason: S.demo.boxes ? null : L('Model output has no coordinates', 'ผลโมเดลไม่มีพิกัด') }) +
      '</div>',
      U.btn({ label: L('Close', 'ปิด'), act: 'modal-close', variant: 'primary' }));
  };
  acts['admin-ai-zoom'] = function () { g(); S.admin.aiZoom = !S.admin.aiZoom; C.render(); };

})();
