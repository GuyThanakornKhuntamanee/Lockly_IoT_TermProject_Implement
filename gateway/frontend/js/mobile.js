/* Lockly mobile companion (20â€“25) + supporting phone links (26â€“29). */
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
    return '<nav class="m-bottom-nav" aria-label="' + esc(L('Owner navigation', 'à¹€à¸¡à¸™à¸¹à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡')) + '">' +
      '<button type="button" data-act="m-go" data-val="20" data-fk="nv20" aria-current="' + (active === 'storage') + '">' +
      I('box') + '<span>' + esc(L('Storage', 'à¸£à¸²à¸¢à¸à¸²à¸£à¸à¸²à¸')) + '</span></button>' +
      '<button type="button" data-act="m-go" data-val="24" data-fk="nv24" aria-current="' + (active === 'history') + '">' +
      I('history') + '<span>' + esc(L('History', 'à¸›à¸£à¸°à¸§à¸±à¸•à¸´')) + '</span></button></nav>';
  }

  /* ============ 20 My Storage ============ */
  screens['20'] = {
    chrome: 'mobile', nav: 'storage', title: ['My Storage', 'à¸£à¸²à¸¢à¸à¸²à¸£à¸à¸²à¸à¸‚à¸­à¸‡à¸‰à¸±à¸™'],
    main: function () {
      g();
      var tx = owner();
      if (!tx) {
        var anyActive = C.activeTx();
        return '<div class="m-main reveal">' +
          U.empty({
            icon: 'box',
            title: L('No storage yet', 'à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸¡à¸µà¸£à¸²à¸¢à¸à¸²à¸£à¸à¸²à¸'),
            text: anyActive && S.demo.claim !== 'claimed'
              ? L('This locker has an active deposit that is not claimed yet.', 'à¸•à¸¹à¹‰à¸™à¸µà¹‰à¸¡à¸µà¸à¸²à¸£à¸à¸²à¸à¸—à¸µà¹ˆà¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¹„à¸”à¹‰à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œ')
              : L('Deposit an item at the kiosk to see it here.', 'à¸à¸²à¸à¸‚à¸­à¸‡à¸—à¸µà¹ˆà¸•à¸¹à¹‰à¹€à¸žà¸·à¹ˆà¸­à¸”à¸¹à¸£à¸²à¸¢à¸à¸²à¸£à¸—à¸µà¹ˆà¸™à¸µà¹ˆ'),
            action: U.btn({ label: L('Recover access', 'à¸à¸¹à¹‰à¸„à¸·à¸™à¸ªà¸´à¸—à¸˜à¸´à¹Œ'), act: 'm-recover', variant: 'outline', icon: 'life' })
          }) +
          '<div class="well card-tight center small">' + esc(L('Pickup QR requires an active, claimed storage.', 'QR à¸£à¸±à¸šà¸‚à¸­à¸‡à¸•à¹‰à¸­à¸‡à¸¡à¸µà¸à¸²à¸£à¸à¸²à¸à¸—à¸µà¹ˆà¸¢à¸·à¸™à¸¢à¸±à¸™à¸ªà¸´à¸—à¸˜à¸´à¹Œà¹à¸¥à¹‰à¸§')) + '</div></div>';
      }
      var hours = C.hoursBetween(tx.depositedAt, C.vnow());
      var est = C.feeFor(tx.weight, hours);
      var fresh = S.demo.fresh;
      return '<div class="m-main reveal od-stack" style="--od-gap:16px">' +
        (shared() ? U.banner({ kind: 'info', title: L('Shared access', 'à¸à¸²à¸£à¹€à¸‚à¹‰à¸²à¸–à¸¶à¸‡à¹à¸šà¸šà¹à¸Šà¸£à¹Œ'), text: esc(L('Owner controls are hidden in shared view.', 'à¸‹à¹ˆà¸­à¸™à¸ªà¹ˆà¸§à¸™à¸„à¸§à¸šà¸„à¸¸à¸¡à¸‚à¸­à¸‡à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡à¹ƒà¸™à¸¡à¸¸à¸¡à¸¡à¸­à¸‡à¹à¸Šà¸£à¹Œ')) }) : '') +
        '<div class="m-hero">' + illo.action({ mode: 'deposit', idle: true }) + '</div>' +
        '<div class="card od-stack" style="--od-gap:12px">' +
        '<div class="od-row" style="justify-content:space-between">' +
        '<div class="od-stat"><span class="elapsed num" data-live="elapsed" data-from="' + tx.depositedAt + '">' + esc(C.fmtDur(C.vnow() - tx.depositedAt)) + '</span>' +
        '<span class="small">' + esc(L('elapsed Â· estimated fee', 'à¸—à¸µà¹ˆà¸œà¹ˆà¸²à¸™à¸¡à¸² Â· à¸„à¹ˆà¸²à¹‚à¸”à¸¢à¸›à¸£à¸°à¸¡à¸²à¸“')) + '</span></div>' +
        '<div class="od-stat" style="text-align:right"><span class="elapsed num" style="color:var(--brand-ink)">' + esc(C.fmtMoney(est.total)) + '</span>' +
        '<span class="small">' + esc(L('estimated now', 'à¸›à¸£à¸°à¸¡à¸²à¸“à¸à¸²à¸£à¸•à¸­à¸™à¸™à¸µà¹‰')) + '</span></div></div>' +
        '<div class="record-top"><div class="record-thumb">' + I('package') + '</div>' +
        '<div class="od-fill"><div class="strong">' + esc(C.itemName(tx.item)) + '</div>' +
        '<div class="small">' + esc(tx.id + ' Â· Locker ' + tx.locker) + '</div></div>' + U.st('active_s') + '</div>' +
        '<div class="pill-row">' + U.st(tx.payment) + U.st(fresh === 'fresh' ? 'online' : fresh) +
        (shared() ? '<span class="chip">' + esc(L('Shared with you', 'à¹à¸Šà¸£à¹Œà¸¡à¸²à¹ƒà¸«à¹‰à¸„à¸¸à¸“')) + '</span>' : '<span class="chip chip-brand"><span class="dot"></span>' + esc(L('Owner', 'à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡')) + '</span>') + '</div>' +
        '</div>' +
        (S.demo.net === 'offline' ? U.banner({ kind: 'warn', title: L('Offline', 'à¸­à¸­à¸Ÿà¹„à¸¥à¸™à¹Œ'), text: esc(L('Showing last known values with freshness stamps.', 'à¹à¸ªà¸”à¸‡à¸„à¹ˆà¸²à¸¥à¹ˆà¸²à¸ªà¸¸à¸”à¸žà¸£à¹‰à¸­à¸¡à¹€à¸§à¸¥à¸²à¸­à¸±à¸›à¹€à¸”à¸•')) }) : '') +
        '<div class="btn-row">' +
        U.btn({ label: L('Show Pickup QR', 'à¹à¸ªà¸”à¸‡ QR à¸£à¸±à¸šà¸‚à¸­à¸‡'), act: 'm-go', val: '22', variant: 'primary', size: 'lg', icon: 'qrcode', block: true }) +
        '</div>' +
        '<div class="btn-row">' +
        U.btn({ label: L('Details', 'à¸£à¸²à¸¢à¸¥à¸°à¹€à¸­à¸µà¸¢à¸”'), act: 'm-go', val: '21', variant: 'outline', icon: 'eye', block: true }) +
        (shared() ? '' : U.btn({ label: L('Share access', 'à¹à¸Šà¸£à¹Œà¸ªà¸´à¸—à¸˜à¸´à¹Œ'), act: 'm-go', val: '23', variant: 'outline', icon: 'share', block: true })) +
        '</div>' +
        (shared() ? '' : '<div class="center"><button type="button" class="btn btn-ghost btn-sm" data-act="m-recover" data-fk="rec-link">' + I('life') + esc(L('Recover access', 'à¸à¸¹à¹‰à¸„à¸·à¸™à¸ªà¸´à¸—à¸˜à¸´à¹Œ')) + '</button></div>') +
        '</div>';
    }
  };

  /* ============ 21 Storage details ============ */
  screens['21'] = {
    chrome: 'mobile', nav: 'storage', back: '20', title: ['Storage details', 'à¸£à¸²à¸¢à¸¥à¸°à¹€à¸­à¸µà¸¢à¸”à¸à¸²à¸£à¸à¸²à¸'],
    main: function () {
      g();
      var tx = owner() || C.activeTx();
      if (!tx) return '<div class="m-main">' + U.empty({ icon: 'box', title: L('No storage', 'à¹„à¸¡à¹ˆà¸¡à¸µà¸à¸²à¸£à¸à¸²à¸') }) + '</div>';
      var insp = S.db.inspections.find(function (i) { return i.tx === tx.id; }) || S.db.inspections[0];
      var hours = C.hoursBetween(tx.depositedAt, C.vnow());
      var est = C.feeFor(tx.weight, hours);
      var sen = C.sensors();
      var freshNote = sen.fresh === 'offline' ? L('Unavailable', 'à¹„à¸¡à¹ˆà¸žà¸£à¹‰à¸­à¸¡à¹ƒà¸Šà¹‰à¸‡à¸²à¸™') : sen.fresh === 'stale' ? L('Last update 94 s ago', 'à¸­à¸±à¸›à¹€à¸”à¸•à¸¥à¹ˆà¸²à¸ªà¸¸à¸” 94 à¸§à¸´à¸™à¸²à¸—à¸µà¸—à¸µà¹ˆà¹à¸¥à¹‰à¸§') : L('Updated now', 'à¸­à¸±à¸›à¹€à¸”à¸•à¸¥à¹ˆà¸²à¸ªà¸¸à¸”à¹à¸¥à¹‰à¸§');
      var timeline = [
        [L('Inspected & approved', 'à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¹à¸¥à¸°à¸œà¹ˆà¸²à¸™'), C.fmtTime(tx.depositedAt - 120000), 'is-ok'],
        [L('Deposited & secured', 'à¸à¸²à¸à¹à¸¥à¸°à¸›à¸´à¸”à¸¥à¹‡à¸­à¸à¸ªà¸³à¹€à¸£à¹‡à¸ˆ'), C.fmtTime(tx.depositedAt), 'is-ok'],
        tx.payment === 'paid' ? [L('Payment (simulated)', 'à¸Šà¸³à¸£à¸° (à¸ˆà¸³à¸¥à¸­à¸‡)'), C.fmtTime(tx.paidAt || tx.depositedAt), 'is-ok'] : [L('Payment pending', 'à¸£à¸­à¸Šà¸³à¸£à¸°à¹€à¸‡à¸´à¸™'), 'â€”', 'is-warn'],
        tx.retrievedAt ? [L('Retrieved', 'à¸£à¸±à¸šà¸„à¸·à¸™à¹à¸¥à¹‰à¸§'), C.fmtTime(tx.retrievedAt), 'is-ok'] : [L('Still in locker', 'à¸¢à¸±à¸‡à¸­à¸¢à¸¹à¹ˆà¹ƒà¸™à¸•à¸¹à¹‰'), 'â€”', '']
      ];
      return '<div class="m-main has-bar reveal od-stack" style="--od-gap:16px">' +
        '<div class="od-row" style="justify-content:space-between"><h1 class="h2">' + esc(L('Storage Passport', 'à¸žà¸²à¸ªà¸›à¸­à¸£à¹Œà¸•à¸à¸²à¸£à¸à¸²à¸')) + '</h1>' + U.st(tx.storage) + '</div>' +
        '<div class="card od-stack" style="--od-gap:12px">' +
        '<div class="record-top"><div class="record-thumb" style="width:96px;height:96px">' + illo.package({}) + '</div>' +
        '<div class="od-fill"><div class="strong">' + esc(C.itemName(tx.item)) + '</div>' +
        '<div class="small num">' + esc(tx.id) + '</div>' +
        '<div class="pill-row" style="margin-top:6px">' + U.st(tx.inspection) + '</div></div></div>' +
        '<div class="small muted">' + esc(L('AI: no prohibited item detected in the captured image', 'AI: à¹„à¸¡à¹ˆà¸žà¸šà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸•à¹‰à¸­à¸‡à¸«à¹‰à¸²à¸¡à¹ƒà¸™à¸£à¸¹à¸›à¸—à¸µà¹ˆà¸–à¹ˆà¸²à¸¢')) + '</div>' +
        U.kv([
          [L('Recorded weight', 'à¸™à¹‰à¸³à¸«à¸™à¸±à¸à¸—à¸µà¹ˆà¸šà¸±à¸™à¸—à¸¶à¸'), '<span class="num">' + esc(C.fmtKg(tx.weight)) + '</span>'],
          [L('Deposited', 'à¸à¸²à¸à¹€à¸¡à¸·à¹ˆà¸­'), C.fmtDateTime(tx.depositedAt)],
          [L('Elapsed', 'à¹€à¸§à¸¥à¸²à¸—à¸µà¹ˆà¸œà¹ˆà¸²à¸™à¸¡à¸²'), '<span class="num" data-live="elapsed" data-from="' + tx.depositedAt + '">' + esc(C.fmtDur(C.vnow() - tx.depositedAt)) + '</span>'],
          [L('Estimated fee', 'à¸„à¹ˆà¸²à¹‚à¸”à¸¢à¸›à¸£à¸°à¸¡à¸²à¸“'), '<span class="num">' + esc(C.fmtMoney(est.total)) + '</span>']
        ]) + '</div>' +
        '<div class="card od-stack" style="--od-gap:10px">' +
        '<div class="caps">' + esc(L('Live monitoring', 'à¸•à¸´à¸”à¸•à¸²à¸¡à¹à¸šà¸šà¸ªà¸”')) + '</div>' +
        U.kv([
          [L('Temperature', 'à¸­à¸¸à¸“à¸«à¸ à¸¹à¸¡à¸´'), '<span class="num">' + (sen.temp == null ? 'â€”' : sen.temp.toFixed(1) + 'Â°C') + '</span>'],
          [L('Item presence', 'à¸à¸²à¸£à¸¡à¸µà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡'), esc(sen.ultra || 'â€”')],
          [L('Freshness', 'à¸„à¸§à¸²à¸¡à¸ªà¸”à¸‚à¸­à¸‡à¸‚à¹‰à¸­à¸¡à¸¹à¸¥'), esc(freshNote)]
        ]) +
        '<p class="caption">' + esc(L('Illustrative readings â€” no raw IMU/MQTT logs or personal data.', 'à¸„à¹ˆà¸²à¹€à¸žà¸·à¹ˆà¸­à¸à¸²à¸£à¸ªà¸²à¸˜à¸´à¸• â€” à¹„à¸¡à¹ˆà¹à¸ªà¸”à¸‡à¸¥à¹‡à¸­à¸ IMU/MQTT à¸«à¸£à¸·à¸­à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸ªà¹ˆà¸§à¸™à¸•à¸±à¸§')) + '</p></div>' +
        '<div class="card od-stack" style="--od-gap:10px">' +
        '<div class="caps">' + esc(L('Billing breakdown', 'à¸£à¸²à¸¢à¸¥à¸°à¹€à¸­à¸µà¸¢à¸”à¸„à¹ˆà¸²à¸šà¸£à¸´à¸à¸²à¸£')) + '</div>' +
        U.kv([
          [L('Base fee', 'à¸„à¹ˆà¸²à¸à¸²à¸™'), '<span class="num">' + esc(C.fmtMoney(Number(C.cfg().base) || C.CFG.base)) + '</span>'],
          [L('Rate', 'à¸­à¸±à¸•à¸£à¸²'), '<span class="num">' + esc(C.fmtMoney(Number(C.cfg().rate) || C.CFG.rate) + '/kg/h') + '</span>'],
          [L('Pricing snapshot', 'à¸­à¸±à¸•à¸£à¸²à¸—à¸µà¹ˆà¸šà¸±à¸™à¸—à¸¶à¸'), esc(L('immutable for this storage', 'à¸„à¸‡à¸—à¸µà¹ˆà¸ªà¸³à¸«à¸£à¸±à¸šà¸à¸²à¸£à¸à¸²à¸à¸™à¸µà¹‰'))]
        ]) + '</div>' +
        '<div class="card od-stack" style="--od-gap:10px"><div class="caps">' + esc(L('Timeline', 'à¹„à¸—à¸¡à¹Œà¹„à¸¥à¸™à¹Œ')) + '</div>' +
        '<div class="timeline">' + timeline.map(function (t) {
          return '<div class="tl-item ' + t[2] + '"><span class="tl-dot">' + I('check') + '</span>' +
            '<div class="tl-body"><span class="strong small">' + esc(t[0]) + '</span><span class="caption num">' + esc(t[1]) + '</span></div></div>';
        }).join('') + '</div></div>' +
        (shared() ? '' : '<div class="btn-row">' +
          U.btn({ label: L('Transfer owner access', 'à¹‚à¸­à¸™à¸ªà¸´à¸—à¸˜à¸´à¹Œà¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡'), act: 'm-transfer', variant: 'outline', icon: 'key', block: true }) + '</div>') +
        '</div>' +
        '<div class="m-sticky-bar">' +
        U.btn({ label: L('Pickup QR', 'QR à¸£à¸±à¸šà¸‚à¸­à¸‡'), act: 'm-go', val: '22', variant: 'primary', icon: 'qrcode' }) +
        (shared() ? '' : U.btn({ label: L('Share', 'à¹à¸Šà¸£à¹Œ'), act: 'm-go', val: '23', variant: 'outline', icon: 'share' })) +
        '</div>';
    }
  };

  /* ============ 22 Pickup QR pass ============ */
  screens['22'] = {
    chrome: 'mobile', nav: 'storage', back: '21', title: ['Pickup QR pass', 'à¸šà¸±à¸•à¸£ QR à¸£à¸±à¸šà¸‚à¸­à¸‡'],
    main: function () {
      g();
      var tx = owner() || C.activeTx();
      if (!tx) return '<div class="m-main">' + U.empty({ icon: 'qrcode', title: L('No active storage', 'à¹„à¸¡à¹ˆà¸¡à¸µà¸à¸²à¸£à¸à¸²à¸à¸—à¸µà¹ˆà¹ƒà¸Šà¹‰à¸‡à¸²à¸™'), text: L('Claim a deposit first', 'à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œà¸à¸²à¸£à¸à¸²à¸à¸à¹ˆà¸­à¸™') }) + '</div>';
      if (!S.mobile.qrAt) S.mobile.qrAt = C.vnow();
      var age = C.vnow() - S.mobile.qrAt;
      var ttl = C.CFG.pickupTtl;
      var expired = age > ttl;
      var revoked = !tx.pickup || tx.storage !== 'active';
      var pay = tx.payment === 'paid' ? 'paid' : S.demo.pay;
      var token = tx.pickup || 'PK-revoked';
      var url = (window.LocklyLive && window.LocklyLive.active ? window.LocklyLive.pickupUrl('https://lockly.demo/p/' + token) : 'https://lockly.demo/p/' + token);
      var state = revoked ? 'revoked' : expired ? 'expired' : S.demo.net === 'offline' ? 'offline' : 'ready';
      return '<div class="m-main has-bar reveal od-stack" style="--od-gap:16px">' +
        '<div class="od-row" style="justify-content:space-between"><h1 class="h2">' + esc(L('Pickup pass', 'à¸šà¸±à¸•à¸£à¸£à¸±à¸šà¸‚à¸­à¸‡')) + '</h1>' +
        (state === 'ready' ? U.st('active') : state === 'revoked' ? U.st('revoked') : state === 'expired' ? U.st('expired') : '<span class="chip chip-warn"><span class="dot"></span>' + esc(L('Offline', 'à¸­à¸­à¸Ÿà¹„à¸¥à¸™à¹Œ')) + '</span>') + '</div>' +
        '<div class="pass">' +
        '<div class="pass-head"><div><div class="caps">' + esc(L('Lockly pickup', 'Lockly à¸£à¸±à¸šà¸‚à¸­à¸‡')) + '</div>' +
        '<div class="strong">' + esc(tx.id + ' Â· ' + L('Locker', 'à¸•à¸¹à¹‰') + ' ' + tx.locker) + '</div></div>' + I('qrcode') + '</div>' +
        '<div class="pass-body">' +
        (state === 'ready'
          ? '<div class="qr-frame" style="padding:18px">' + window.LocklyQR.svg(url, { label: L('Pickup QR', 'QR à¸£à¸±à¸šà¸‚à¸­à¸‡') }) + '</div>' +
            '<div class="small num" data-live="qr-ttl" data-at="' + S.mobile.qrAt + '">' + esc(L('Refreshes in ', 'à¸£à¸µà¹€à¸Ÿà¸£à¸Šà¹ƒà¸™ ')) + esc(C.fmtCountdown(ttl - age)) + '</div>' +
            '<div class="pill-row" style="justify-content:center">' +
            '<span class="chip">' + esc(L('Scan â†’ PIN â†’ pay â†’ collect', 'à¸ªà¹à¸à¸™ â†’ PIN â†’ à¸Šà¸³à¸£à¸° â†’ à¸£à¸±à¸šà¸‚à¸­à¸‡')) + '</span></div>' +
            '<div class="small">' + esc(L('You will also need your 6-digit PIN (not shown here).', 'à¸„à¸¸à¸“à¸•à¹‰à¸­à¸‡à¹ƒà¸Šà¹‰ PIN 6 à¸«à¸¥à¸±à¸à¸”à¹‰à¸§à¸¢ (à¹„à¸¡à¹ˆà¹à¸ªà¸”à¸‡à¸—à¸µà¹ˆà¸™à¸µà¹ˆ)')) + '</div>'
          : state === 'expired'
            ? U.banner({ kind: 'warn', title: L('QR expired', 'QR à¸«à¸¡à¸”à¸­à¸²à¸¢à¸¸'), text: esc(L('Refresh to issue a fresh display token. An already-accepted kiosk session stays valid.', 'à¸£à¸µà¹€à¸Ÿà¸£à¸Šà¹€à¸žà¸·à¹ˆà¸­à¸­à¸­à¸à¹‚à¸—à¹€à¸„à¹‡à¸™à¹ƒà¸«à¸¡à¹ˆ à¹€à¸‹à¸ªà¸Šà¸±à¸™à¸—à¸µà¹ˆà¸•à¸¹à¹‰à¸£à¸±à¸šà¹„à¸§à¹‰à¹à¸¥à¹‰à¸§à¸¢à¸±à¸‡à¹ƒà¸Šà¹‰à¹„à¸”à¹‰')) })
            : state === 'revoked'
              ? U.banner({ kind: 'danger', title: L('Pickup no longer valid', 'QR à¹ƒà¸Šà¹‰à¹„à¸¡à¹ˆà¹„à¸”à¹‰à¹à¸¥à¹‰à¸§'), text: esc(L('Credentials were revoked when the storage completed.', 'à¹€à¸žà¸´à¸à¸–à¸­à¸™à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸£à¸±à¸šà¸‚à¸­à¸‡à¹€à¸¡à¸·à¹ˆà¸­à¸à¸²à¸£à¸à¸²à¸à¹€à¸ªà¸£à¹‡à¸ˆà¸ªà¸´à¹‰à¸™')) })
              : U.banner({ kind: 'warn', title: L('Offline', 'à¸­à¸­à¸Ÿà¹„à¸¥à¸™à¹Œ'), text: esc(L('Cannot refresh the token while offline. Last valid QR is hidden to avoid misuse.', 'à¸£à¸µà¹€à¸Ÿà¸£à¸Šà¹‚à¸—à¹€à¸„à¹‡à¸™à¹„à¸¡à¹ˆà¹„à¸”à¹‰à¸‚à¸“à¸°à¸­à¸­à¸Ÿà¹„à¸¥à¸™à¹Œ à¸‹à¹ˆà¸­à¸™ QR à¸¥à¹ˆà¸²à¸ªà¸¸à¸”à¹€à¸žà¸·à¹ˆà¸­à¸„à¸§à¸²à¸¡à¸›à¸¥à¸­à¸”à¸ à¸±à¸¢')) })) +
        '</div>' +
        '<div class="pass-foot"><span>' + esc(L('Owner pass', 'à¸šà¸±à¸•à¸£à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡')) + '</span><span class="num">' + esc(C.fmtTime(C.vnow())) + '</span></div></div>' +
        '<div class="btn-row">' +
        U.btn({ label: L('Refresh QR', 'à¸£à¸µà¹€à¸Ÿà¸£à¸Š QR'), act: 'm-qr-refresh', variant: 'outline', icon: 'refresh', disabled: state !== 'ready' && state !== 'expired', block: true }) +
        U.btn({ label: L('Full screen', 'à¹€à¸•à¹‡à¸¡à¸ˆà¸­'), act: 'm-qr-expand', variant: 'outline', icon: 'eye', disabled: state !== 'ready', block: true }) +
        '</div>' +
        '<div class="card tight card-tight"><ol class="steps" style="gap:8px">' +
        ['Scan at kiosk', 'Enter pickup PIN', 'Pay simulated fee', 'Collect item'].map(function (t, i) {
          var th = ['à¸ªà¹à¸à¸™à¸—à¸µà¹ˆà¸•à¸¹à¹‰', 'à¹ƒà¸ªà¹ˆ PIN à¸£à¸±à¸šà¸‚à¸­à¸‡', 'à¸Šà¸³à¸£à¸°à¸„à¹ˆà¸²à¸ˆà¸³à¸¥à¸­à¸‡', 'à¸™à¸³à¸‚à¸­à¸‡à¸­à¸­à¸'][i];
          return '<li class="step-row"><span class="st-n">' + (i + 1) + '</span><div class="st-sub">' + esc(L(t, th)) + '</div></li>';
        }).join('') + '</ol></div>' +
        '</div>' +
        '<div class="m-sticky-bar">' +
        U.btn({ label: L('Done', 'à¹€à¸ªà¸£à¹‡à¸ˆà¸ªà¸´à¹‰à¸™'), act: 'm-go', val: '20', variant: 'primary', block: true }) +
        '</div>';
    }
  };

  /* ============ 23 Share access ============ */
  screens['23'] = {
    chrome: 'mobile', nav: 'storage', back: '20', title: ['Share access', 'à¹à¸Šà¸£à¹Œà¸ªà¸´à¸—à¸˜à¸´à¹Œ'],
    main: function () {
      g();
      var tx = owner();
      if (!tx) return '<div class="m-main">' + U.empty({ icon: 'share', title: L('Nothing to share', 'à¹„à¸¡à¹ˆà¸¡à¸µà¸­à¸°à¹„à¸£à¹ƒà¸«à¹‰à¹à¸Šà¸£à¹Œ') }) + '</div>';
      var links = S.db.grants.filter(function (gr) { return gr.storage === tx.id; });
      return '<div class="m-main reveal od-stack" style="--od-gap:16px">' +
        '<div style="max-width:260px;justify-self:center">' + illo.twoPhones() + '</div>' +
        '<h1 class="h2">' + esc(L('Share pickup access', 'à¹à¸Šà¸£à¹Œà¸ªà¸´à¸—à¸˜à¸´à¹Œà¸£à¸±à¸šà¸‚à¸­à¸‡')) + '</h1>' +
        '<p class="small">' + esc(L('A friend can open the storage, show pickup QR, pay, and retrieve with your PIN â€” nothing else.', 'à¹€à¸žà¸·à¹ˆà¸­à¸™à¸ªà¸²à¸¡à¸²à¸£à¸–à¹€à¸›à¸´à¸”à¸”à¸¹ à¹à¸ªà¸”à¸‡ QR à¸Šà¸³à¸£à¸° à¹à¸¥à¸°à¸£à¸±à¸šà¸‚à¸­à¸‡à¸”à¹‰à¸§à¸¢ PIN à¸‚à¸­à¸‡à¸„à¸¸à¸“ â€” à¸—à¸³à¸­à¸¢à¹ˆà¸²à¸‡à¸­à¸·à¹ˆà¸™à¹„à¸¡à¹ˆà¹„à¸”à¹‰')) + '</p>' +
        U.banner({ kind: 'info', text: esc(L('Send the PIN separately â€” it is never embedded in links or QR codes.', 'à¸ªà¹ˆà¸‡ PIN à¹à¸¢à¸à¸•à¹ˆà¸²à¸‡à¸«à¸²à¸ â€” à¹„à¸¡à¹ˆà¸à¸±à¸‡à¹ƒà¸™à¸¥à¸´à¸‡à¸à¹Œà¸«à¸£à¸·à¸­ QR à¹€à¸”à¹‡à¸”à¸‚à¸²à¸”')) }) +
        '<div class="btn-row">' + U.btn({ label: L('Create share link', 'à¸ªà¸£à¹‰à¸²à¸‡à¸¥à¸´à¸‡à¸à¹Œà¹à¸Šà¸£à¹Œ'), act: 'm-share-open', variant: 'primary', icon: 'plus', block: true }) + '</div>' +
        '<div class="caps">' + esc(L('Active links', 'à¸¥à¸´à¸‡à¸à¹Œà¸—à¸µà¹ˆà¹ƒà¸Šà¹‰à¸‡à¸²à¸™')) + '</div>' +
        (links.length ? links.map(function (gr) {
          var chip = gr.status === 'active' ? U.st('active') : gr.status === 'revoked' ? U.st('revoked') : U.st('expired');
          return '<div class="list-card"><div class="lc-top"><div><div class="strong">' + esc(gr.nickname) + '</div>' +
            '<div class="caption num">' + esc(gr.id) + ' Â· ' + esc(L('expires ', 'à¸«à¸¡à¸”à¸­à¸²à¸¢à¸¸ ')) + esc(C.fmtTime(gr.expiresAt)) + '</div></div>' + chip + '</div>' +
            (gr.status === 'active' ? '<div class="btn-row">' +
              U.btn({ label: L('Copy link', 'à¸„à¸±à¸”à¸¥à¸­à¸à¸¥à¸´à¸‡à¸à¹Œ'), act: 'm-share-copy', val: gr.id, variant: 'outline', size: 'sm', icon: 'copy' }) +
              U.btn({ label: L('Open invite (test)', 'à¹€à¸›à¸´à¸”à¸„à¸³à¹€à¸Šà¸´à¸ (à¸—à¸”à¸ªà¸­à¸š)'), act: 'm-share-test', val: gr.id, variant: 'outline', size: 'sm', icon: 'phone' }) +
              U.btn({ label: L('Revoke', 'à¹€à¸žà¸´à¸à¸–à¸­à¸™'), act: 'm-share-revoke', val: gr.id, variant: 'danger', size: 'sm', icon: 'x' }) +
              '</div>' : '<div class="caption">' + esc(gr.revokedAt ? L('Revoked â€” related grants invalidated', 'à¹€à¸žà¸´à¸à¸–à¸­à¸™à¹à¸¥à¹‰à¸§ â€” à¸ªà¸´à¸—à¸˜à¸´à¹Œà¸—à¸µà¹ˆà¹€à¸à¸µà¹ˆà¸¢à¸§à¸–à¸¹à¸à¸¢à¸à¹€à¸¥à¸´à¸') : L('Expired', 'à¸«à¸¡à¸”à¸­à¸²à¸¢à¸¸')) + '</div>') +
            '</div>';
        }).join('') : U.empty({ icon: 'link', title: L('No links yet', 'à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸¡à¸µà¸¥à¸´à¸‡à¸à¹Œ'), text: L('Create one to share pickup access', 'à¸ªà¸£à¹‰à¸²à¸‡à¸¥à¸´à¸‡à¸à¹Œà¹€à¸žà¸·à¹ˆà¸­à¹à¸Šà¸£à¹Œà¸ªà¸´à¸—à¸˜à¸´à¹Œà¸£à¸±à¸šà¸‚à¸­à¸‡') })) +
        '<div class="card card-tight"><div class="caps">' + esc(L('Permissions', 'à¸ªà¸´à¸—à¸˜à¸´à¹Œà¸—à¸µà¹ˆà¹ƒà¸«à¹‰')) + '</div>' +
        '<ul class="od-stack" style="--od-gap:6px;margin-top:8px">' +
        ['View this storage', 'Show pickup QR', 'Pay & retrieve with PIN', 'No owner session / recovery / sharing / history'].map(function (t, i) {
          var th = ['à¸”à¸¹à¸à¸²à¸£à¸à¸²à¸à¸™à¸µà¹‰', 'à¹à¸ªà¸”à¸‡ QR à¸£à¸±à¸šà¸‚à¸­à¸‡', 'à¸Šà¸³à¸£à¸°à¹à¸¥à¸°à¸£à¸±à¸šà¸‚à¸­à¸‡à¸”à¹‰à¸§à¸¢ PIN', 'à¹„à¸¡à¹ˆà¸¡à¸µà¹€à¸‹à¸ªà¸Šà¸±à¸™à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡ / à¸à¸¹à¹‰à¸„à¸·à¸™ / à¹à¸Šà¸£à¹Œ / à¸›à¸£à¸°à¸§à¸±à¸•à¸´'][i];
          return '<li class="small">' + I(i === 3 ? 'x' : 'check') + ' ' + esc(L(t, th)) + '</li>';
        }).join('') + '</ul></div>' +
        '</div>';
    }
  };

  /* ============ 24 History ============ */
  screens['24'] = {
    chrome: 'mobile', nav: 'history', title: ['Storage history', 'à¸›à¸£à¸°à¸§à¸±à¸•à¸´à¸à¸²à¸£à¸à¸²à¸'],
    main: function () {
      g();
      if (S.demo.history === 'empty') {
        return '<div class="m-main">' + U.empty({ icon: 'history', title: L('No history yet', 'à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸¡à¸µà¸›à¸£à¸°à¸§à¸±à¸•à¸´'), text: L('Completed deposits will appear here.', 'à¸à¸²à¸£à¸à¸²à¸à¸—à¸µà¹ˆà¹€à¸ªà¸£à¹‡à¸ˆà¸ªà¸´à¹‰à¸™à¸ˆà¸°à¹à¸ªà¸”à¸‡à¸—à¸µà¹ˆà¸™à¸µà¹ˆ') }) + '</div>';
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
        U.kpi({ label: L('Completed', 'à¹€à¸ªà¸£à¹‡à¸ˆà¸ªà¸´à¹‰à¸™'), value: '<span class="num">' + list.length + '</span>' }) +
        U.kpi({ label: L('Total time', 'à¹€à¸§à¸¥à¸²à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸”'), value: '<span class="num" style="font-size:20px">' + esc(C.fmtDur(totalMs)) + '</span>' }) +
        U.kpi({ label: L('Demo fees', 'à¸„à¹ˆà¸²à¸ªà¸²à¸˜à¸´à¸•'), value: '<span class="num" style="font-size:20px">' + esc(C.fmtMoney(totalFee)) + '</span>' }) +
        '</div>' +
        '<div class="search-wrap">' + I('search') +
        '<input class="input search-input" type="search" data-bind="mobile.histQ" data-fk="histq" value="' + esc(S.mobile.histQ || '') +
        '" placeholder="' + esc(L('Search item, locker or ID', 'à¸„à¹‰à¸™à¸«à¸²à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡ à¸•à¸¹à¹‰ à¸«à¸£à¸·à¸­à¹€à¸¥à¸‚à¸—à¸µà¹ˆ')) + '" aria-label="' + esc(L('Search history', 'à¸„à¹‰à¸™à¸«à¸²à¸›à¸£à¸°à¸§à¸±à¸•à¸´')) + '"></div>' +
        '<div class="od-row" style="gap:8px;flex-wrap:wrap">' +
        '<div class="pill-row" role="group" aria-label="' + esc(L('Date filter', 'à¸à¸£à¸­à¸‡à¸§à¸±à¸™à¸—à¸µà¹ˆ')) + '">' +
        [['all', L('All time', 'à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸”')], ['today', L('Today', 'à¸§à¸±à¸™à¸™à¸µà¹‰')], ['week', L('7 days', '7 à¸§à¸±à¸™')]].map(function (f) {
          var on = hf === f[0];
          return '<button type="button" class="chip" aria-pressed="' + on + '" data-act="m-hist-filter" data-val="' + f[0] + '" data-fk="hf-' + f[0] + '"' +
            (on ? ' style="border-color:var(--brand-ink);color:var(--brand-ink)"' : '') + '>' + esc(f[1]) + '</button>';
        }).join('') + '</div>' +
        '<span class="grow"></span>' +
        U.sel({ bind: 'mobile.histSort', label: L('Sort', 'à¹€à¸£à¸µà¸¢à¸‡'), value: sort, options: [['newest', L('Newest', 'à¹ƒà¸«à¸¡à¹ˆà¸ªà¸¸à¸”')], ['oldest', L('Oldest', 'à¹€à¸à¹ˆà¸²à¸ªà¸¸à¸”')], ['amount', L('Amount', 'à¸¢à¸­à¸”à¹€à¸‡à¸´à¸™')]] }) +
        '</div>' +
        (S.demo.net === 'offline' ? U.banner({ kind: 'warn', text: esc(L('Offline â€” showing cached history.', 'à¸­à¸­à¸Ÿà¹„à¸¥à¸™à¹Œ â€” à¹à¸ªà¸”à¸‡à¸›à¸£à¸°à¸§à¸±à¸•à¸´à¸—à¸µà¹ˆà¹€à¸à¹‡à¸šà¹„à¸§à¹‰')) }) : '') +
        (list.length ? Object.keys(groups).map(function (day) {
          return '<div class="od-stack" style="--od-gap:8px"><div class="hist-group-title">' + esc(day) + '</div>' +
            groups[day].map(function (t) {
              var item = C.itemPair(t.item);
              return '<button type="button" class="list-card" data-act="m-receipt" data-val="' + esc(t.id) + '" data-fk="hist-' + esc(t.id) + '">' +
                '<div class="lc-top"><div class="record-top"><div class="record-thumb">' + I('package') + '</div>' +
                '<div><div class="strong">' + esc(L(item.en, item.th)) + '</div>' +
                '<div class="caption num">' + esc(t.id + ' Â· ' + t.locker) + '</div></div></div>' +
                '<div style="text-align:right"><div class="strong num">' + esc(C.fmtMoney(t.fee.total)) + '</div>' +
                '<div class="caption num">' + esc(C.fmtDur((t.retrievedAt || 0) - t.depositedAt)) + '</div></div></div>' +
                '<div class="od-row" style="justify-content:space-between"><span class="caption">' + esc(C.fmtDate(t.retrievedAt || t.depositedAt)) + ' Â· ' + esc(C.fmtKg(t.weight)) + '</span>' +
                '<span class="small strong" style="color:var(--brand-ink)">' + esc(L('View receipt', 'à¸”à¸¹à¹ƒà¸šà¹€à¸ªà¸£à¹‡à¸ˆ')) + ' â€º</span></div></button>';
            }).join('') + '</div>';
        }).join('') : U.empty({ icon: 'search', title: L('No results', 'à¹„à¸¡à¹ˆà¸žà¸šà¸œà¸¥à¸¥à¸±à¸žà¸˜à¹Œ'), text: L('Try a different keyword.', 'à¸¥à¸­à¸‡à¸„à¸³à¸„à¹‰à¸™à¸­à¸·à¹ˆà¸™') })) +
        '</div>';
    }
  };

  /* ============ 25 Digital receipt ============ */
  screens['25'] = {
    chrome: 'mobile', nav: 'history', back: '24', title: ['Digital receipt', 'à¹ƒà¸šà¹€à¸ªà¸£à¹‡à¸ˆà¸”à¸´à¸ˆà¸´à¸—à¸±à¸¥'],
    main: function () {
      g();
      var tx = S.db.tx.find(function (t) { return t.id === S.mobile.recId; });
      if (!tx) return '<div class="m-main">' + U.empty({ icon: 'receipt', title: L('No receipt selected', 'à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¹€à¸¥à¸·à¸­à¸à¹ƒà¸šà¹€à¸ªà¸£à¹‡à¸ˆ') }) + '</div>';
      return '<div class="m-main has-bar reveal od-stack" style="--od-gap:16px">' +
        '<div class="success-check" style="justify-self:center">' + I('check') + '</div>' +
        '<div class="center"><div class="h3">' + esc(L('Payment complete', 'à¸Šà¸³à¸£à¸°à¹€à¸‡à¸´à¸™à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢')) + '</div>' +
        '<div class="small muted">' + esc(L('Simulated â€” not transfer evidence', 'à¸ˆà¸³à¸¥à¸­à¸‡ â€” à¹„à¸¡à¹ˆà¹ƒà¸Šà¹ˆà¸«à¸¥à¸±à¸à¸à¸²à¸™à¸à¸²à¸£à¹‚à¸­à¸™')) + '</div></div>' +
        U.receiptBody(tx) +
        '<div class="btn-row">' +
        U.btn({ label: L('Download (PNG/PDF)', 'à¸”à¸²à¸§à¸™à¹Œà¹‚à¸«à¸¥à¸” (PNG/PDF)'), act: 'm-receipt-export', variant: 'outline', icon: 'download', block: true }) +
        '</div>' +
        '<div class="caption center">' + esc(L('Export format undecided â€” button reports support status honestly.', 'à¸£à¸¹à¸›à¹à¸šà¸šà¹„à¸Ÿà¸¥à¹Œà¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸£à¸°à¸šà¸¸ â€” à¸›à¸¸à¹ˆà¸¡à¸ˆà¸°à¸£à¸²à¸¢à¸‡à¸²à¸™à¸ªà¸–à¸²à¸™à¸°à¸•à¸£à¸‡à¹„à¸›à¸•à¸£à¸‡à¸¡à¸²')) + '</div>' +
        '</div>' +
        '<div class="m-sticky-bar">' + U.btn({ label: L('Back to history', 'à¸à¸¥à¸±à¸šà¸›à¸£à¸°à¸§à¸±à¸•à¸´'), act: 'm-go', val: '24', variant: 'primary', block: true }) + '</div>';
    }
  };

  /* ============ 26 Ownership claim ============ */
  screens['26'] = {
    chrome: 'bare', back: '12', backShell: 'kiosk', title: ['Claim ownership', 'à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œà¸„à¸§à¸²à¸¡à¹€à¸›à¹‡à¸™à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡'],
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
          U.progressLine() + '<div class="strong">' + esc(L('Exchanging claim tokenâ€¦', 'à¸à¸³à¸¥à¸±à¸‡à¹à¸¥à¸à¹‚à¸—à¹€à¸„à¹‡à¸™à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œâ€¦')) + '</div>' +
          '<div class="small">' + esc(L('One-time token â€” no account or PIN prompt', 'à¹‚à¸—à¹€à¸„à¹‡à¸™à¸„à¸£à¸±à¹‰à¸‡à¹€à¸”à¸µà¸¢à¸§ â€” à¹„à¸¡à¹ˆà¸•à¹‰à¸­à¸‡à¸ªà¸¡à¸±à¸„à¸£à¸šà¸±à¸à¸Šà¸µà¸«à¸£à¸·à¸­à¹ƒà¸ªà¹ˆ PIN')) + '</div></div>';
      }
      if (S.mobile.claimStatus === 'error') {
        return '<div class="m-main od-stack" style="--od-gap:16px"><div style="max-width:220px;justify-self:center">' + illo.shield({}) + '</div>' +
          U.banner({ kind: 'danger', title: L('Cannot claim right now', 'à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œà¹„à¸¡à¹ˆà¸ªà¸³à¹€à¸£à¹‡à¸ˆ'), text: esc(L('Network error â€” no ownership is granted without server confirmation. Storage stays safe.', 'à¹€à¸„à¸£à¸·à¸­à¸‚à¹ˆà¸²à¸¢à¸‚à¸±à¸”à¸‚à¹‰à¸­à¸‡ â€” à¹„à¸¡à¹ˆà¸¡à¸µà¸à¸²à¸£à¸¡à¸­à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œà¹‚à¸”à¸¢à¹„à¸¡à¹ˆà¹„à¸”à¹‰à¸£à¸±à¸šà¸¢à¸·à¸™à¸¢à¸±à¸™ à¸à¸²à¸£à¸à¸²à¸à¸¢à¸±à¸‡à¸›à¸¥à¸­à¸”à¸ à¸±à¸¢')) }) +
          U.btn({ label: L('Try again', 'à¸¥à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆ'), act: 'm-claim-retry', variant: 'primary', block: true }) + '</div>';
      }
      if (S.mobile.claimStatus === 'expired') {
        return '<div class="m-main od-stack" style="--od-gap:16px"><div style="max-width:220px;justify-self:center">' + illo.shield({ key: true }) + '</div>' +
          U.banner({ kind: 'warn', title: L('Claim link expired', 'à¸¥à¸´à¸‡à¸à¹Œà¸«à¸¡à¸”à¸­à¸²à¸¢à¸¸'), text: esc(L('Reissue needs a verified recovery path â€” a public regenerate button never grants ownership.', 'à¸à¸²à¸£à¸­à¸­à¸à¹ƒà¸«à¸¡à¹ˆà¸•à¹‰à¸­à¸‡à¸œà¹ˆà¸²à¸™à¸Šà¹ˆà¸­à¸‡à¸—à¸²à¸‡à¸à¸¹à¹‰à¸„à¸·à¸™à¸—à¸µà¹ˆà¸¢à¸·à¸™à¸¢à¸±à¸™à¹à¸¥à¹‰à¸§ â€” à¸›à¸¸à¹ˆà¸¡à¸­à¸­à¸à¹ƒà¸«à¸¡à¹ˆà¸—à¸±à¹ˆà¸§à¹„à¸›à¹„à¸¡à¹ˆà¸¡à¸­à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œ')) }) +
          U.btn({ label: L('Open recovery', 'à¹€à¸›à¸´à¸”à¸à¸²à¸£à¸à¸¹à¹‰à¸„à¸·à¸™'), act: 'm-recover', variant: 'primary', block: true }) + '</div>';
      }
      var code = (tx && tx.recoveryCode) || 'LKRC-7K4Q-9M2X';
      return '<div class="m-main center od-stack" style="--od-gap:16px">' +
        '<div class="success-check">' + I('shield') + '</div>' +
        '<div class="h2">' + esc(L('You own this storage', 'à¸„à¸¸à¸“à¹€à¸›à¹‡à¸™à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡à¸£à¸²à¸¢à¸à¸²à¸£à¸™à¸µà¹‰')) + '</div>' +
        '<div style="max-width:240px">' + illo.handoff() + '</div>' +
        (tx ? U.kv([
          [L('Storage', 'à¸à¸²à¸£à¸à¸²à¸'), '<span class="num">' + esc(tx.id) + '</span>'],
          [L('Item', 'à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡'), esc(C.itemName(tx.item))],
          [L('Weight', 'à¸™à¹‰à¸³à¸«à¸™à¸±à¸'), '<span class="num">' + esc(C.fmtKg(tx.weight)) + '</span>']
        ]) : '') +
        '<div class="card od-stack center" style="--od-gap:8px">' +
        '<div class="caps">' + esc(L('Private recovery code', 'à¸£à¸«à¸±à¸ªà¸à¸¹à¹‰à¸„à¸·à¸™à¸ªà¹ˆà¸§à¸™à¸•à¸±à¸§')) + '</div>' +
        '<div class="strong num" style="font-size:20px;letter-spacing:.06em">' + esc(code) + '</div>' +
        '<div class="caption">' + esc(L('Shown once on your phone â€” save it somewhere secure.', 'à¹à¸ªà¸”à¸‡à¸„à¸£à¸±à¹‰à¸‡à¹€à¸”à¸µà¸¢à¸§à¸šà¸™à¹‚à¸—à¸£à¸¨à¸±à¸žà¸—à¹Œà¸‚à¸­à¸‡à¸„à¸¸à¸“ â€” à¸šà¸±à¸™à¸—à¸¶à¸à¹„à¸§à¹‰à¹ƒà¸™à¸—à¸µà¹ˆà¸›à¸¥à¸­à¸”à¸ à¸±à¸¢')) + '</div></div>' +
        U.banner({ kind: 'info', text: esc(L('Auto-redirect in 8 seconds â€” take your time to save the code.', 'à¹€à¸›à¸¥à¸µà¹ˆà¸¢à¸™à¸«à¸™à¹‰à¸²à¸­à¸±à¸•à¹‚à¸™à¸¡à¸±à¸•à¸´à¹ƒà¸™ 8 à¸§à¸´à¸™à¸²à¸—à¸µ â€” à¸šà¸±à¸™à¸—à¸¶à¸à¸£à¸«à¸±à¸ªà¹„à¸”à¹‰à¸•à¸²à¸¡à¸ªà¸šà¸²à¸¢')) }) +
        U.btn({ label: L('Open My Storage', 'à¹€à¸›à¸´à¸”à¸£à¸²à¸¢à¸à¸²à¸£à¸‚à¸­à¸‡à¸‰à¸±à¸™'), act: 'm-claim-done', variant: 'primary', size: 'lg', block: true, icon: 'arrowR' }) +
        '</div>';
    }
  };

  /* ============ 27 Shared invitation ============ */
  screens['27'] = {
    chrome: 'bare', back: '02', backShell: 'kiosk', title: ['Shared access invitation', 'à¸„à¸³à¹€à¸Šà¸´à¸à¹€à¸‚à¹‰à¸²à¸–à¸¶à¸‡à¹à¸šà¸šà¹à¸Šà¸£à¹Œ'],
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
          U.progressLine() + '<div class="strong">' + esc(L('Accepting invitationâ€¦', 'à¸à¸³à¸¥à¸±à¸‡à¸¢à¸­à¸¡à¸£à¸±à¸šà¸„à¸³à¹€à¸Šà¸´à¸â€¦')) + '</div></div>';
      }
      if (S.mobile.invStatus === 'error' || !gr) {
        return '<div class="m-main od-stack" style="--od-gap:16px">' +
          U.banner({ kind: 'danger', title: L('Invitation not valid', 'à¸„à¸³à¹€à¸Šà¸´à¸à¹„à¸¡à¹ˆà¸–à¸¹à¸à¸•à¹‰à¸­à¸‡'), text: esc(L('The link is invalid, expired, or revoked. Ask the owner for a new one â€” shared users cannot self-reissue.', 'à¸¥à¸´à¸‡à¸à¹Œà¹„à¸¡à¹ˆà¸–à¸¹à¸à¸•à¹‰à¸­à¸‡ à¸«à¸¡à¸”à¸­à¸²à¸¢à¸¸ à¸«à¸£à¸·à¸­à¸–à¸¹à¸à¹€à¸žà¸´à¸à¸–à¸­à¸™ à¸‚à¸­à¸¥à¸´à¸‡à¸à¹Œà¹ƒà¸«à¸¡à¹ˆà¸ˆà¸²à¸à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡ â€” à¸œà¸¹à¹‰à¹ƒà¸Šà¹‰à¹à¸Šà¸£à¹Œà¸­à¸­à¸à¹ƒà¸«à¸¡à¹ˆà¹€à¸­à¸‡à¹„à¸¡à¹ˆà¹„à¸”à¹‰')) }) +
          U.btn({ label: L('Back', 'à¸à¸¥à¸±à¸š'), act: 'm-go-kiosk', val: '02', variant: 'outline', block: true }) + '</div>';
      }
      var tx = C.activeTx();
      var item = tx ? C.itemPair(tx.item) : null;
      return '<div class="m-main center od-stack" style="--od-gap:16px">' +
        '<div style="max-width:240px">' + illo.twoPhones() + '</div>' +
        '<div class="pass" style="text-align:left"><div class="pass-head" style="background:linear-gradient(135deg,#06B6D4,#0891B2)">' +
        '<div><div class="caps">' + esc(L('Shared access', 'à¸à¸²à¸£à¹€à¸‚à¹‰à¸²à¸–à¸¶à¸‡à¹à¸šà¸šà¹à¸Šà¸£à¹Œ')) + '</div>' +
        '<div class="strong">' + esc(gr.nickname) + '</div></div>' + I('share') + '</div>' +
        '<div class="pass-body">' +
        (tx ? U.kv([
          [L('Storage', 'à¸à¸²à¸£à¸à¸²à¸'), '<span class="num">' + esc(tx.id) + '</span>'],
          [L('Item', 'à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡'), esc(L(item.en, item.th))],
          [L('Weight', 'à¸™à¹‰à¸³à¸«à¸™à¸±à¸'), '<span class="num">' + esc(C.fmtKg(tx.weight)) + '</span>']
        ]) : '') +
        '<div class="small">' + esc(L('Permitted: view, show pickup QR, pay & retrieve with PIN.', 'à¸­à¸™à¸¸à¸à¸²à¸•: à¸”à¸¹ à¹à¸ªà¸”à¸‡ QR à¸Šà¸³à¸£à¸°à¹à¸¥à¸°à¸£à¸±à¸šà¸‚à¸­à¸‡à¸”à¹‰à¸§à¸¢ PIN')) + '</div>' +
        '<div class="small">' + esc(L('You will need the owner PIN (sent separately).', 'à¸„à¸¸à¸“à¸•à¹‰à¸­à¸‡à¹ƒà¸Šà¹‰ PIN à¸ˆà¸²à¸à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡ (à¸ªà¹ˆà¸‡à¹à¸¢à¸à¸•à¹ˆà¸²à¸‡à¸«à¸²à¸)')) + '</div>' +
        '</div><div class="pass-foot"><span>' + esc(L('No ownership transfer', 'à¹„à¸¡à¹ˆà¸¡à¸µà¸à¸²à¸£à¹‚à¸­à¸™à¸ªà¸´à¸—à¸˜à¸´à¹Œ')) + '</span><span class="num">' + esc(gr.id) + '</span></div></div>' +
        U.btn({ label: L('Open storage details', 'à¹€à¸›à¸´à¸”à¸£à¸²à¸¢à¸¥à¸°à¹€à¸­à¸µà¸¢à¸”'), act: 'm-inv-accept', variant: 'primary', size: 'lg', block: true, icon: 'arrowR' }) +
        U.banner({ kind: 'info', text: esc(L('Nickname is a label only â€” it does not verify identity.', 'à¸Šà¸·à¹ˆà¸­à¹€à¸¥à¹ˆà¸™à¹€à¸›à¹‡à¸™à¹€à¸žà¸µà¸¢à¸‡à¸›à¹‰à¸²à¸¢à¸à¸³à¸à¸±à¸š â€” à¹„à¸¡à¹ˆà¹ƒà¸Šà¹ˆà¸à¸²à¸£à¸¢à¸·à¸™à¸¢à¸±à¸™à¸•à¸±à¸§à¸•à¸™')) }) +
        '</div>';
    }
  };

  /* ============ 28 Mock payment ============ */
  screens['28'] = {
    chrome: 'bare', back: '16', backShell: 'kiosk', title: ['Mock payment', 'à¸Šà¸³à¸£à¸°à¹€à¸‡à¸´à¸™à¸ˆà¸³à¸¥à¸­à¸‡'],
    main: function () {
      g();
      var tx = C.activeTx();
      if (!tx) return '<div class="m-main">' + U.empty({ icon: 'card', title: L('Nothing to pay', 'à¹„à¸¡à¹ˆà¸¡à¸µà¸£à¸²à¸¢à¸à¸²à¸£à¹ƒà¸«à¹‰à¸Šà¸³à¸£à¸°') }) + '</div>';
      if (!S.ret.quoteAt) S.ret.quoteAt = C.vnow();
      var hours = C.hoursBetween(tx.depositedAt, tx.billingEnd || C.vnow());
      var quoted = tx.payment === 'paid' ? tx.fee : C.feeFor(tx.weight, hours);
      var pay = tx.payment === 'paid' ? 'paid' : S.demo.pay;
      return '<div class="m-main has-bar reveal od-stack" style="--od-gap:16px">' +
        '<div style="max-width:220px;justify-self:center">' + illo.phone({}) + '</div>' +
        '<div class="center"><div class="caps">' + esc(L('Amount due', 'à¸¢à¸­à¸”à¸Šà¸³à¸£à¸°')) + '</div>' +
        '<div class="h-display num" style="color:var(--brand-ink)">' + esc(C.fmtMoney(quoted.total)) + '</div></div>' +
        U.banner({ kind: 'warn', title: L('Simulated payment â€” no real money moves', 'à¸Šà¸³à¸£à¸°à¹€à¸‡à¸´à¸™à¸ˆà¸³à¸¥à¸­à¸‡ â€” à¹„à¸¡à¹ˆà¸¡à¸µà¹€à¸‡à¸´à¸™à¸ˆà¸£à¸´à¸‡'), text: esc(L('This is a Lockly mock checkout opened from the kiosk QR. Not PromptPay, not a bank.', 'à¸«à¸™à¹‰à¸²à¸Šà¸³à¸£à¸°à¹€à¸‡à¸´à¸™à¸ˆà¸³à¸¥à¸­à¸‡à¸ˆà¸²à¸ QR à¸—à¸µà¹ˆà¸•à¸¹à¹‰ à¹„à¸¡à¹ˆà¹ƒà¸Šà¹ˆ PromptPay à¸«à¸£à¸·à¸­à¸˜à¸™à¸²à¸„à¸²à¸£')) }) +
        (window.location.protocol === 'file:'
          ? U.banner({ kind: 'info', title: L('Opened directly from a file', 'à¹€à¸›à¸´à¸”à¸ˆà¸²à¸à¹„à¸Ÿà¸¥à¹Œà¹‚à¸”à¸¢à¸•à¸£à¸‡'), text: esc(L('After paying, use â€œReturn to kioskâ€ â€” it carries the payment confirmation even without shared storage.', 'à¸«à¸¥à¸±à¸‡à¸Šà¸³à¸£à¸°à¹€à¸‡à¸´à¸™ à¹ƒà¸Šà¹‰à¸›à¸¸à¹ˆà¸¡ â€œà¸à¸¥à¸±à¸šà¹„à¸›à¸—à¸µà¹ˆà¸•à¸¹à¹‰â€ â€” à¸ˆà¸°à¸™à¸³à¸à¸²à¸£à¸¢à¸·à¸™à¸¢à¸±à¸™à¸à¸²à¸£à¸Šà¸³à¸£à¸°à¸à¸¥à¸±à¸šà¸”à¹‰à¸§à¸¢ à¹à¸¡à¹‰à¹„à¸¡à¹ˆà¸¡à¸µà¸—à¸µà¹ˆà¹€à¸à¹‡à¸šà¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸£à¹ˆà¸§à¸¡à¸à¸±à¸™')) }) : '') +
        '<div class="card od-stack" style="--od-gap:8px">' +
        '<div class="caps">' + esc(L('Immutable quote', 'à¹ƒà¸šà¹€à¸ªà¸™à¸­à¸£à¸²à¸„à¸²à¸„à¸‡à¸—à¸µà¹ˆ')) + '</div>' +
        U.kv([
          [L('Base fee', 'à¸„à¹ˆà¸²à¸à¸²à¸™'), '<span class="num">' + esc(C.fmtMoney(quoted.base)) + '</span>'],
          [L('Storage fee', 'à¸„à¹ˆà¸²à¸ˆà¸±à¸”à¹€à¸à¹‡à¸š'), '<span class="num">' + esc(quoted.kg + ' kg Ã— ' + quoted.hours + ' h Ã— ' + C.fmtMoney(quoted.rate)) + '</span>'],
          [L('Session', 'à¹€à¸‹à¸ªà¸Šà¸±à¸™'), '<span class="num">PS-' + esc(tx.id.slice(3)) + '</span>'],
          [L('Expires', 'à¸«à¸¡à¸”à¸­à¸²à¸¢à¸¸'), '<span class="num" data-live="quote" data-at="' + S.ret.quoteAt + '">' + esc(C.fmtCountdown(S.ret.quoteAt + C.CFG.payTtl - C.vnow())) + '</span>']
        ]) + '</div>' +
        (pay === 'paid'
          ? U.banner({ kind: 'ok', title: L('Already paid', 'à¸Šà¸³à¸£à¸°à¹à¸¥à¹‰à¸§'), text: esc(L('Idempotent confirmation â€” you will never be charged twice.', 'à¸¢à¸·à¸™à¸¢à¸±à¸™à¹à¸šà¸š idempotent â€” à¹„à¸¡à¹ˆà¹€à¸£à¸µà¸¢à¸à¹€à¸à¹‡à¸šà¸‹à¹‰à¸³à¹€à¸”à¹‡à¸”à¸‚à¸²à¸”')) })
          : pay === 'failed'
            ? U.banner({ kind: 'danger', title: L('Payment failed', 'à¸Šà¸³à¸£à¸°à¸¥à¹‰à¸¡à¹€à¸«à¸¥à¸§'), text: esc(L('Retry or request a new quote from the kiosk.', 'à¸¥à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆà¸«à¸£à¸·à¸­à¸‚à¸­à¹ƒà¸šà¹€à¸ªà¸™à¸­à¸£à¸²à¸„à¸²à¹ƒà¸«à¸¡à¹ˆà¸ˆà¸²à¸à¸•à¸¹à¹‰')) })
            : pay === 'expired'
              ? U.banner({ kind: 'warn', title: L('Session expired', 'à¹€à¸‹à¸ªà¸Šà¸±à¸™à¸«à¸¡à¸”à¸­à¸²à¸¢à¸¸'), text: esc(L('Return to the kiosk for a new quote.', 'à¸à¸¥à¸±à¸šà¹„à¸›à¸—à¸µà¹ˆà¸•à¸¹à¹‰à¹€à¸žà¸·à¹ˆà¸­à¸‚à¸­à¹ƒà¸šà¹€à¸ªà¸™à¸­à¸£à¸²à¸„à¸²à¹ƒà¸«à¸¡à¹ˆ')) })
              : '') +
        '</div>' +
        '<div class="m-sticky-bar">' +
        (pay === 'paid'
          ? U.btn({ label: L('Return to kiosk', 'à¸à¸¥à¸±à¸šà¹„à¸›à¸—à¸µà¹ˆà¸•à¸¹à¹‰'), act: 'm-pay-return', variant: 'primary', block: true, icon: 'arrowR' })
          : U.btn({ label: L('Confirm simulated payment', 'à¸¢à¸·à¸™à¸¢à¸±à¸™à¸à¸²à¸£à¸Šà¸³à¸£à¸°à¸ˆà¸³à¸¥à¸­à¸‡'), act: 'm-pay-confirm', variant: 'primary', size: 'lg', block: true, icon: 'check', disabled: pay === 'expired' })) +
        '</div>';
    }
  };

  /* ============ 29 Access recovery ============ */
  screens['29'] = {
    chrome: 'bare', back: '02', backShell: 'kiosk', title: ['Access recovery', 'à¸à¸¹à¹‰à¸„à¸·à¸™à¸ªà¸´à¸—à¸˜à¸´à¹Œà¸à¸²à¸£à¹€à¸‚à¹‰à¸²à¸–à¸¶à¸‡'],
    main: function () {
      g();
      var m = S.mobile.recMethod || 'code';
      var tx = C.activeTx();
      var body = '';
      if (m === 'code') {
        var tries = S.mobile.recTries || 0;
        var limited = tries >= 3 && !S.mobile.recLifted;
        body = '<div class="card od-stack" style="--od-gap:12px">' +
          '<div class="caps">' + esc(L('Recovery code', 'à¸£à¸«à¸±à¸ªà¸à¸¹à¹‰à¸„à¸·à¸™')) + '</div>' +
          U.field({ bind: 'mobile.recInput', label: L('Enter your recovery code', 'à¹ƒà¸ªà¹ˆà¸£à¸«à¸±à¸ªà¸à¸¹à¹‰à¸„à¸·à¸™'), value: S.mobile.recInput || '', ph: 'LKRC-XXXX-XXXX', invalid: !!S.mobile.recErr, err: S.mobile.recErr || '', help: L('From your claim screen â€” one use, then rotated.', 'à¸ˆà¸²à¸à¸«à¸™à¹‰à¸²à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œ â€” à¹ƒà¸Šà¹‰à¸„à¸£à¸±à¹‰à¸‡à¹€à¸”à¸µà¸¢à¸§à¹à¸¥à¹‰à¸§à¹€à¸›à¸¥à¸µà¹ˆà¸¢à¸™à¸£à¸«à¸±à¸ª') }) +
          (limited ? U.banner({ kind: 'warn', text: esc(L('Too many attempts â€” wait before trying again.', 'à¸žà¸¢à¸²à¸¢à¸²à¸¡à¸¡à¸²à¸à¹€à¸à¸´à¸™à¹„à¸› â€” à¸£à¸­à¸ªà¸±à¸à¸„à¸£à¸¹à¹ˆà¸à¹ˆà¸­à¸™à¸¥à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆ')) }) : '') +
          U.btn({ label: L('Redeem code', 'à¹ƒà¸Šà¹‰à¸£à¸«à¸±à¸ªà¸à¸¹à¹‰à¸„à¸·à¸™'), act: 'm-rec-redeem', variant: 'primary', block: true, icon: 'key', disabled: limited }) +
          '</div>';
      } else if (m === 'device') {
        body = owner()
          ? '<div class="card od-stack center" style="--od-gap:12px">' +
            '<div class="caps">' + esc(L('Trusted-device transfer', 'à¹‚à¸­à¸™à¹„à¸›à¸­à¸¸à¸›à¸à¸£à¸“à¹Œà¸—à¸µà¹ˆà¹€à¸Šà¸·à¹ˆà¸­à¸–à¸·à¸­')) + '</div>' +
            '<div class="qr-frame">' + window.LocklyQR.svg('https://lockly.demo/xfer/' + (tx ? tx.id : 'none') + '-1time', { label: L('Transfer QR', 'QR à¹‚à¸­à¸™à¸ªà¸´à¸—à¸˜à¸´à¹Œ') }) + '</div>' +
            '<div class="small">' + esc(L('Open this on your already-signed-in device. Single-use token.', 'à¹€à¸›à¸´à¸”à¸šà¸™à¸­à¸¸à¸›à¸à¸£à¸“à¹Œà¸—à¸µà¹ˆà¹€à¸‚à¹‰à¸²à¸ªà¸¹à¹ˆà¸£à¸°à¸šà¸šà¹à¸¥à¹‰à¸§ à¹‚à¸—à¹€à¸„à¹‡à¸™à¹ƒà¸Šà¹‰à¸„à¸£à¸±à¹‰à¸‡à¹€à¸”à¸µà¸¢à¸§')) + '</div></div>'
          : U.banner({ kind: 'info', title: L('Start from a signed-in device', 'à¹€à¸£à¸´à¹ˆà¸¡à¸ˆà¸²à¸à¸­à¸¸à¸›à¸•à¸£à¸—à¸µà¹ˆà¹€à¸‚à¹‰à¸²à¸ªà¸¹à¹ˆà¸£à¸°à¸šà¸šà¹à¸¥à¹‰à¸§'), text: esc(L('Transfer requires an authenticated owner session first.', 'à¸à¸²à¸£à¹‚à¸­à¸™à¸•à¹‰à¸­à¸‡à¸¡à¸µà¹€à¸‹à¸ªà¸Šà¸±à¸™à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡à¸—à¸µà¹ˆà¸¢à¸·à¸™à¸¢à¸±à¸™à¹à¸¥à¹‰à¸§à¸à¹ˆà¸­à¸™')) });
      } else {
        var cs = S.db.cases.find(function (c) { return c.id === S.mobile.recCase; });
        body = '<div class="card od-stack" style="--od-gap:12px">' +
          '<div class="caps">' + esc(L('Assisted recovery', 'à¸à¸¹à¹‰à¸„à¸·à¸™à¹à¸šà¸šà¸Šà¹ˆà¸§à¸¢à¹€à¸«à¸¥à¸·à¸­')) + '</div>' +
          '<p class="small">' + esc(L('Storage ID or item photo alone never proves ownership. An admin reviews independent evidence.', 'à¹€à¸¥à¸‚à¸—à¸µà¹ˆà¸à¸²à¸£à¸à¸²à¸à¸«à¸£à¸·à¸­à¸£à¸¹à¸›à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸­à¸¢à¹ˆà¸²à¸‡à¹€à¸”à¸µà¸¢à¸§à¹„à¸¡à¹ˆà¸žà¸´à¸ªà¸¹à¸ˆà¸™à¹Œà¸„à¸§à¸²à¸¡à¹€à¸›à¹‡à¸™à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡ à¹à¸­à¸”à¸¡à¸´à¸™à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸«à¸¥à¸±à¸à¸à¸²à¸™à¸­à¸´à¸ªà¸£à¸°')) + '</p>' +
          U.field({ bind: 'mobile.recReason', label: L('What happened?', 'à¹€à¸à¸´à¸”à¸­à¸°à¹„à¸£à¸‚à¸¶à¹‰à¸™'), value: S.mobile.recReason || '', ph: L('e.g. phone lost with session', 'à¹€à¸Šà¹ˆà¸™ à¸—à¸³à¹‚à¸—à¸£à¸¨à¸±à¸žà¸—à¹Œà¸«à¸²à¸¢à¸žà¸£à¹‰à¸­à¸¡à¹€à¸‹à¸ªà¸Šà¸±à¸™') }) +
          U.btn({ label: L('Submit request', 'à¸ªà¹ˆà¸‡à¸„à¸³à¸‚à¸­'), act: 'm-rec-assist', variant: 'primary', block: true, icon: 'send' }) +
          (cs ? U.banner({ kind: cs.status === 'pending' ? 'info' : 'ok', title: L('Request ' + cs.id + ' â€” ' + cs.status, 'à¸„à¸³à¸‚à¸­ ' + cs.id + ' â€” ' + cs.status), text: esc(L('Admin reviews verified evidence before any access is restored.', 'à¹à¸­à¸”à¸¡à¸´à¸™à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸«à¸¥à¸±à¸à¸à¸²à¸™à¸à¹ˆà¸­à¸™à¸„à¸·à¸™à¸ªà¸´à¸—à¸˜à¸´à¹Œà¸—à¸¸à¸à¸„à¸£à¸±à¹‰à¸‡')) }) : '') +
          (S.demo.evidence === 'insufficient' && cs ? U.banner({ kind: 'danger', title: L('Evidence insufficient', 'à¸«à¸¥à¸±à¸à¸à¸²à¸™à¹„à¸¡à¹ˆà¹€à¸žà¸µà¸¢à¸‡à¸žà¸­'), text: esc(L('Approval is disabled. If you used a shared link, ask the owner for a new one.', 'à¸›à¸¸à¹ˆà¸¡à¸­à¸™à¸¸à¸¡à¸±à¸•à¸´à¸–à¸¹à¸à¸›à¸´à¸” à¸«à¸²à¸à¹ƒà¸Šà¹‰à¸¥à¸´à¸‡à¸à¹Œà¹à¸Šà¸£à¹Œ à¸‚à¸­à¸¥à¸´à¸‡à¸à¹Œà¹ƒà¸«à¸¡à¹ˆà¸ˆà¸²à¸à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡')) }) : '') +
          '</div>';
      }
      return '<div class="m-main reveal od-stack" style="--od-gap:16px">' +
        '<div style="max-width:220px;justify-self:center">' + illo.key() + '</div>' +
        '<h1 class="h2 center">' + esc(L('Recover your access', 'à¸à¸¹à¹‰à¸„à¸·à¸™à¸à¸²à¸£à¹€à¸‚à¹‰à¸²à¸–à¸¶à¸‡à¸‚à¸­à¸‡à¸„à¸¸à¸“')) + '</h1>' +
        (shared() ? U.banner({ kind: 'info', text: esc(L('Shared user? Request a new link from the owner instead.', 'à¹€à¸›à¹‡à¸™à¸œà¸¹à¹‰à¹ƒà¸Šà¹‰à¹à¸Šà¸£à¹Œ? à¸‚à¸­à¸¥à¸´à¸‡à¸à¹Œà¹ƒà¸«à¸¡à¹ˆà¸ˆà¸²à¸à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡à¹à¸—à¸™')) }) : '') +
        U.tabs([
          { id: 'code', label: L('Recovery code', 'à¸£à¸«à¸±à¸ªà¸à¸¹à¹‰à¸„à¸·à¸™') },
          { id: 'device', label: L('Trusted device', 'à¸­à¸¸à¸›à¸à¸£à¸“à¹Œà¹€à¸Šà¸·à¹ˆà¸­à¸–à¸·à¸­') },
          { id: 'assist', label: L('Assisted', 'à¸Šà¹ˆà¸§à¸¢à¹€à¸«à¸¥à¸·à¸­') }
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
  acts['m-qr-refresh'] = function () { g(); S.mobile.qrAt = C.vnow(); C.toast(L('Fresh pickup token issued', 'à¸­à¸­à¸à¹‚à¸—à¹€à¸„à¹‡à¸™à¸£à¸±à¸šà¸‚à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆ')); C.render(); };
  acts['m-qr-expand'] = function () { S.modal = 'qrfull'; C.render(); };
  acts['m-receipt'] = function (val) { g(); S.mobile.recId = val; C.go('25'); };
  acts['m-receipt-export'] = function () { C.toast(L('PNG/PDF export is not supported in this prototype â€” receipt stays on screen.', 'à¹„à¸¡à¹ˆà¸£à¸­à¸‡à¸£à¸±à¸šà¸à¸²à¸£à¸ªà¹ˆà¸‡à¸­à¸­à¸ PNG/PDF à¹ƒà¸™à¸•à¹‰à¸™à¹à¸šà¸šà¸™à¸µà¹‰ â€” à¹ƒà¸šà¹€à¸ªà¸£à¹‡à¸ˆà¹à¸ªà¸”à¸‡à¸šà¸™à¸ˆà¸­à¹€à¸—à¹ˆà¸²à¸™à¸±à¹‰à¸™'), 'err'); };
  acts['m-share-open'] = function () { g(); S.mobile.shareNick = ''; S.mobile.shareErr = ''; S.modal = 'share'; C.render(); };
  acts['m-share-create'] = function () {
    g();
    var tx = owner(); if (!tx) return;
    var nick = (S.mobile.shareNick || '').trim();
    if (nick.length > 24) { S.mobile.shareErr = L('Nickname too long (max 24)', 'à¸Šà¸·à¹ˆà¸­à¹€à¸¥à¹ˆà¸™à¸¢à¸²à¸§à¹€à¸à¸´à¸™à¹„à¸› (à¸ªà¸¹à¸‡à¸ªà¸¸à¸” 24)'); C.render(); return; }
    var id = 'SH-00' + (32 + S.db.grants.length);
    S.db.grants.unshift({ id: id, nickname: nick || L('Friend', 'à¹€à¸žà¸·à¹ˆà¸­à¸™'), storage: tx.id, status: 'active', createdAt: C.vnow(), expiresAt: C.vnow() + 24 * 3600000, used: false });
    C.audit('Share link ' + id + ' created', 'à¸ªà¸£à¹‰à¸²à¸‡à¸¥à¸´à¸‡à¸à¹Œà¹à¸Šà¸£à¹Œ ' + id);
    S.modal = null;
    C.toast(L('Share link created â€” send the PIN separately', 'à¸ªà¸£à¹‰à¸²à¸‡à¸¥à¸´à¸‡à¸à¹Œà¹à¸¥à¹‰à¸§ â€” à¸ªà¹ˆà¸‡ PIN à¹à¸¢à¸à¸•à¹ˆà¸²à¸‡à¸«à¸²à¸'));
    C.render();
  };
  acts['m-share-copy'] = function (val) {
    var url = 'https://lockly.demo/s/' + val;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url);
    } catch (e) { /* sandbox may block clipboard */ }
    C.toast(L('Link copied', 'à¸„à¸±à¸”à¸¥à¸­à¸à¸¥à¸´à¸‡à¸à¹Œà¹à¸¥à¹‰à¸§'));
  };
  acts['m-share-test'] = function () { g(); S.mobile.invStatus = 'idle'; C.go('27'); };
  acts['m-share-revoke'] = function (val) { S.modal = 'revoke:' + val; C.render(); };
  acts['m-share-revoke-confirm'] = function (val) {
    g();
    var gr = S.db.grants.find(function (x) { return x.id === val; });
    if (gr) { gr.status = 'revoked'; gr.revokedAt = C.vnow(); }
    C.audit('Share ' + val + ' revoked', 'à¹€à¸žà¸´à¸à¸–à¸­à¸™à¹à¸Šà¸£à¹Œ ' + val);
    S.modal = null;
    C.toast(L('Revoked â€” related grants invalidated', 'à¹€à¸žà¸´à¸à¸–à¸­à¸™à¹à¸¥à¹‰à¸§ â€” à¸ªà¸´à¸—à¸˜à¸´à¹Œà¸—à¸µà¹ˆà¹€à¸à¸µà¹ˆà¸¢à¸§à¸–à¸¹à¸à¸¢à¸à¹€à¸¥à¸´à¸'));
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
      C.toast(L('Payment confirmed â€” return to the kiosk', 'à¸¢à¸·à¸™à¸¢à¸±à¸™à¸à¸²à¸£à¸Šà¸³à¸£à¸° â€” à¸à¸¥à¸±à¸šà¹„à¸›à¸—à¸µà¹ˆà¸•à¸¹à¹‰'));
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
      C.audit('Recovery code redeemed (auto)', 'à¹ƒà¸Šà¹‰à¸£à¸«à¸±à¸ªà¸à¸¹à¹‰à¸„à¸·à¸™ (à¸­à¸±à¸•à¹‚à¸™à¸¡à¸±à¸•à¸´)');
      C.toast(L('Access restored â€” welcome back', 'à¸„à¸·à¸™à¸ªà¸´à¸—à¸˜à¸´à¹Œà¹à¸¥à¹‰à¸§ â€” à¸¢à¸´à¸™à¸”à¸µà¸•à¹‰à¸­à¸™à¸£à¸±à¸š'));
      C.go('20');
      return;
    }
    S.mobile.recTries = (S.mobile.recTries || 0) + 1;
    S.mobile.recErr = S.mobile.recTries >= 3
      ? L('Too many attempts', 'à¸žà¸¢à¸²à¸¢à¸²à¸¡à¸¡à¸²à¸à¹€à¸à¸´à¸™à¹„à¸›')
      : L('Invalid code', 'à¸£à¸«à¸±à¸ªà¹„à¸¡à¹ˆà¸–à¸¹à¸à¸•à¹‰à¸­à¸‡');
    C.render();
  };
  acts['m-rec-assist'] = function () {
    g();
    var reason = (S.mobile.recReason || '').trim();
    if (!reason) { S.mobile.recErr = L('Describe what happened', 'à¸à¸£à¸¸à¸“à¸²à¸­à¸˜à¸´à¸šà¸²à¸¢à¸ªà¸´à¹ˆà¸‡à¸—à¸µà¹ˆà¹€à¸à¸´à¸”à¸‚à¸¶à¹‰à¸™'); C.render(); return; }
    var id = 'REC-' + (202 + S.db.cases.filter(function (c) { return c.method === 'assisted'; }).length);
    S.db.cases.unshift({
      id: id, method: 'assisted', status: 'pending', storage: C.activeTx() ? C.activeTx().id : 'LK-000129',
      reason: { en: reason, th: reason }, createdAt: C.vnow(),
      evidence: [{ k: { en: 'Claimant statement', th: 'à¸„à¸³à¸Šà¸µà¹‰à¹à¸ˆà¸‡' }, v: { en: 'Awaiting review', th: 'à¸£à¸­à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸š' }, ok: false }],
      notes: ''
    });
    S.mobile.recCase = id; S.mobile.recReason = '';
    C.toast(L('Request submitted for review', 'à¸ªà¹ˆà¸‡à¸„à¸³à¸‚à¸­à¹€à¸žà¸·à¹ˆà¸­à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¹à¸¥à¹‰à¸§'));
    C.render();
  };

  /* modals */
  modals['share'] = function () {
    return U.modal('m-share', L('Create share link', 'à¸ªà¸£à¹‰à¸²à¸‡à¸¥à¸´à¸‡à¸à¹Œà¹à¸Šà¸£à¹Œ'),
      U.field({ bind: 'mobile.shareNick', label: L('Nickname (optional)', 'à¸Šà¸·à¹ˆà¸­à¹€à¸¥à¹ˆà¸™ (à¹„à¸¡à¹ˆà¸šà¸±à¸‡à¸„à¸±à¸š)'), value: S.mobile.shareNick || '', ph: L('e.g. Roommate', 'à¹€à¸Šà¹ˆà¸™ à¹€à¸žà¸·à¹ˆà¸­à¸™à¸£à¹ˆà¸§à¸¡à¸«à¹‰à¸­à¸‡'), err: S.mobile.shareErr || '' }) +
      '<p class="caption">' + esc(L('Nickname is a label only â€” it is not verified identity.', 'à¸Šà¸·à¹ˆà¸­à¹€à¸¥à¹ˆà¸™à¹€à¸›à¹‡à¸™à¸›à¹‰à¸²à¸¢à¸à¸³à¸à¸±à¸šà¹€à¸—à¹ˆà¸²à¸™à¸±à¹‰à¸™ â€” à¹„à¸¡à¹ˆà¹ƒà¸Šà¹ˆà¸à¸²à¸£à¸¢à¸·à¸™à¸¢à¸±à¸™à¸•à¸±à¸§à¸•à¸™')) + '</p>',
      '<div class="btn-row" style="justify-content:flex-end">' +
      U.btn({ label: L('Cancel', 'à¸¢à¸à¹€à¸¥à¸´à¸'), act: 'modal-close', variant: 'outline' }) +
      U.btn({ label: L('Create', 'à¸ªà¸£à¹‰à¸²à¸‡'), act: 'm-share-create', variant: 'primary' }) + '</div>');
  };
  modals['revoke'] = function () {
    var id = (S.modal || '').split(':')[1];
    return U.modal('m-revoke', L('Revoke this link?', 'à¹€à¸žà¸´à¸à¸–à¸­à¸™à¸¥à¸´à¸‡à¸à¹Œà¸™à¸µà¹‰à¸«à¸£à¸·à¸­à¹„à¸¡à¹ˆ'),
      '<p>' + esc(L('Related grants and tokens stop working. Active physical flows are handled safely.', 'à¸ªà¸´à¸—à¸˜à¸´à¹Œà¹à¸¥à¸°à¹‚à¸—à¹€à¸„à¹‡à¸™à¸—à¸µà¹ˆà¹€à¸à¸µà¹ˆà¸¢à¸§à¸‚à¹‰à¸­à¸‡à¸ˆà¸°à¸«à¸¢à¸¸à¸”à¸—à¸³à¸‡à¸²à¸™ à¸‚à¸±à¹‰à¸™à¸•à¸­à¸™à¸à¸²à¸¢à¸ à¸²à¸žà¸—à¸µà¹ˆà¸à¸³à¸¥à¸±à¸‡à¸”à¸³à¹€à¸™à¸´à¸™à¸­à¸¢à¸¹à¹ˆà¸ˆà¸°à¸ˆà¸±à¸”à¸à¸²à¸£à¸­à¸¢à¹ˆà¸²à¸‡à¸›à¸¥à¸­à¸”à¸ à¸±à¸¢')) + '</p>',
      '<div class="btn-row" style="justify-content:flex-end">' +
      U.btn({ label: L('Keep link', 'à¹€à¸à¹‡à¸šà¸¥à¸´à¸‡à¸à¹Œ'), act: 'modal-close', variant: 'outline' }) +
      U.btn({ label: L('Revoke', 'à¹€à¸žà¸´à¸à¸–à¸­à¸™'), act: 'm-share-revoke-confirm', val: id, variant: 'danger' }) + '</div>');
  };
  modals['transfer'] = function () {
    return U.modal('m-transfer', L('Transfer owner access', 'à¹‚à¸­à¸™à¸ªà¸´à¸—à¸˜à¸´à¹Œà¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡'),
      '<p>' + esc(L('Owner transfer happens through the trusted-device flow in Access Recovery â€” it is not the same as a share link.', 'à¸à¸²à¸£à¹‚à¸­à¸™à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡à¸—à¸³à¸œà¹ˆà¸²à¸™à¸‚à¸±à¹‰à¸™à¸•à¸­à¸™à¸­à¸¸à¸›à¸à¸£à¸“à¹Œà¹€à¸Šà¸·à¹ˆà¸­à¸–à¸·à¸­à¹ƒà¸™à¸à¸²à¸£à¸à¸¹à¹‰à¸„à¸·à¸™à¸ªà¸´à¸—à¸˜à¸´à¹Œ â€” à¹„à¸¡à¹ˆà¹€à¸«à¸¡à¸·à¸­à¸™à¸¥à¸´à¸‡à¸à¹Œà¹à¸Šà¸£à¹Œ')) + '</p>',
      '<div class="btn-row" style="justify-content:flex-end">' +
      U.btn({ label: L('Not now', 'à¹„à¸§à¹‰à¸à¹ˆà¸­à¸™'), act: 'modal-close', variant: 'outline' }) +
      U.btn({ label: L('Open recovery', 'à¹€à¸›à¸´à¸”à¸à¸²à¸£à¸à¸¹à¹‰à¸„à¸·à¸™'), act: 'm-recover', variant: 'primary' }) + '</div>');
  };
  modals['qrfull'] = function () {
    var tx = owner() || C.activeTx();
    var url = (window.LocklyLive && window.LocklyLive.active ? window.LocklyLive.pickupUrl('https://lockly.demo/p/' + (tx ? tx.pickup || 'PK' : 'none')) : 'https://lockly.demo/p/' + (tx ? tx.pickup || 'PK' : 'none'));
    return U.modal('m-qrfull', L('Pickup QR â€” full screen', 'QR à¸£à¸±à¸šà¸‚à¸­à¸‡ â€” à¹€à¸•à¹‡à¸¡à¸ˆà¸­'),
      '<div class="center od-stack" style="--od-gap:12px">' +
      '<div class="qr-frame" style="padding:24px">' + window.LocklyQR.svg(url, { label: L('Pickup QR', 'QR à¸£à¸±à¸šà¸‚à¸­à¸‡') }) + '</div>' +
      '<div class="small">' + esc(L('Hold steady for the kiosk scanner', 'à¸–à¸·à¸­à¸™à¸´à¹ˆà¸‡ à¹† à¹ƒà¸«à¹‰à¸ªà¹à¸à¸™à¹€à¸™à¸­à¸£à¹Œà¸•à¸¹à¹‰à¸ªà¹à¸à¸™')) + '</div></div>',
      U.btn({ label: L('Close', 'à¸›à¸´à¸”'), act: 'modal-close', variant: 'primary' }));
  };

})();

