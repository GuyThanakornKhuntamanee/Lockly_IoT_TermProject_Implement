/* Lockly UI kit — shared components used by every shell (buttons, states, tickets,
   keypad, banners, modals, prototype-simulation affordances). */
(function () {
  'use strict';
  var C = window.LocklyCore, G = window.LocklyG;
  var esc = C.esc, L = C.L, I = G.I;

  function btn(o) {
    var cls = 'btn btn-' + (o.variant || 'outline') + (o.size ? ' btn-' + o.size : '') + (o.block ? ' btn-block' : '') + (o.cls ? ' ' + o.cls : '');
    var dis = o.disabled ? ' disabled' : '';
    var aria = o.reason ? ' aria-disabled="true" title="' + esc(o.reason) + '"' : '';
    var loading = o.loading ? ' is-loading' : '';
    return '<button type="button" class="' + cls + loading + '" data-act="' + esc(o.act || 'noop') + '"' +
      (o.val != null ? ' data-val="' + esc(String(o.val)) + '"' : '') + dis + aria + ' data-fk="' + esc(o.fk || o.act || 'b') + '">' +
      (o.icon ? I(o.icon) : '') + (o.loading ? '<span class="ring" style="width:20px;height:20px;border-width:3px"></span>' : '') +
      '<span>' + (o.label || '') + '</span></button>';
  }

  function tabs(items, active, act) {
    return '<div class="tabs" role="tablist">' + items.map(function (it) {
      return '<button type="button" role="tab" aria-selected="' + (it.id === active) + '" data-act="' + act + '" data-val="' + esc(it.id) + '" data-fk="tab-' + esc(it.id) + '">' +
        esc(it.label) + (it.badge != null ? ' <span class="count-badge">' + it.badge + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }

  var STATUS = {
    /* storage */
    available: ['ok', 'Available', 'พร้อมใช้งาน'], reserved: ['info', 'Reserved', 'จองแล้ว'],
    occupied: ['brand', 'Occupied', 'มีสิ่งของ'], retrieving: ['info', 'Retrieving', 'กำลังรับคืน'],
    maintenance: ['warn', 'Maintenance', 'ปิดปรับปรุง'], unavailable: ['danger', 'Unavailable', 'ใช้งานไม่ได้'],
    unknown: ['danger', 'Unknown', 'ไม่ทราบสถานะ'], 'not-installed': ['neutral', 'Not installed', 'ยังไม่ติดตั้ง'],
    /* payment */
    unpaid: ['warn', 'Unpaid', 'ยังไม่ชำระ'], pending: ['info', 'Pending', 'กำลังดำเนินการ'],
    paid: ['ok', 'Paid (simulated)', 'ชำระแล้ว (จำลอง)'], failed: ['danger', 'Failed', 'ล้มเหลว'],
    expired: ['neutral', 'Expired', 'หมดอายุ'],
    /* inspection */
    approved: ['ok', 'Approved', 'ผ่าน'], rejected: ['danger', 'Rejected', 'ไม่ผ่าน'],
    inconclusive: ['warn', 'Inconclusive', 'ไม่แน่ชัด'], error: ['danger', 'Error', 'ข้อผิดพลาด'],
    /* claim */
    unclaimed: ['warn', 'Unclaimed', 'ยังไม่ได้รับสิทธิ์'], claimed: ['ok', 'Claimed', 'รับสิทธิ์แล้ว'],
    /* device */
    online: ['ok', 'Online', 'ออนไลน์'], stale: ['warn', 'Stale', 'ข้อมูลเก่า'],
    offline: ['danger', 'Offline', 'ออฟไลน์'],
    /* command */
    requested: ['info', 'Requested', 'ส่งคำสั่ง'], acknowledged: ['ok', 'Acknowledged', 'ยืนยันรับคำสั่ง'],
    timedout: ['danger', 'Timeout', 'หมดเวลา'], /* ack ≠ door state */
    /* incident */
    open: ['danger', 'Open', 'เปิด'], acknowledged_i: ['info', 'Acknowledged', 'รับทราบ'],
    investigating: ['warn', 'Investigating', 'กำลังตรวจสอบ'], resolved: ['ok', 'Resolved', 'ปิดแล้ว'],
    /* recovery */
    pending_r: ['warn', 'Pending', 'รอดำเนินการ'], approved_r: ['ok', 'Approved', 'อนุมัติ'],
    rejected_r: ['danger', 'Rejected', 'ปฏิเสธ'], active: ['ok', 'Active', 'ใช้งาน'],
    revoked: ['neutral', 'Revoked', 'เพิกถอน'], completed: ['ok', 'Completed', 'เสร็จสิ้น'],
    cancelled: ['neutral', 'Cancelled', 'ยกเลิก'], exception: ['danger', 'Exception', 'ข้อยกเว้น'],
    active_s: ['brand', 'Active', 'ฝากอยู่'], none: ['neutral', '—', '—']
  };
  function st(key) {
    var s = STATUS[key] || ['neutral', key, key];
    var chip = s[0] === 'neutral' ? 'chip' : 'chip chip-' + s[0];
    return '<span class="' + chip + '"><span class="dot"></span>' + esc(L(s[1], s[2])) + '</span>';
  }
  function stText(key) {
    var s = STATUS[key] || ['neutral', key, key];
    return L(s[1], s[2]);
  }

  function banner(o) {
    var icon = o.icon || (o.kind === 'danger' ? 'alert' : o.kind === 'warn' ? 'alert' : o.kind === 'ok' ? 'check' : 'info');
    return '<div class="banner banner-' + (o.kind || 'info') + '" role="' + (o.kind === 'danger' ? 'alert' : 'status') + '">' + I(icon) +
      '<div class="banner-text">' + (o.title ? '<strong>' + esc(o.title) + '</strong>' : '') +
      (o.text ? '<span>' + o.text + '</span>' : '') + '</div></div>';
  }

  function empty(o) {
    return '<div class="empty">' + I(o.icon || 'inbox') +
      '<div><div class="h3">' + esc(o.title) + '</div>' +
      (o.text ? '<p class="small">' + esc(o.text) + '</p>' : '') + '</div>' +
      (o.action || '') + '</div>';
  }

  function skeleton(h) { return '<div class="skeleton" style="height:' + (h || 16) + 'px"></div>'; }

  function kv(rows) {
    return '<dl class="kv">' + rows.map(function (r) {
      return '<dt>' + esc(r[0]) + '</dt><dd>' + r[1] + '</dd>';
    }).join('') + '</dl>';
  }

  function stepper(items, cur) {
    var out = '<div class="stepper" aria-label="progress">';
    items.forEach(function (it, i) {
      var state = i < cur ? 'is-done' : i === cur ? 'is-current' : '';
      if (i > 0) out += '<span class="step-line' + (i <= cur ? ' is-done' : '') + '"></span>';
      out += '<span class="step ' + state + '"><span class="step-dot">' + (i < cur ? '✓' : (i + 1)) + '</span>' +
        '<span class="step-label">' + esc(it) + '</span></span>';
    });
    return out + '</div>';
  }

  function pinDots(len, filled, err) {
    var out = '<div class="pin-dots' + (err ? ' is-error' : '') + '" aria-hidden="true">';
    for (var i = 0; i < len; i++) out += '<span class="pin-dot' + (i < filled ? ' is-filled' : '') + '"></span>';
    return out + '</div>';
  }

  function keypad(act, opts) {
    opts = opts || {};
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
    var out = '<div class="keypad" role="group" aria-label="' + esc(L('Numeric keypad', 'แผ่นปุ่มตัวเลข')) + '">';
    keys.forEach(function (k) {
      out += '<button type="button" data-act="' + act + '" data-val="' + k + '" data-fk="key' + k + '" aria-label="' + k + '">' + k + '</button>';
    });
    if (opts.del) out += '<button type="button" class="key-util" data-act="' + act + '" data-val="del" data-fk="keydel">' + esc(L('Delete', 'ลบ')) + '</button>';
    else out += '<span aria-hidden="true"></span>';
    out += '<button type="button" data-act="' + act + '" data-val="0" data-fk="key0" aria-label="0">0</button>';
    if (opts.clear) out += '<button type="button" class="key-util" data-act="' + act + '" data-val="clear" data-fk="keyclr">' + esc(L('Clear', 'ล้าง')) + '</button>';
    else if (opts.del) out += '<span aria-hidden="true"></span>';
    return out + '</div>';
  }

  function qr(text, o) {
    o = o || {};
    return '<div class="qr-frame">' + window.LocklyQR.svg(text, { label: o.label || 'QR code' }) + '</div>';
  }

  function protoBar(items, note) {
    return '<div class="proto-bar" role="group" aria-label="' + esc(L('Prototype simulation controls', 'ตัวควบคุมจำลองต้นแบบ')) + '">' +
      '<span class="proto-tag">' + esc(L('Prototype', 'ต้นแบบ')) + '</span>' +
      '<span class="caption">' + esc(note || L('Simulated step — no hardware is contacted', 'จำลองขั้นตอน — ไม่ได้เชื่อมฮาร์ดแวร์จริง')) + '</span>' +
      '<span class="grow"></span>' +
      items.map(function (it) {
        return btn({ label: it.label, act: it.act, val: it.val, variant: it.variant || 'outline', size: 'sm', icon: it.icon });
      }).join('') + '</div>';
  }

  function toggle(o) {
    return '<label class="switch"><input type="checkbox" data-bind="' + esc(o.bind) + '"' + (o.checked ? ' checked' : '') +
      ' data-fk="sw-' + esc(o.bind) + '"><span class="track"></span><span class="small">' + esc(o.label) + '</span></label>';
  }

  function sel(o) {
    return '<div class="field"><label for="sel-' + esc(o.bind) + '">' + esc(o.label) + '</label>' +
      '<select class="select" id="sel-' + esc(o.bind) + '" data-bind="' + esc(o.bind) + '" data-fk="sel-' + esc(o.bind) + '">' +
      o.options.map(function (op) {
        return '<option value="' + esc(op[0]) + '"' + (String(o.value) === String(op[0]) ? ' selected' : '') + '>' + esc(op[1]) + '</option>';
      }).join('') + '</select>' +
      (o.help ? '<span class="help">' + esc(o.help) + '</span>' : '') + '</div>';
  }

  function field(o) {
    return '<div class="field"><label for="f-' + esc(o.bind) + '">' + esc(o.label) +
      (o.required ? ' <span class="req" aria-hidden="true">*</span>' : '') + '</label>' +
      '<input class="input" id="f-' + esc(o.bind) + '" type="' + (o.type || 'text') + '" data-bind="' + esc(o.bind) + '"' +
      (o.value != null ? ' value="' + esc(o.value) + '"' : '') + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') +
      (o.invalid ? ' aria-invalid="true"' : '') + (o.readonly ? ' readonly aria-readonly="true"' : '') + (o.fk === false ? '' : ' data-fk="f-' + esc(o.bind) + '"') + '>' +
      (o.help ? '<span class="help">' + esc(o.help) + '</span>' : '') +
      (o.err ? '<span class="err">' + I('alert') + esc(o.err) + '</span>' : '') + '</div>';
  }

  /* storage ticket shared by kiosk review, mobile details, admin inspector */
  function ticket(o) {
    var tx = o.tx;
    var item = C.itemPair(tx.item);
    var fee = o.fee || tx.fee;
    return '<div class="ticket">' +
      '<div class="ticket-head"><div><div class="caps">' + esc(L('Storage ticket', 'ตั๋วการฝาก')) + '</div>' +
      '<div class="strong" style="font-size:18px">' + esc(tx.id) + '</div></div>' + (o.badge || '') + '</div>' +
      '<div class="ticket-body">' +
      '<div class="record-top"><div class="record-thumb">' + I('package') + '</div>' +
      '<div class="od-fill"><div class="strong">' + esc(L(item.en, item.th)) + '</div>' +
      '<div class="small">' + esc(L('Locker', 'ตู้')) + ' ' + esc(tx.locker) + ' · ' + esc(C.fmtKg(tx.weight)) + '</div></div></div>' +
      kv([
        [L('Deposited', 'ฝากเมื่อ'), C.fmtDateTime(tx.depositedAt)],
        [L('Billing starts', 'เริ่มคิดค่าบริการ'), esc(L('after secure deposit', 'หลังฝากสำเร็จ'))],
        fee ? [L('Fee terms', 'เงื่อนไขค่าบริการ'),
          esc(C.fmtMoney(fee.base) + ' + ' + C.fmtKg(fee.kg) + ' × ' + fee.hours + ' h × ' + C.fmtMoney(fee.rate) + '/kg/h')] : [L('Fee', 'ค่าบริการ'), '—'],
        [L('Estimated total', 'ประมาณการรวม'), '<span class="num">' + esc(fee ? C.fmtMoney(fee.total) : '—') + '</span>']
      ]) + '</div>' +
      (o.foot ? '<div class="ticket-foot">' + o.foot + '</div>' : '') + '</div>';
  }

  function receiptBody(tx) {
    var item = C.itemPair(tx.item);
    var f = tx.fee;
    var durMs = (tx.retrievedAt || tx.billingEnd || C.vnow()) - tx.depositedAt;
    return '<div class="ticket"><div class="ticket-head"><div><div class="caps">' +
      esc(L('Digital receipt', 'ใบเสร็จรูปแบบดิจิทัล')) + '</div><div class="strong" style="font-size:18px">' + esc(tx.id) + '</div></div>' +
      '<span class="chip chip-ok"><span class="dot"></span>' + esc(L('Simulated payment', 'ชำระเงินจำลอง')) + '</span></div>' +
      '<div class="ticket-body">' +
      kv([
        [L('Item', 'สิ่งของ'), esc(L(item.en, item.th))],
        [L('Locker', 'ตู้'), esc(tx.locker)],
        [L('Recorded weight', 'น้ำหนักที่บันทึก'), '<span class="num">' + esc(C.fmtKg(tx.weight)) + '</span>'],
        [L('Deposited', 'ฝากเมื่อ'), C.fmtDateTime(tx.depositedAt)],
        [L('Billing ended', 'สิ้นสุดคิดค่า'), tx.billingEnd ? C.fmtDateTime(tx.billingEnd) : '—'],
        [L('Retrieved', 'รับคืนเมื่อ'), tx.retrievedAt ? C.fmtDateTime(tx.retrievedAt) : '—'],
        [L('Duration', 'ระยะเวลา'), '<span class="num">' + esc(C.fmtDur(durMs)) + '</span>']
      ]) +
      '<div class="ticket-perf"></div>' +
      kv([
        [L('Base fee', 'ค่าฐาน'), '<span class="num">' + esc(C.fmtMoney(f.base)) + '</span>'],
        [L('Storage fee', 'ค่าจัดเก็บ'), '<span class="num">' + esc(C.fmtKg(f.kg != null ? f.kg : tx.weight) + ' × ' + f.hours + ' h × ' + C.fmtMoney(f.rate)) + '</span>'],
        [L('Total paid (simulated)', 'รวมที่ชำระ (จำลอง)'), '<span class="strong num" style="font-size:20px">' + esc(C.fmtMoney(f.total)) + '</span>']
      ]) + '</div>' +
      '<div class="ticket-foot"><span class="caption">' + esc(L('Not bank transfer evidence', 'ไม่ใช่หลักฐานการโอนเงิน')) + '</span>' +
      '<span class="caption num">' + esc(C.fmtDateTime(tx.retrievedAt || tx.billingEnd || C.vnow())) + '</span></div></div>';
  }

  function kpi(o) {
    return '<div class="kpi"><div class="kpi-label">' + esc(o.label) + '</div>' +
      '<div class="kpi-val">' + o.value + '</div>' +
      (o.sub ? '<div class="kpi-sub">' + o.sub + '</div>' : '') + '</div>';
  }

  function sensorCard(o) {
    var freshIcon = o.fresh === 'offline' ? 'wifiOff' : o.fresh === 'stale' ? 'clock' : 'activity';
    return '<div class="sensor-card"><div class="row" style="display:flex;justify-content:space-between;gap:8px">' +
      '<span class="small strong">' + esc(o.label) + '</span>' + I(freshIcon, 'muted') + '</div>' +
      '<div class="s-val num">' + o.value + '</div>' +
      '<div class="s-fresh">' + I('clock') + '<span>' + o.freshNote + '</span></div>' +
      (o.spark || '') + '</div>';
  }

  function modal(id, title, body, actions) {
    /* returns modal CONTENT only — the single host <dialog> is supplied by the app shell */
    return '<div class="modal-card"><h2 class="h3" id="' + esc(id) + '-t">' + esc(title) + '</h2>' +
      '<div class="od-stack">' + body + '</div>' +
      '<div class="modal-actions">' + actions + '</div></div>';
  }

  function progressLine() { return '<span class="ring" aria-hidden="true"></span>'; }

  window.LocklyUI = {
    btn: btn, tabs: tabs, st: st, stText: stText, banner: banner, empty: empty,
    skeleton: skeleton, kv: kv, stepper: stepper, pinDots: pinDots, keypad: keypad,
    qr: qr, protoBar: protoBar, toggle: toggle, sel: sel, field: field,
    ticket: ticket, receiptBody: receiptBody, kpi: kpi, sensorCard: sensorCard,
    modal: modal, progressLine: progressLine
  };
})();
