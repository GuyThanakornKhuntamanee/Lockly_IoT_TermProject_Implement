/* Lockly mobile companion (20–25) + supporting phone links (26–29). */
(function () {
  'use strict';
  var C = window.LocklyCore, U = window.LocklyUI, G = window.LocklyG;
  var esc = C.esc, L = C.L, I = G.I, illo = G.illo;
  var S, screens = window.LocklyScreens = window.LocklyScreens || {};
  var modals = window.LocklyModals = window.LocklyModals || {};
  var acts = window.LocklyActs = window.LocklyActs || {};
  function g() { S = C.getState(); return S; }
  function owner() { return C.ownerStorage(); }
  function shared() { return !!(S.mobile && S.mobile.shared); }

  function ownerNav(active) {
    return '<nav class="m-bottom-nav" aria-label="' + esc(L('Owner navigation', 'เมนูเจ้าของ')) + '">' +
      '<button type="button" data-act="m-go" data-val="20" data-fk="nv20" aria-current="' + (active === 'storage') + '">' +
      I('box') + '<span>' + esc(L('Storage', 'รายการฝาก')) + '</span></button>' +
      '<button type="button" data-act="m-go" data-val="24" data-fk="nv24" aria-current="' + (active === 'history') + '">' +
      I('history') + '<span>' + esc(L('History', 'ประวัติ')) + '</span></button></nav>';
  }

  /* ============ 20 My Storage ============ */
  screens['20'] = {
    chrome: 'mobile', nav: 'storage', title: ['My Storage', 'รายการฝากของฉัน'],
    main: function () {
      g();
      var tx = owner();
      if (!tx) {
        var anyActive = C.activeTx();
        return '<div class="m-main reveal">' +
          U.empty({
            icon: 'box',
            title: L('No storage yet', 'ยังไม่มีรายการฝาก'),
            text: anyActive && S.demo.claim !== 'claimed'
              ? L('This locker has an active deposit that is not claimed yet.', 'ตู้นี้มีการฝากที่ยังไม่ได้รับสิทธิ์')
              : L('Deposit an item at the kiosk to see it here.', 'ฝากของที่ตู้เพื่อดูรายการที่นี่'),
            action: U.btn({ label: L('Recover access', 'กู้คืนสิทธิ์'), act: 'm-recover', variant: 'outline', icon: 'life' })
          }) +
          '<div class="well card-tight center small">' + esc(L('Pickup QR requires an active, claimed storage.', 'QR รับของต้องมีการฝากที่ยืนยันสิทธิ์แล้ว')) + '</div></div>';
      }
      var hours = C.hoursBetween(tx.depositedAt, C.vnow());
      var est = C.feeFor(tx.weight, hours);
      var fresh = S.demo.fresh;
      return '<div class="m-main reveal od-stack" style="--od-gap:16px">' +
        (shared() ? U.banner({ kind: 'info', title: L('Shared access', 'การเข้าถึงแบบแชร์'), text: esc(L('Owner controls are hidden in shared view.', 'ซ่อนส่วนควบคุมของเจ้าของในมุมมองแชร์')) }) : '') +
        '<div class="m-hero">' + illo.action({ mode: 'deposit', idle: true }) + '</div>' +
        '<div class="card od-stack" style="--od-gap:12px">' +
        '<div class="od-row" style="justify-content:space-between">' +
        '<div class="od-stat"><span class="elapsed num" data-live="elapsed" data-from="' + tx.depositedAt + '">' + esc(C.fmtDur(C.vnow() - tx.depositedAt)) + '</span>' +
        '<span class="small">' + esc(L('elapsed · estimated fee', 'ที่ผ่านมา · ค่าโดยประมาณ')) + '</span></div>' +
        '<div class="od-stat" style="text-align:right"><span class="elapsed num" style="color:var(--brand-ink)">' + esc(C.fmtMoney(est.total)) + '</span>' +
        '<span class="small">' + esc(L('estimated now', 'ประมาณการตอนนี้')) + '</span></div></div>' +
        '<div class="record-top"><div class="record-thumb">' + I('package') + '</div>' +
        '<div class="od-fill"><div class="strong">' + esc(C.itemName(tx.item)) + '</div>' +
        '<div class="small">' + esc(tx.id + ' · Locker ' + tx.locker) + '</div></div>' + U.st('active_s') + '</div>' +
        '<div class="pill-row">' + U.st(tx.payment) + U.st(fresh === 'fresh' ? 'online' : fresh) +
        (shared() ? '<span class="chip">' + esc(L('Shared with you', 'แชร์มาให้คุณ')) + '</span>' : '<span class="chip chip-brand"><span class="dot"></span>' + esc(L('Owner', 'เจ้าของ')) + '</span>') + '</div>' +
        '</div>' +
        (S.demo.net === 'offline' ? U.banner({ kind: 'warn', title: L('Offline', 'ออฟไลน์'), text: esc(L('Showing last known values with freshness stamps.', 'แสดงค่าล่าสุดพร้อมเวลาอัปเดต')) }) : '') +
        '<div class="btn-row">' +
        U.btn({ label: L('Show Pickup QR', 'แสดง QR รับของ'), act: 'm-go', val: '22', variant: 'primary', size: 'lg', icon: 'qrcode', block: true }) +
        '</div>' +
        '<div class="btn-row">' +
        U.btn({ label: L('Open payment', 'เปิดชำระเงิน'), act: 'm-scan-pay', variant: 'outline', size: 'lg', icon: 'scan', block: true }) +
        '</div>' +
        '<div class="btn-row">' +
        U.btn({ label: L('Details', 'รายละเอียด'), act: 'm-go', val: '21', variant: 'outline', icon: 'eye', block: true }) +
        (shared() ? '' : U.btn({ label: L('Share access', 'แชร์สิทธิ์'), act: 'm-go', val: '23', variant: 'outline', icon: 'share', block: true })) +
        '</div>' +
        (shared() ? '' : '<div class="center"><button type="button" class="btn btn-ghost btn-sm" data-act="m-recover" data-fk="rec-link">' + I('life') + esc(L('Recover access', 'กู้คืนสิทธิ์')) + '</button></div>') +
        '</div>';
    }
  };

  /* ============ 21 Storage details ============ */
  screens['21'] = {
    chrome: 'mobile', nav: 'storage', back: '20', title: ['Storage details', 'รายละเอียดการฝาก'],
    main: function () {
      g();
      var tx = owner() || C.activeTx();
      if (!tx) return '<div class="m-main">' + U.empty({ icon: 'box', title: L('No storage', 'ไม่มีการฝาก') }) + '</div>';
      var insp = S.db.inspections.find(function (i) { return i.tx === tx.id; }) || S.db.inspections[0];
      var hours = C.hoursBetween(tx.depositedAt, C.vnow());
      var est = C.feeFor(tx.weight, hours);
      var sen = C.sensors();
      var freshNote = sen.fresh === 'offline' ? L('Unavailable', 'ไม่พร้อมใช้งาน') : sen.fresh === 'stale' ? L('Last update 94 s ago', 'อัปเดตล่าสุด 94 วินาทีที่แล้ว') : L('Updated now', 'อัปเดตล่าสุดแล้ว');
      var timeline = [
        [L('Inspected & approved', 'ตรวจสอบและผ่าน'), C.fmtTime(tx.depositedAt - 120000), 'is-ok'],
        [L('Deposited & secured', 'ฝากและปิดล็อกสำเร็จ'), C.fmtTime(tx.depositedAt), 'is-ok'],
        tx.payment === 'paid' ? [L('Payment (simulated)', 'ชำระ (จำลอง)'), C.fmtTime(tx.paidAt || tx.depositedAt), 'is-ok'] : [L('Payment pending', 'รอชำระเงิน'), '—', 'is-warn'],
        tx.retrievedAt ? [L('Retrieved', 'รับคืนแล้ว'), C.fmtTime(tx.retrievedAt), 'is-ok'] : [L('Still in locker', 'ยังอยู่ในตู้'), '—', '']
      ];
      return '<div class="m-main has-bar reveal od-stack" style="--od-gap:16px">' +
        '<div class="od-row" style="justify-content:space-between"><h1 class="h2">' + esc(L('Storage Passport', 'พาสปอร์ตการฝาก')) + '</h1>' + U.st(tx.storage) + '</div>' +
        '<div class="card od-stack" style="--od-gap:12px">' +
        '<div class="record-top"><div class="record-thumb" style="width:96px;height:96px">' + illo.package({}) + '</div>' +
        '<div class="od-fill"><div class="strong">' + esc(C.itemName(tx.item)) + '</div>' +
        '<div class="small num">' + esc(tx.id) + '</div>' +
        '<div class="pill-row" style="margin-top:6px">' + U.st(tx.inspection) + '</div></div></div>' +
        '<div class="small muted">' + esc(L('AI: no prohibited item detected in the captured image', 'AI: ไม่พบสิ่งของต้องห้ามในรูปที่ถ่าย')) + '</div>' +
        U.kv([
          [L('Recorded weight', 'น้ำหนักที่บันทึก'), '<span class="num">' + esc(C.fmtKg(tx.weight)) + '</span>'],
          [L('Deposited', 'ฝากเมื่อ'), C.fmtDateTime(tx.depositedAt)],
          [L('Elapsed', 'เวลาที่ผ่านมา'), '<span class="num" data-live="elapsed" data-from="' + tx.depositedAt + '">' + esc(C.fmtDur(C.vnow() - tx.depositedAt)) + '</span>'],
          [L('Estimated fee', 'ค่าโดยประมาณ'), '<span class="num">' + esc(C.fmtMoney(est.total)) + '</span>']
        ]) + '</div>' +
        '<div class="card od-stack" style="--od-gap:10px">' +
        '<div class="caps">' + esc(L('Live monitoring', 'ติดตามแบบสด')) + '</div>' +
        U.kv([
          [L('Temperature', 'อุณหภูมิ'), '<span class="num" data-live="temp">' + (sen.temp == null ? '—' : sen.temp.toFixed(1) + '°C') + '</span>'],
          [L('Item presence', 'การมีสิ่งของ'), esc(sen.ultra || '—')],
          [L('Freshness', 'ความสดของข้อมูล'), esc(freshNote)]
        ]) +
        '<p class="caption">' + esc(L('Illustrative readings — no raw IMU/MQTT logs or personal data.', 'ค่าเพื่อการสาธิต — ไม่แสดงล็อก IMU/MQTT หรือข้อมูลส่วนตัว')) + '</p></div>' +
        '<div class="card od-stack" style="--od-gap:10px">' +
        '<div class="caps">' + esc(L('Billing breakdown', 'รายละเอียดค่าบริการ')) + '</div>' +
        U.kv([
          [L('Base fee', 'ค่าฐาน'), '<span class="num">' + esc(C.fmtMoney(Number(C.cfg().base) || C.CFG.base)) + '</span>'],
          [L('Rate', 'อัตรา'), '<span class="num">' + esc(C.fmtMoney(Number(C.cfg().rate) || C.CFG.rate) + '/kg/h') + '</span>'],
          [L('Pricing snapshot', 'อัตราที่บันทึก'), esc(L('immutable for this storage', 'คงที่สำหรับการฝากนี้'))]
        ]) + '</div>' +
        '<div class="card od-stack" style="--od-gap:10px"><div class="caps">' + esc(L('Timeline', 'ไทม์ไลน์')) + '</div>' +
        '<div class="timeline">' + timeline.map(function (t) {
          return '<div class="tl-item ' + t[2] + '"><span class="tl-dot">' + I('check') + '</span>' +
            '<div class="tl-body"><span class="strong small">' + esc(t[0]) + '</span><span class="caption num">' + esc(t[1]) + '</span></div></div>';
        }).join('') + '</div></div>' +
        (shared() ? '' : '<div class="btn-row">' +
          U.btn({ label: L('Transfer owner access', 'โอนสิทธิ์เจ้าของ'), act: 'm-transfer', variant: 'outline', icon: 'key', block: true }) + '</div>') +
        '</div>' +
        '<div class="m-sticky-bar">' +
        U.btn({ label: L('Pickup QR', 'QR รับของ'), act: 'm-go', val: '22', variant: 'primary', icon: 'qrcode' }) +
        (shared() ? '' : U.btn({ label: L('Share', 'แชร์'), act: 'm-go', val: '23', variant: 'outline', icon: 'share' })) +
        '</div>';
    }
  };

  /* ============ 22 Pickup QR pass ============ */
  screens['22'] = {
    chrome: 'mobile', nav: 'storage', back: '21', title: ['Pickup QR pass', 'บัตร QR รับของ'],
    main: function () {
      g();
      var tx = owner() || C.activeTx();
      if (!tx) return '<div class="m-main">' + U.empty({ icon: 'qrcode', title: L('No active storage', 'ไม่มีการฝากที่ใช้งาน'), text: L('Claim a deposit first', 'รับสิทธิ์การฝากก่อน') }) + '</div>';
      var liveQr = !!(window.LocklyLive && window.LocklyLive.active);
      var ttl = liveQr ? window.LocklyLive.pickupTtl : C.CFG.pickupTtl;
      // Opening the pass always shows a valid QR: a timestamp left over from an
      // earlier visit starts a new display period instead of "QR expired".
      if (!S.mobile.qrAt || C.vnow() - S.mobile.qrAt > ttl) S.mobile.qrAt = C.vnow();
      var revoked = !tx.pickup || tx.storage !== 'active';
      var pay = tx.payment === 'paid' ? 'paid' : S.demo.pay;
      var token = tx.pickup || 'PK-revoked';
      var url = (liveQr ? window.LocklyLive.pickupUrl('https://lockly.demo/p/' + token) : 'https://lockly.demo/p/' + token);
      if (liveQr && url && window.LocklyLive.pickupIssuedAt()) S.mobile.qrAt = window.LocklyLive.pickupIssuedAt();
      var age = C.vnow() - S.mobile.qrAt;
      var expired = !liveQr && age > ttl;   // live: rotated automatically, never shown expired
      var state = revoked ? 'revoked' : expired ? 'expired' : S.demo.net === 'offline' ? 'offline' : 'ready';
      return '<div class="m-main has-bar reveal od-stack" style="--od-gap:16px">' +
        '<div class="od-row" style="justify-content:space-between"><h1 class="h2">' + esc(L('Pickup pass', 'บัตรรับของ')) + '</h1>' +
        (state === 'ready' ? U.st('active') : state === 'revoked' ? U.st('revoked') : state === 'expired' ? U.st('expired') : '<span class="chip chip-warn"><span class="dot"></span>' + esc(L('Offline', 'ออฟไลน์')) + '</span>') + '</div>' +
        '<div class="pass">' +
        '<div class="pass-head"><div><div class="caps">' + esc(L('Lockly pickup', 'Lockly รับของ')) + '</div>' +
        '<div class="strong">' + esc(tx.id + ' · ' + L('Locker', 'ตู้') + ' ' + tx.locker) + '</div></div>' + I('qrcode') + '</div>' +
        '<div class="pass-body">' +
        (state === 'ready'
          ? (url ? '<div class="qr-frame" style="padding:18px">' + window.LocklyQR.svg(url, { label: L('Pickup QR', 'QR รับของ'), ecc: 'L' }) + '</div>' : '<div class="small" style="padding:48px 12px">' + esc(L('Loading your pickup QR…', 'กำลังโหลด QR รับของ…')) + '</div>') +
            '<div class="small num" data-live="qr-ttl" data-at="' + S.mobile.qrAt + '">' + esc(L('Refreshes in ', 'รีเฟรชใน ')) + esc(C.fmtCountdown(ttl - age)) + '</div>' +
            '<div class="pill-row" style="justify-content:center">' +
            '<span class="chip">' + esc(L('Scan → PIN → pay → collect', 'สแกน → PIN → ชำระ → รับของ')) + '</span></div>' +
            '<div class="small">' + esc(L('You will also need your 6-digit PIN (not shown here).', 'คุณต้องใช้ PIN 6 หลักด้วย (ไม่แสดงที่นี่)')) + '</div>'
          : state === 'expired'
            ? U.banner({ kind: 'warn', title: L('QR expired', 'QR หมดอายุ'), text: esc(L('Refresh to issue a fresh display token. An already-accepted kiosk session stays valid.', 'รีเฟรชเพื่อออกโทเค็นใหม่ เซสชันที่ตู้รับไว้แล้วยังใช้ได้')) })
            : state === 'revoked'
              ? U.banner({ kind: 'danger', title: L('Pickup no longer valid', 'QR ใช้ไม่ได้แล้ว'), text: esc(L('Credentials were revoked when the storage completed.', 'เพิกถอนข้อมูลรับของเมื่อการฝากเสร็จสิ้น')) })
              : U.banner({ kind: 'warn', title: L('Offline', 'ออฟไลน์'), text: esc(L('Cannot refresh the token while offline. Last valid QR is hidden to avoid misuse.', 'รีเฟรชโทเค็นไม่ได้ขณะออฟไลน์ ซ่อน QR ล่าสุดเพื่อความปลอดภัย')) })) +
        '</div>' +
        '<div class="pass-foot"><span>' + esc(L('Owner pass', 'บัตรเจ้าของ')) + '</span><span class="num">' + esc(C.fmtTime(C.vnow())) + '</span></div></div>' +
        '<div class="btn-row">' +
        U.btn({ label: L('Refresh QR', 'รีเฟรช QR'), act: 'm-qr-refresh', variant: 'outline', icon: 'refresh', disabled: state !== 'ready' && state !== 'expired', block: true }) +
        U.btn({ label: L('Full screen', 'เต็มจอ'), act: 'm-qr-expand', variant: 'outline', icon: 'eye', disabled: state !== 'ready', block: true }) +
        '</div>' +
        '<div class="card tight card-tight"><ol class="steps" style="gap:8px">' +
        ['Scan at kiosk', 'Enter pickup PIN', 'Pay simulated fee', 'Collect item'].map(function (t, i) {
          var th = ['สแกนที่ตู้', 'ใส่ PIN รับของ', 'ชำระค่าจำลอง', 'นำของออก'][i];
          return '<li class="step-row"><span class="st-n">' + (i + 1) + '</span><div class="st-sub">' + esc(L(t, th)) + '</div></li>';
        }).join('') + '</ol></div>' +
        '</div>' +
        '<div class="m-sticky-bar">' +
        U.btn({ label: L('Done', 'เสร็จสิ้น'), act: 'm-go', val: '20', variant: 'primary', block: true }) +
        '</div>';
    }
  };

  /* ============ 23 Share access ============ */
  screens['23'] = {
    chrome: 'mobile', nav: 'storage', back: '20', title: ['Share access', 'แชร์สิทธิ์'],
    main: function () {
      g();
      var tx = owner();
      if (!tx) return '<div class="m-main">' + U.empty({ icon: 'share', title: L('Nothing to share', 'ไม่มีอะไรให้แชร์') }) + '</div>';
      var links = S.db.grants.filter(function (gr) { return gr.storage === tx.id; });
      return '<div class="m-main reveal od-stack" style="--od-gap:16px">' +
        '<div style="max-width:260px;justify-self:center">' + illo.twoPhones() + '</div>' +
        '<h1 class="h2">' + esc(L('Share pickup access', 'แชร์สิทธิ์รับของ')) + '</h1>' +
        '<p class="small">' + esc(L('A friend can open the storage, show pickup QR, pay, and retrieve with your PIN — nothing else.', 'เพื่อนสามารถเปิดดู แสดง QR ชำระ และรับของด้วย PIN ของคุณ — ทำอย่างอื่นไม่ได้')) + '</p>' +
        U.banner({ kind: 'info', text: esc(L('Send the PIN separately — it is never embedded in links or QR codes.', 'ส่ง PIN แยกต่างหาก — ไม่ฝังในลิงก์หรือ QR เด็ดขาด')) }) +
        '<div class="btn-row">' + U.btn({ label: L('Create share link', 'สร้างลิงก์แชร์'), act: 'm-share-open', variant: 'primary', icon: 'plus', block: true }) + '</div>' +
        '<div class="caps">' + esc(L('Active links', 'ลิงก์ที่ใช้งาน')) + '</div>' +
        (links.length ? links.map(function (gr) {
          var chip = gr.status === 'active' ? U.st('active') : gr.status === 'revoked' ? U.st('revoked') : U.st('expired');
          return '<div class="list-card"><div class="lc-top"><div><div class="strong">' + esc(gr.nickname) + '</div>' +
            '<div class="caption num">' + esc(gr.id) + ' · ' + esc(L('expires ', 'หมดอายุ ')) + esc(C.fmtTime(gr.expiresAt)) + '</div></div>' + chip + '</div>' +
            (gr.status === 'active' ? '<div class="btn-row">' +
              U.btn({ label: L('Copy link', 'คัดลอกลิงก์'), act: 'm-share-copy', val: gr.id, variant: 'outline', size: 'sm', icon: 'copy' }) +
              U.btn({ label: L('Open invite (test)', 'เปิดคำเชิญ (ทดสอบ)'), act: 'm-share-test', val: gr.id, variant: 'outline', size: 'sm', icon: 'phone' }) +
              U.btn({ label: L('Revoke', 'เพิกถอน'), act: 'm-share-revoke', val: gr.id, variant: 'danger', size: 'sm', icon: 'x' }) +
              '</div>' : '<div class="caption">' + esc(gr.revokedAt ? L('Revoked — related grants invalidated', 'เพิกถอนแล้ว — สิทธิ์ที่เกี่ยวถูกยกเลิก') : L('Expired', 'หมดอายุ')) + '</div>') +
            '</div>';
        }).join('') : U.empty({ icon: 'link', title: L('No links yet', 'ยังไม่มีลิงก์'), text: L('Create one to share pickup access', 'สร้างลิงก์เพื่อแชร์สิทธิ์รับของ') })) +
        '<div class="card card-tight"><div class="caps">' + esc(L('Permissions', 'สิทธิ์ที่ให้')) + '</div>' +
        '<ul class="od-stack" style="--od-gap:6px;margin-top:8px">' +
        ['View this storage', 'Show pickup QR', 'Pay & retrieve with PIN', 'No owner session / recovery / sharing / history'].map(function (t, i) {
          var th = ['ดูการฝากนี้', 'แสดง QR รับของ', 'ชำระและรับของด้วย PIN', 'ไม่มีเซสชันเจ้าของ / กู้คืน / แชร์ / ประวัติ'][i];
          return '<li class="small">' + I(i === 3 ? 'x' : 'check') + ' ' + esc(L(t, th)) + '</li>';
        }).join('') + '</ul></div>' +
        '</div>';
    }
  };

  /* ============ 24 History ============ */
  screens['24'] = {
    chrome: 'mobile', nav: 'history', title: ['Storage history', 'ประวัติการฝาก'],
    main: function () {
      g();
      if (S.demo.history === 'empty') {
        return '<div class="m-main">' + U.empty({ icon: 'history', title: L('No history yet', 'ยังไม่มีประวัติ'), text: L('Completed deposits will appear here.', 'การฝากที่เสร็จสิ้นจะแสดงที่นี่') }) + '</div>';
      }
      var all = C.completedTx();
      var hf = S.mobile.histFilter || 'all';
      if (hf === 'today') all = all.filter(function (t) { return t.day === 0; });
      else if (hf === 'week') all = all.filter(function (t) { return t.day <= 6; });
      var sort = S.mobile.histSort || 'newest';
      all = all.slice().sort(function (a, b) {
        if (sort === 'oldest') return (a.retrievedAt || 0) - (b.retrievedAt || 0);
        if (sort === 'amount') return (b.fee ? b.fee.total : 0) - (a.fee ? a.fee.total : 0);
        return (b.retrievedAt || 0) - (a.retrievedAt || 0);
      });
      var q = (S.mobile.histQ || '').toLowerCase();
      var list = all.filter(function (t) {
        if (!q) return true;
        var item = C.itemPair(t.item);
        return (t.id + ' ' + t.locker + ' ' + item.en + ' ' + item.th).toLowerCase().indexOf(q) >= 0;
      });
      var totalMs = list.reduce(function (a, t) { return a + ((t.retrievedAt || 0) - t.depositedAt); }, 0);
      var totalFee = list.reduce(function (a, t) { return a + (t.fee ? t.fee.total : 0); }, 0);
      var groups = {};
      list.forEach(function (t) {
        var key = C.fmtDay(t.retrievedAt || t.depositedAt);
        (groups[key] = groups[key] || []).push(t);
      });
      return '<div class="m-main has-nav reveal od-stack" style="--od-gap:16px">' +
        '<div class="m-hero" style="padding:8px 0">' + illo.receipt() + '</div>' +
        '<div class="grid-3" style="gap:8px">' +
        U.kpi({ label: L('Completed', 'เสร็จสิ้น'), value: '<span class="num">' + list.length + '</span>' }) +
        U.kpi({ label: L('Total time', 'เวลาทั้งหมด'), value: '<span class="num" style="font-size:20px">' + esc(C.fmtDur(totalMs)) + '</span>' }) +
        U.kpi({ label: L('Demo fees', 'ค่าสาธิต'), value: '<span class="num" style="font-size:20px">' + esc(C.fmtMoney(totalFee)) + '</span>' }) +
        '</div>' +
        '<div class="search-wrap">' + I('search') +
        '<input class="input search-input" type="search" data-bind="mobile.histQ" data-fk="histq" value="' + esc(S.mobile.histQ || '') +
        '" placeholder="' + esc(L('Search item, locker or ID', 'ค้นหาสิ่งของ ตู้ หรือเลขที่')) + '" aria-label="' + esc(L('Search history', 'ค้นหาประวัติ')) + '"></div>' +
        '<div class="od-row" style="gap:8px;flex-wrap:wrap">' +
        '<div class="pill-row" role="group" aria-label="' + esc(L('Date filter', 'กรองวันที่')) + '">' +
        [['all', L('All time', 'ทั้งหมด')], ['today', L('Today', 'วันนี้')], ['week', L('7 days', '7 วัน')]].map(function (f) {
          var on = hf === f[0];
          return '<button type="button" class="chip" aria-pressed="' + on + '" data-act="m-hist-filter" data-val="' + f[0] + '" data-fk="hf-' + f[0] + '"' +
            (on ? ' style="border-color:var(--brand-ink);color:var(--brand-ink)"' : '') + '>' + esc(f[1]) + '</button>';
        }).join('') + '</div>' +
        '<span class="grow"></span>' +
        U.sel({ bind: 'mobile.histSort', label: L('Sort', 'เรียง'), value: sort, options: [['newest', L('Newest', 'ใหม่สุด')], ['oldest', L('Oldest', 'เก่าสุด')], ['amount', L('Amount', 'ยอดเงิน')]] }) +
        '</div>' +
        (S.demo.net === 'offline' ? U.banner({ kind: 'warn', text: esc(L('Offline — showing cached history.', 'ออฟไลน์ — แสดงประวัติที่เก็บไว้')) }) : '') +
        (list.length ? Object.keys(groups).map(function (day) {
          return '<div class="od-stack" style="--od-gap:8px"><div class="hist-group-title">' + esc(day) + '</div>' +
            groups[day].map(function (t) {
              var item = C.itemPair(t.item);
              return '<button type="button" class="list-card" data-act="m-receipt" data-val="' + esc(t.id) + '" data-fk="hist-' + esc(t.id) + '">' +
                '<div class="lc-top"><div class="record-top"><div class="record-thumb">' + I('package') + '</div>' +
                '<div><div class="strong">' + esc(L(item.en, item.th)) + '</div>' +
                '<div class="caption num">' + esc(t.id + ' · ' + t.locker) + '</div></div></div>' +
                '<div style="text-align:right"><div class="strong num">' + esc(C.fmtMoney(t.fee.total)) + '</div>' +
                '<div class="caption num">' + esc(C.fmtDur((t.retrievedAt || 0) - t.depositedAt)) + '</div></div></div>' +
                '<div class="od-row" style="justify-content:space-between"><span class="caption">' + esc(C.fmtDate(t.retrievedAt || t.depositedAt)) + ' · ' + esc(C.fmtKg(t.weight)) + '</span>' +
                '<span class="small strong" style="color:var(--brand-ink)">' + esc(L('View receipt', 'ดูใบเสร็จ')) + ' ›</span></div></button>';
            }).join('') + '</div>';
        }).join('') : U.empty({ icon: 'search', title: L('No results', 'ไม่พบผลลัพธ์'), text: L('Try a different keyword.', 'ลองคำค้นอื่น') })) +
        '</div>';
    }
  };

  /* ============ 25 Digital receipt ============ */
  screens['25'] = {
    chrome: 'mobile', nav: 'history', back: '24', title: ['Digital receipt', 'ใบเสร็จดิจิทัล'],
    main: function () {
      g();
      var tx = S.db.tx.find(function (t) { return t.id === S.mobile.recId; });
      if (!tx) return '<div class="m-main">' + U.empty({ icon: 'receipt', title: L('No receipt selected', 'ยังไม่เลือกใบเสร็จ') }) + '</div>';
      return '<div class="m-main has-bar reveal od-stack" style="--od-gap:16px">' +
        '<div class="success-check" style="justify-self:center">' + I('check') + '</div>' +
        '<div class="center"><div class="h3">' + esc(L('Payment complete', 'ชำระเงินเรียบร้อย')) + '</div>' +
        '<div class="small muted">' + esc(L('Simulated — not transfer evidence', 'จำลอง — ไม่ใช่หลักฐานการโอน')) + '</div></div>' +
        U.receiptBody(tx) +
        '<div class="btn-row">' +
        U.btn({ label: L('Download (PNG/PDF)', 'ดาวน์โหลด (PNG/PDF)'), act: 'm-receipt-export', variant: 'outline', icon: 'download', block: true }) +
        '</div>' +
        '<div class="caption center">' + esc(L('Export format undecided — button reports support status honestly.', 'รูปแบบไฟล์ยังไม่ระบุ — ปุ่มจะรายงานสถานะตรงไปตรงมา')) + '</div>' +
        '</div>' +
        '<div class="m-sticky-bar">' + U.btn({ label: L('Back to history', 'กลับประวัติ'), act: 'm-go', val: '24', variant: 'primary', block: true }) + '</div>';
    }
  };

  /* ============ 26 Ownership claim ============ */
  screens['26'] = {
    chrome: 'bare', back: '12', backShell: 'kiosk', title: ['Claim ownership', 'รับสิทธิ์ความเป็นเจ้าของ'],
    main: function () {
      g();
      var stt = S.mobile.claimStatus;
      var tx = C.activeTx();
      if (S.demo.net === 'offline' && stt === 'idle') { S.mobile.claimStatus = 'error'; }
      if (S.mobile.claimStatus === 'idle') {
        S.mobile.claimStatus = 'connecting';
        window.setTimeout(function () {
          g();
          if (S.screen !== '26') return;
          if (S.demo.claim === 'expired') { S.mobile.claimStatus = 'expired'; C.render(); return; }
          var t = C.activeTx();
          if (!t) { S.mobile.claimStatus = 'error'; C.render(); return; }
          t.claim = 'claimed';
          S.demo.claim = 'claimed';
          S.mobile.claimStatus = 'success';
          C.render();
          window.setTimeout(function () {
            g();
            if (S.screen === '26' && S.mobile.claimStatus === 'success') { S.mobile.claimStatus = 'idle'; C.go('20'); }
          }, 8000);
        }, 1400);
      }
      if (stt === 'connecting' || S.mobile.claimStatus === 'connecting') {
        return '<div class="m-main center od-stack" style="--od-gap:16px;padding-top:48px">' +
          U.progressLine() + '<div class="strong">' + esc(L('Exchanging claim token…', 'กำลังแลกโทเค็นรับสิทธิ์…')) + '</div>' +
          '<div class="small">' + esc(L('One-time token — no account or PIN prompt', 'โทเค็นครั้งเดียว — ไม่ต้องสมัครบัญชีหรือใส่ PIN')) + '</div></div>';
      }
      if (S.mobile.claimStatus === 'error') {
        return '<div class="m-main od-stack" style="--od-gap:16px"><div style="max-width:220px;justify-self:center">' + illo.shield({}) + '</div>' +
          U.banner({ kind: 'danger', title: L('Cannot claim right now', 'รับสิทธิ์ไม่สำเร็จ'), text: esc(L('Network error — no ownership is granted without server confirmation. Storage stays safe.', 'เครือข่ายขัดข้อง — ไม่มีการมอบสิทธิ์โดยไม่ได้รับยืนยัน การฝากยังปลอดภัย')) }) +
          U.btn({ label: L('Try again', 'ลองใหม่'), act: 'm-claim-retry', variant: 'primary', block: true }) + '</div>';
      }
      if (S.mobile.claimStatus === 'expired') {
        return '<div class="m-main od-stack" style="--od-gap:16px"><div style="max-width:220px;justify-self:center">' + illo.shield({ key: true }) + '</div>' +
          U.banner({ kind: 'warn', title: L('Claim link expired', 'ลิงก์หมดอายุ'), text: esc(L('Reissue needs a verified recovery path — a public regenerate button never grants ownership.', 'การออกใหม่ต้องผ่านช่องทางกู้คืนที่ยืนยันแล้ว — ปุ่มออกใหม่ทั่วไปไม่มอบสิทธิ์')) }) +
          U.btn({ label: L('Open recovery', 'เปิดการกู้คืน'), act: 'm-recover', variant: 'primary', block: true }) + '</div>';
      }
      var code = (tx && tx.recoveryCode) || (window.LocklyLive && window.LocklyLive.active ? '—' : 'LKRC-7K4Q-9M2X');
      return '<div class="m-main center od-stack" style="--od-gap:16px">' +
        '<div class="success-check">' + I('shield') + '</div>' +
        '<div class="h2">' + esc(L('You own this storage', 'คุณเป็นเจ้าของรายการนี้')) + '</div>' +
        '<div style="max-width:240px">' + illo.handoff() + '</div>' +
        (tx ? U.kv([
          [L('Storage', 'การฝาก'), '<span class="num">' + esc(tx.id) + '</span>'],
          [L('Item', 'สิ่งของ'), esc(C.itemName(tx.item))],
          [L('Weight', 'น้ำหนัก'), '<span class="num">' + esc(C.fmtKg(tx.weight)) + '</span>']
        ]) : '') +
        '<div class="card od-stack center" style="--od-gap:8px">' +
        '<div class="caps">' + esc(L('Private recovery code', 'รหัสกู้คืนส่วนตัว')) + '</div>' +
        '<div class="strong num" style="font-size:20px;letter-spacing:.06em">' + esc(code) + '</div>' +
        '<div class="caption">' + esc(L('Shown once on your phone — save it somewhere secure.', 'แสดงครั้งเดียวบนโทรศัพท์ของคุณ — บันทึกไว้ในที่ปลอดภัย')) + '</div></div>' +
        U.banner({ kind: 'info', text: esc(L('Auto-redirect in 8 seconds — take your time to save the code.', 'เปลี่ยนหน้าอัตโนมัติใน 8 วินาที — บันทึกรหัสได้ตามสบาย')) }) +
        U.btn({ label: L('Open My Storage', 'เปิดรายการของฉัน'), act: 'm-claim-done', variant: 'primary', size: 'lg', block: true, icon: 'arrowR' }) +
        '</div>';
    }
  };

  /* ============ 27 Shared invitation ============ */
  screens['27'] = {
    chrome: 'bare', back: '02', backShell: 'kiosk', title: ['Shared access invitation', 'คำเชิญเข้าถึงแบบแชร์'],
    main: function () {
      g();
      var gr = S.db.grants.find(function (x) { return x.status === 'active'; });
      if (S.mobile.invStatus === 'idle') {
        S.mobile.invStatus = 'connecting';
        window.setTimeout(function () {
          g();
          if (S.screen !== '27') return;
          if (S.demo.net === 'offline' || !gr) { S.mobile.invStatus = 'error'; }
          else S.mobile.invStatus = 'ok';
          C.render();
        }, 1200);
      }
      if (S.mobile.invStatus === 'connecting') {
        return '<div class="m-main center od-stack" style="--od-gap:16px;padding-top:48px">' +
          U.progressLine() + '<div class="strong">' + esc(L('Accepting invitation…', 'กำลังยอมรับคำเชิญ…')) + '</div></div>';
      }
      if (S.mobile.invStatus === 'error' || !gr) {
        return '<div class="m-main od-stack" style="--od-gap:16px">' +
          U.banner({ kind: 'danger', title: L('Invitation not valid', 'คำเชิญไม่ถูกต้อง'), text: esc(L('The link is invalid, expired, or revoked. Ask the owner for a new one — shared users cannot self-reissue.', 'ลิงก์ไม่ถูกต้อง หมดอายุ หรือถูกเพิกถอน ขอลิงก์ใหม่จากเจ้าของ — ผู้ใช้แชร์ออกใหม่เองไม่ได้')) }) +
          U.btn({ label: L('Back', 'กลับ'), act: 'm-go-kiosk', val: '02', variant: 'outline', block: true }) + '</div>';
      }
      var tx = C.activeTx();
      var item = tx ? C.itemPair(tx.item) : null;
      return '<div class="m-main center od-stack" style="--od-gap:16px">' +
        '<div style="max-width:240px">' + illo.twoPhones() + '</div>' +
        '<div class="pass" style="text-align:left"><div class="pass-head" style="background:linear-gradient(135deg,#06B6D4,#0891B2)">' +
        '<div><div class="caps">' + esc(L('Shared access', 'การเข้าถึงแบบแชร์')) + '</div>' +
        '<div class="strong">' + esc(gr.nickname) + '</div></div>' + I('share') + '</div>' +
        '<div class="pass-body">' +
        (tx ? U.kv([
          [L('Storage', 'การฝาก'), '<span class="num">' + esc(tx.id) + '</span>'],
          [L('Item', 'สิ่งของ'), esc(L(item.en, item.th))],
          [L('Weight', 'น้ำหนัก'), '<span class="num">' + esc(C.fmtKg(tx.weight)) + '</span>']
        ]) : '') +
        '<div class="small">' + esc(L('Permitted: view, show pickup QR, pay & retrieve with PIN.', 'อนุญาต: ดู แสดง QR ชำระและรับของด้วย PIN')) + '</div>' +
        '<div class="small">' + esc(L('You will need the owner PIN (sent separately).', 'คุณต้องใช้ PIN จากเจ้าของ (ส่งแยกต่างหาก)')) + '</div>' +
        '</div><div class="pass-foot"><span>' + esc(L('No ownership transfer', 'ไม่มีการโอนสิทธิ์')) + '</span><span class="num">' + esc(gr.id) + '</span></div></div>' +
        U.btn({ label: L('Open storage details', 'เปิดรายละเอียด'), act: 'm-inv-accept', variant: 'primary', size: 'lg', block: true, icon: 'arrowR' }) +
        U.banner({ kind: 'info', text: esc(L('Nickname is a label only — it does not verify identity.', 'ชื่อเล่นเป็นเพียงป้ายกำกับ — ไม่ใช่การยืนยันตัวตน')) }) +
        '</div>';
    }
  };

  /* ============ 28 Mock payment ============ */
  screens['28'] = {
    chrome: 'bare', back: '16', backShell: 'kiosk', title: ['Mock payment', 'ชำระเงินจำลอง'],
    main: function () {
      g();
      var tx = C.activeTx();
      if (!tx) return '<div class="m-main">' + U.empty({ icon: 'card', title: L('Nothing to pay', 'ไม่มีรายการให้ชำระ') }) + '</div>';
      if (!S.ret.quoteAt) S.ret.quoteAt = C.vnow();
      var hours = C.hoursBetween(tx.depositedAt, tx.billingEnd || C.vnow());
      var quoted = tx.payment === 'paid' ? tx.fee : C.feeFor(tx.weight, hours);
      var pay = tx.payment === 'paid' ? 'paid' : S.demo.pay;
      return '<div class="m-main has-bar reveal od-stack" style="--od-gap:16px">' +
        '<div style="max-width:220px;justify-self:center">' + illo.phone({}) + '</div>' +
        '<div class="center"><div class="caps">' + esc(L('Amount due', 'ยอดชำระ')) + '</div>' +
        '<div class="h-display num" style="color:var(--brand-ink)">' + esc(C.fmtMoney(quoted.total)) + '</div></div>' +
        U.banner({ kind: 'warn', title: L('Simulated payment — no real money moves', 'ชำระเงินจำลอง — ไม่มีเงินจริง'), text: esc(L('This is a Lockly mock checkout opened from the kiosk QR. Not PromptPay, not a bank.', 'หน้าชำระเงินจำลองจาก QR ที่ตู้ ไม่ใช่ PromptPay หรือธนาคาร')) }) +
        (window.location.protocol === 'file:'
          ? U.banner({ kind: 'info', title: L('Opened directly from a file', 'เปิดจากไฟล์โดยตรง'), text: esc(L('After paying, use “Return to kiosk” — it carries the payment confirmation even without shared storage.', 'หลังชำระเงิน ใช้ปุ่ม “กลับไปที่ตู้” — จะนำการยืนยันการชำระกลับด้วย แม้ไม่มีที่เก็บข้อมูลร่วมกัน')) }) : '') +
        '<div class="card od-stack" style="--od-gap:8px">' +
        '<div class="caps">' + esc(L('Immutable quote', 'ใบเสนอราคาคงที่')) + '</div>' +
        U.kv([
          [L('Base fee', 'ค่าฐาน'), '<span class="num">' + esc(C.fmtMoney(quoted.base)) + '</span>'],
          [L('Storage fee', 'ค่าจัดเก็บ'), '<span class="num">' + esc(quoted.kg + ' kg × ' + quoted.hours + ' h × ' + C.fmtMoney(quoted.rate)) + '</span>'],
          [L('Session', 'เซสชัน'), '<span class="num">PS-' + esc(tx.id.slice(3)) + '</span>'],
          [L('Expires', 'หมดอายุ'), '<span class="num" data-live="quote" data-at="' + S.ret.quoteAt + '">' + esc(C.fmtCountdown(S.ret.quoteAt + C.CFG.payTtl - C.vnow())) + '</span>']
        ]) + '</div>' +
        (pay === 'paid'
          ? U.banner({ kind: 'ok', title: L('Already paid', 'ชำระแล้ว'), text: esc(L('Idempotent confirmation — you will never be charged twice.', 'ยืนยันแบบ idempotent — ไม่เรียกเก็บซ้ำเด็ดขาด')) })
          : pay === 'failed'
            ? U.banner({ kind: 'danger', title: L('Payment failed', 'ชำระล้มเหลว'), text: esc(L('Retry or request a new quote from the kiosk.', 'ลองใหม่หรือขอใบเสนอราคาใหม่จากตู้')) })
            : pay === 'expired'
              ? U.banner({ kind: 'warn', title: L('Session expired', 'เซสชันหมดอายุ'), text: esc(L('Return to the kiosk for a new quote.', 'กลับไปที่ตู้เพื่อขอใบเสนอราคาใหม่')) })
              : '') +
        '</div>' +
        '<div class="m-sticky-bar">' +
        (pay === 'paid'
          ? U.btn({ label: L('Return to kiosk', 'กลับไปที่ตู้'), act: 'm-pay-return', variant: 'primary', block: true, icon: 'arrowR' })
          : U.btn({ label: L('Confirm simulated payment', 'ยืนยันการชำระจำลอง'), act: 'm-pay-confirm', variant: 'primary', size: 'lg', block: true, icon: 'check', disabled: pay === 'expired' })) +
        '</div>';
    }
  };

  /* ============ 29 Access recovery ============ */
  screens['29'] = {
    chrome: 'bare', back: '02', backShell: 'kiosk', title: ['Access recovery', 'กู้คืนสิทธิ์การเข้าถึง'],
    main: function () {
      g();
      var m = S.mobile.recMethod || 'code';
      var tx = C.activeTx();
      var body = '';
      if (m === 'code') {
        var tries = S.mobile.recTries || 0;
        var limited = tries >= 3 && !S.mobile.recLifted;
        body = '<div class="card od-stack" style="--od-gap:12px">' +
          '<div class="caps">' + esc(L('Recovery code', 'รหัสกู้คืน')) + '</div>' +
          U.field({ bind: 'mobile.recInput', label: L('Enter your recovery code', 'ใส่รหัสกู้คืน'), value: S.mobile.recInput || '', ph: 'LKRC-XXXX-XXXX', invalid: !!S.mobile.recErr, err: S.mobile.recErr || '', help: L('From your claim screen — one use, then rotated.', 'จากหน้ารับสิทธิ์ — ใช้ครั้งเดียวแล้วเปลี่ยนรหัส') }) +
          (limited ? U.banner({ kind: 'warn', text: esc(L('Too many attempts — wait before trying again.', 'พยายามมากเกินไป — รอสักครู่ก่อนลองใหม่')) }) : '') +
          U.btn({ label: L('Redeem code', 'ใช้รหัสกู้คืน'), act: 'm-rec-redeem', variant: 'primary', block: true, icon: 'key', disabled: limited }) +
          '</div>';
      } else if (m === 'device') {
        body = owner()
          ? '<div class="card od-stack center" style="--od-gap:12px">' +
            '<div class="caps">' + esc(L('Trusted-device transfer', 'โอนไปอุปกรณ์ที่เชื่อถือ')) + '</div>' +
            '<div class="qr-frame">' + window.LocklyQR.svg('https://lockly.demo/xfer/' + (tx ? tx.id : 'none') + '-1time', { label: L('Transfer QR', 'QR โอนสิทธิ์') }) + '</div>' +
            '<div class="small">' + esc(L('Open this on your already-signed-in device. Single-use token.', 'เปิดบนอุปกรณ์ที่เข้าสู่ระบบแล้ว โทเค็นใช้ครั้งเดียว')) + '</div></div>'
          : U.banner({ kind: 'info', title: L('Start from a signed-in device', 'เริ่มจากอุปตรที่เข้าสู่ระบบแล้ว'), text: esc(L('Transfer requires an authenticated owner session first.', 'การโอนต้องมีเซสชันเจ้าของที่ยืนยันแล้วก่อน')) });
      } else {
        var cs = S.db.cases.find(function (c) { return c.id === S.mobile.recCase; });
        body = '<div class="card od-stack" style="--od-gap:12px">' +
          '<div class="caps">' + esc(L('Assisted recovery', 'กู้คืนแบบช่วยเหลือ')) + '</div>' +
          '<p class="small">' + esc(L('Storage ID or item photo alone never proves ownership. An admin reviews independent evidence.', 'เลขที่การฝากหรือรูปสิ่งของอย่างเดียวไม่พิสูจน์ความเป็นเจ้าของ แอดมินตรวจสอบหลักฐานอิสระ')) + '</p>' +
          U.field({ bind: 'mobile.recReason', label: L('What happened?', 'เกิดอะไรขึ้น'), value: S.mobile.recReason || '', ph: L('e.g. phone lost with session', 'เช่น ทำโทรศัพท์หายพร้อมเซสชัน') }) +
          U.btn({ label: L('Submit request', 'ส่งคำขอ'), act: 'm-rec-assist', variant: 'primary', block: true, icon: 'send' }) +
          (cs ? U.banner({ kind: cs.status === 'pending' ? 'info' : 'ok', title: L('Request ' + cs.id + ' — ' + cs.status, 'คำขอ ' + cs.id + ' — ' + cs.status), text: esc(L('Admin reviews verified evidence before any access is restored.', 'แอดมินตรวจสอบหลักฐานก่อนคืนสิทธิ์ทุกครั้ง')) }) : '') +
          (S.demo.evidence === 'insufficient' && cs ? U.banner({ kind: 'danger', title: L('Evidence insufficient', 'หลักฐานไม่เพียงพอ'), text: esc(L('Approval is disabled. If you used a shared link, ask the owner for a new one.', 'ปุ่มอนุมัติถูกปิด หากใช้ลิงก์แชร์ ขอลิงก์ใหม่จากเจ้าของ')) }) : '') +
          '</div>';
      }
      return '<div class="m-main reveal od-stack" style="--od-gap:16px">' +
        '<div style="max-width:220px;justify-self:center">' + illo.key() + '</div>' +
        '<h1 class="h2 center">' + esc(L('Recover your access', 'กู้คืนการเข้าถึงของคุณ')) + '</h1>' +
        (shared() ? U.banner({ kind: 'info', text: esc(L('Shared user? Request a new link from the owner instead.', 'เป็นผู้ใช้แชร์? ขอลิงก์ใหม่จากเจ้าของแทน')) }) : '') +
        U.tabs([
          { id: 'code', label: L('Recovery code', 'รหัสกู้คืน') },
          { id: 'device', label: L('Trusted device', 'อุปกรณ์เชื่อถือ') },
          { id: 'assist', label: L('Assisted', 'ช่วยเหลือ') }
        ], m, 'm-rec-method') +
        body +
        '</div>';
    }
  };

  /* ---------------- acts ---------------- */
  acts['m-go'] = function (val) {
    g();
    if (S.mobile.shared && ['21', '22'].indexOf(val) < 0) S.mobile.shared = false;
    C.go(val);
  };
  acts['m-go-kiosk'] = function (val) { window.location.href = 'index.html#s=' + val; };
  acts['m-hist-filter'] = function (val) { g(); S.mobile.histFilter = val; C.render(); };
  acts['m-recover'] = function () { g(); S.mobile.recMethod = 'code'; C.go('29'); };
  acts['m-transfer'] = function () { S.modal = 'transfer'; C.render(); };
  acts['m-qr-refresh'] = function () { g(); S.mobile.qrAt = C.vnow(); C.toast(L('Fresh pickup token issued', 'ออกโทเค็นรับของใหม่')); C.render(); };
  acts['m-qr-expand'] = function () { S.modal = 'qrfull'; C.render(); };

  /* Open payment: photograph the payment QR on the kiosk screen and go to that
     checkout. A file input with capture opens the phone camera and works over
     plain HTTP on the LAN (live camera APIs require HTTPS). jsQR decodes it. */
  acts['m-scan-pay'] = function () {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.setAttribute('capture', 'environment');
    input.style.display = 'none';
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      if (input.parentNode) input.parentNode.removeChild(input);
      if (!file) return;
      C.toast(L('Reading the QR…', 'กำลังอ่าน QR…'));
      readQrFromPhoto(file, function (text) {
        var target = paymentTarget(text);
        if (target) { window.location.href = target; return; }
        C.toast(text
          ? L('This QR is not a Lockly payment code', 'QR นี้ไม่ใช่ QR ชำระเงินของ Lockly')
          : L('No QR found — take the photo closer to the kiosk screen', 'ไม่พบ QR — ถ่ายใหม่ให้ใกล้หน้าจอตู้ขึ้น'), 'err');
      });
    });
    document.body.appendChild(input);
    input.click();
  };
  function paymentTarget(text) {
    if (!text) return null;
    try {
      var u = new URL(text, window.location.href);
      var session = u.searchParams.get('session');
      // Stay on the host this phone already reaches the gateway on.
      if (/\/pay\/?$/.test(u.pathname) && session) {
        return window.location.origin + '/pay?session=' + encodeURIComponent(session) + '&auto=1';
      }
    } catch (e) { /* not a URL */ }
    return null;
  }
  function readQrFromPhoto(file, done) {
    if (!window.jsQR) { done(null); return; }
    var src = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(src);
      var canvas = document.createElement('canvas');
      var ctx = canvas.getContext('2d', { willReadFrequently: true });
      var sides = [1600, 1100, 800];
      for (var i = 0; i < sides.length; i++) {
        var scale = Math.min(1, sides[i] / Math.max(img.naturalWidth, img.naturalHeight));
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        var data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        var code = window.jsQR(data.data, canvas.width, canvas.height, { inversionAttempts: 'attemptBoth' });
        if (code && code.data) { done(code.data); return; }
      }
      done(null);
    };
    img.onerror = function () { URL.revokeObjectURL(src); done(null); };
    img.src = src;
  }
  acts['m-receipt'] = function (val) { g(); S.mobile.recId = val; C.go('25'); };
  acts['m-receipt-export'] = function () { C.toast(L('PNG/PDF export is not supported in this prototype — receipt stays on screen.', 'ไม่รองรับการส่งออก PNG/PDF ในต้นแบบนี้ — ใบเสร็จแสดงบนจอเท่านั้น'), 'err'); };
  acts['m-share-open'] = function () { g(); S.mobile.shareNick = ''; S.mobile.shareErr = ''; S.modal = 'share'; C.render(); };
  acts['m-share-create'] = function () {
    g();
    var tx = owner(); if (!tx) return;
    var nick = (S.mobile.shareNick || '').trim();
    if (nick.length > 24) { S.mobile.shareErr = L('Nickname too long (max 24)', 'ชื่อเล่นยาวเกินไป (สูงสุด 24)'); C.render(); return; }
    var id = 'SH-00' + (32 + S.db.grants.length);
    S.db.grants.unshift({ id: id, nickname: nick || L('Friend', 'เพื่อน'), storage: tx.id, status: 'active', createdAt: C.vnow(), expiresAt: C.vnow() + 24 * 3600000, used: false });
    C.audit('Share link ' + id + ' created', 'สร้างลิงก์แชร์ ' + id);
    S.modal = null;
    C.toast(L('Share link created — send the PIN separately', 'สร้างลิงก์แล้ว — ส่ง PIN แยกต่างหาก'));
    C.render();
  };
  acts['m-share-copy'] = function (val) {
    var url = 'https://lockly.demo/s/' + val;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url);
    } catch (e) { /* sandbox may block clipboard */ }
    C.toast(L('Link copied', 'คัดลอกลิงก์แล้ว'));
  };
  acts['m-share-test'] = function () { g(); S.mobile.invStatus = 'idle'; C.go('27'); };
  acts['m-share-revoke'] = function (val) { S.modal = 'revoke:' + val; C.render(); };
  acts['m-share-revoke-confirm'] = function (val) {
    g();
    var gr = S.db.grants.find(function (x) { return x.id === val; });
    if (gr) { gr.status = 'revoked'; gr.revokedAt = C.vnow(); }
    C.audit('Share ' + val + ' revoked', 'เพิกถอนแชร์ ' + val);
    S.modal = null;
    C.toast(L('Revoked — related grants invalidated', 'เพิกถอนแล้ว — สิทธิ์ที่เกี่ยวถูกยกเลิก'));
    C.render();
  };
  acts['m-inv-accept'] = function () {
    g();
    S.mobile.shared = true;
    var gr = S.db.grants.find(function (x) { return x.status === 'active'; });
    if (gr) { gr.used = true; }
    C.go('21');
  };
  acts['m-claim-done'] = function () { g(); S.mobile.claimStatus = 'idle'; C.go('20'); };
  acts['m-claim-retry'] = function () { g(); S.mobile.claimStatus = 'idle'; C.render(); };
  acts['m-pay-confirm'] = function () {
    g();
    var tx = C.activeTx();
    if (!tx || tx.payment === 'paid') { S.demo.pay = 'paid'; C.render(); return; }
    S.demo.pay = 'verifying'; C.render();
    window.setTimeout(function () {
      g();
      var t = C.activeTx();
      if (t && t.payment !== 'paid') {
        t.payment = 'paid'; t.paidAt = C.vnow(); t.billingEnd = t.paidAt;
        var hours = C.hoursBetween(t.depositedAt, t.billingEnd);
        var f = C.feeFor(t.weight, hours);
        t.fee = { base: f.base, rate: f.rate, kg: f.kg, hours: Math.round(hours * 100) / 100, total: f.total };
      }
      S.demo.pay = 'paid';
      S.ret.paidAdv = false;
      C.toast(L('Payment confirmed — return to the kiosk', 'ยืนยันการชำระ — กลับไปที่ตู้'));
      C.render();
    }, 1300);
  };
  acts['m-pay-return'] = function () {
    /* carry the mock payment session in the return URL so the kiosk can confirm
       even when local storage is blocked or pages were opened from other origins */
    var tx = C.activeTx();
    var sid = tx ? 'PS-' + tx.id.slice(3) : '';
    window.location.href = 'index.html#s=16' + (sid ? '&paid=' + encodeURIComponent(sid) : '');
  };
  acts['m-rec-method'] = function (val) { g(); S.mobile.recMethod = val; S.mobile.recErr = ''; C.render(); };
  acts['m-rec-redeem'] = function () {
    g();
    if ((S.mobile.recTries || 0) >= 3 && !S.mobile.recLifted) return;
    var tx = C.activeTx();
    var expect = (tx && tx.recoveryCode) || 'LKRC-7K4Q-9M2X';
    if ((S.mobile.recInput || '').trim().toUpperCase() === expect) {
      if (tx) tx.recoveryCode = 'LKRC-' + Math.random().toString(36).slice(2, 6).toUpperCase() + '-ROT';
      S.demo.claim = 'claimed';
      if (tx) tx.claim = 'claimed';
      S.mobile.recStatus = 'ok'; S.mobile.recInput = ''; S.mobile.recErr = '';
      C.audit('Recovery code redeemed (auto)', 'ใช้รหัสกู้คืน (อัตโนมัติ)');
      C.toast(L('Access restored — welcome back', 'คืนสิทธิ์แล้ว — ยินดีต้อนรับ'));
      C.go('20');
      return;
    }
    S.mobile.recTries = (S.mobile.recTries || 0) + 1;
    S.mobile.recErr = S.mobile.recTries >= 3
      ? L('Too many attempts', 'พยายามมากเกินไป')
      : L('Invalid code', 'รหัสไม่ถูกต้อง');
    C.render();
  };
  acts['m-rec-assist'] = function () {
    g();
    var reason = (S.mobile.recReason || '').trim();
    if (!reason) { S.mobile.recErr = L('Describe what happened', 'กรุณาอธิบายสิ่งที่เกิดขึ้น'); C.render(); return; }
    var id = 'REC-' + (202 + S.db.cases.filter(function (c) { return c.method === 'assisted'; }).length);
    S.db.cases.unshift({
      id: id, method: 'assisted', status: 'pending', storage: C.activeTx() ? C.activeTx().id : 'LK-000129',
      reason: { en: reason, th: reason }, createdAt: C.vnow(),
      evidence: [{ k: { en: 'Claimant statement', th: 'คำชี้แจง' }, v: { en: 'Awaiting review', th: 'รอตรวจสอบ' }, ok: false }],
      notes: ''
    });
    S.mobile.recCase = id; S.mobile.recReason = '';
    C.toast(L('Request submitted for review', 'ส่งคำขอเพื่อตรวจสอบแล้ว'));
    C.render();
  };

  /* modals */
  modals['share'] = function () {
    return U.modal('m-share', L('Create share link', 'สร้างลิงก์แชร์'),
      U.field({ bind: 'mobile.shareNick', label: L('Nickname (optional)', 'ชื่อเล่น (ไม่บังคับ)'), value: S.mobile.shareNick || '', ph: L('e.g. Roommate', 'เช่น เพื่อนร่วมห้อง'), err: S.mobile.shareErr || '' }) +
      '<p class="caption">' + esc(L('Nickname is a label only — it is not verified identity.', 'ชื่อเล่นเป็นป้ายกำกับเท่านั้น — ไม่ใช่การยืนยันตัวตน')) + '</p>',
      '<div class="btn-row" style="justify-content:flex-end">' +
      U.btn({ label: L('Cancel', 'ยกเลิก'), act: 'modal-close', variant: 'outline' }) +
      U.btn({ label: L('Create', 'สร้าง'), act: 'm-share-create', variant: 'primary' }) + '</div>');
  };
  modals['revoke'] = function () {
    var id = (S.modal || '').split(':')[1];
    return U.modal('m-revoke', L('Revoke this link?', 'เพิกถอนลิงก์นี้หรือไม่'),
      '<p>' + esc(L('Related grants and tokens stop working. Active physical flows are handled safely.', 'สิทธิ์และโทเค็นที่เกี่ยวข้องจะหยุดทำงาน ขั้นตอนกายภาพที่กำลังดำเนินอยู่จะจัดการอย่างปลอดภัย')) + '</p>',
      '<div class="btn-row" style="justify-content:flex-end">' +
      U.btn({ label: L('Keep link', 'เก็บลิงก์'), act: 'modal-close', variant: 'outline' }) +
      U.btn({ label: L('Revoke', 'เพิกถอน'), act: 'm-share-revoke-confirm', val: id, variant: 'danger' }) + '</div>');
  };
  modals['transfer'] = function () {
    return U.modal('m-transfer', L('Transfer owner access', 'โอนสิทธิ์เจ้าของ'),
      '<p>' + esc(L('Owner transfer happens through the trusted-device flow in Access Recovery — it is not the same as a share link.', 'การโอนเจ้าของทำผ่านขั้นตอนอุปกรณ์เชื่อถือในการกู้คืนสิทธิ์ — ไม่เหมือนลิงก์แชร์')) + '</p>',
      '<div class="btn-row" style="justify-content:flex-end">' +
      U.btn({ label: L('Not now', 'ไว้ก่อน'), act: 'modal-close', variant: 'outline' }) +
      U.btn({ label: L('Open recovery', 'เปิดการกู้คืน'), act: 'm-recover', variant: 'primary' }) + '</div>');
  };
  modals['qrfull'] = function () {
    var tx = owner() || C.activeTx();
    var url = (window.LocklyLive && window.LocklyLive.active ? window.LocklyLive.pickupUrl('https://lockly.demo/p/' + (tx ? tx.pickup || 'PK' : 'none')) : 'https://lockly.demo/p/' + (tx ? tx.pickup || 'PK' : 'none'));
    return U.modal('m-qrfull', L('Pickup QR — full screen', 'QR รับของ — เต็มจอ'),
      '<div class="center od-stack" style="--od-gap:12px">' +
      (url ? '<div class="qr-frame" style="padding:24px">' + window.LocklyQR.svg(url, { label: L('Pickup QR', 'QR รับของ'), ecc: 'L' }) + '</div>' : '<div class="small" style="padding:48px 12px">' + esc(L('Loading your pickup QR…', 'กำลังโหลด QR รับของ…')) + '</div>') +
      '<div class="small">' + esc(L('Hold steady for the kiosk scanner', 'ถือนิ่ง ๆ ให้สแกนเนอร์ตู้สแกน')) + '</div></div>',
      U.btn({ label: L('Close', 'ปิด'), act: 'modal-close', variant: 'primary' }));
  };

})();
