/* Lockly app runtime — shells, chrome, navigator, demo panel, events, live ticks. */
(function () {
  'use strict';
  var C = window.LocklyCore, U = window.LocklyUI, G = window.LocklyG;
  var esc = C.esc, L = C.L, I = G.I;
  var screens, acts, modals;
  var APP = (document.body && document.body.getAttribute('data-app')) || 'kiosk';
  var APP_DEFAULT = APP === 'mobile' ? '20' : APP === 'admin' ? '30' : '01';

  /* ---------------- path helpers ---------------- */
  function getPath(obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, obj);
  }
  function setPath(obj, path, val) {
    var keys = path.split('.');
    var last = keys.pop();
    var tgt = keys.reduce(function (o, k) { return o == null ? o : o[k]; }, obj);
    if (tgt) tgt[last] = val;
  }

  /* ---------------- chrome ---------------- */
  var ADMIN_NAV = [
    ['31', 'dash', 'Overview', 'ภาพรวม'],
    ['32', 'box', 'Lockers', 'จัดการตู้'],
    ['33', 'activity', 'IoT monitoring', 'ติดตาม IoT'],
    ['34', 'clipboard', 'Transactions', 'ธุรกรรม'],
    ['35', 'card', 'Payments & analytics', 'ชำระและวิเคราะห์'],
    ['36', 'bot', 'AI inspections', 'ตรวจสอบ AI'],
    ['37', 'siren', 'Alerts & security', 'แจ้งเตือน'],
    ['38', 'life', 'Recovery', 'กู้คืนสิทธิ์'],
    ['39', 'settings', 'Settings', 'การตั้งค่า']
  ];

  function langThemeCtrls() {
    return '<div class="ctrl-group">' +
      '<button type="button" class="ctrl-btn" data-act="ui-lang" data-fk="lang" aria-label="' + esc(L('Switch language', 'สลับภาษา')) + '" title="' + esc(L('Switch language', 'สลับภาษา')) + '">' +
      I('globe') + '<span>' + (S.lang === 'th' ? 'EN' : 'TH') + '</span></button>' +
      '<button type="button" class="ctrl-btn" data-act="ui-theme" data-fk="theme" aria-label="' + esc(L('Toggle theme', 'สลับธีม')) + '" title="' + esc(L('Toggle theme', 'สลับธีม')) + '">' +
      I(S.theme === 'light' ? 'moon' : 'sun') + '</button></div>';
  }

  var S;
  function offlineBanner() {
    if (S.demo.net !== 'offline') return '';
    return '<div style="padding:8px 16px">' + U.banner({ kind: 'danger', title: L('Network offline', 'เครือข่ายออฟไลน์'), text: esc(L('Flows pause safely — records persist; no optimistic completion.', 'ขั้นตอนหยุดอย่างปลอดภัย — บันทึกยังอยู่ ไม่แจ้งสำเร็จล่วงหน้า')) }) + '</div>';
  }

  function kioskChrome(def) {
    var a = C.locker01();
    return '<div class="shell shell-kiosk">' +
      '<header class="k-header">' +
      '<div class="brand-mark">' + I('lock') + '<span class="brand-word">Lockly</span>' +
      '<span class="chip ' + (a.status === 'available' ? 'chip-ok' : a.status === 'occupied' ? 'chip-brand' : 'chip-warn') + '" style="margin-left:8px"><span class="dot"></span>' +
      esc(a.status === 'available' ? L('1 available', 'ว่าง 1 ตู้') : a.status === 'occupied' ? L('Occupied · retrieval open', 'มีของ · รับคืนได้') : L('Unavailable', 'ใช้ไม่ได้')) + '</span></div>' +
      '<div class="ctrl-group">' + langThemeCtrls() +
      '<button type="button" class="ctrl-btn" data-act="k-help" data-fk="kh">' + I('help') + '<span>' + esc(L('Help', 'ช่วยเหลือ')) + '</span></button></div>' +
      '</header>' + offlineBanner() +
      '<main class="k-main" id="main">' + def.main() + '</main>' +
      (def.footer ? def.footer() : '') +
      '</div>';
  }

  function mobileChrome(def) {
    var title = def.title ? def.title[S.lang === 'th' ? 1 : 0] : '';
    var back = def.back
      ? '<button type="button" class="ctrl-btn" data-act="' + (def.backShell ? 'm-go-kiosk' : 'm-go') + '" data-val="' + def.back + '" data-fk="mback" aria-label="' + esc(L('Back', 'กลับ')) + '">' + I('chevL') + '</button>'
      : '<span class="od-spacer" style="width:44px"></span>';
    return '<div class="shell shell-mobile"><div class="m-frame">' +
      '<header class="m-header">' + back +
      '<span class="m-title">' + esc(title) + '</span>' + langThemeCtrls() + '</header>' +
      offlineBanner() +
      '<main class="m-main-host">' + def.main() + '</main>' +
      (def.nav ? (function () {
        var active = def.nav;
        return '<nav class="m-bottom-nav" aria-label="' + esc(L('Owner navigation', 'เมนูเจ้าของ')) + '">' +
          '<button type="button" data-act="m-go" data-val="20" data-fk="nv20" aria-current="' + (active === 'storage') + '">' +
          I('box') + '<span>' + esc(L('Storage', 'รายการฝาก')) + '</span></button>' +
          '<button type="button" data-act="m-go" data-val="24" data-fk="nv24" aria-current="' + (active === 'history') + '">' +
          I('history') + '<span>' + esc(L('History', 'ประวัติ')) + '</span></button></nav>';
      })() : '') +
      '</div></div>';
  }

  function bareChrome(def) {
    var title = def.title ? def.title[S.lang === 'th' ? 1 : 0] : '';
    var back = def.back
      ? '<button type="button" class="ctrl-btn" data-act="' + (def.backShell === 'kiosk' ? 'm-go-kiosk' : 'm-go') + '" data-val="' + def.back + '" data-fk="bback" aria-label="' + esc(L('Back', 'กลับ')) + '">' + I('chevL') + '</button>'
      : '<span class="od-spacer" style="width:44px"></span>';
    return '<div class="shell shell-mobile"><div class="m-frame">' +
      '<header class="m-header">' + back + '<span class="m-title">' + esc(title) + '</span>' + langThemeCtrls() + '</header>' +
      offlineBanner() + def.main() + '</div></div>';
  }

  function notifPop() {
    var open = S.db.incidents.filter(function (i) { return i.status !== 'resolved'; }).slice(0, 4);
    return '<div class="notif-pop panel" role="dialog" aria-label="' + esc(L('Notifications', 'การแจ้งเตือน')) + '">' +
      '<div class="caps">' + esc(L('Notifications', 'การแจ้งเตือน')) + '</div>' +
      (open.length ? open.map(function (i) {
        return '<div class="notif-item"><span class="dot" style="color:' + (i.severity === 'critical' ? 'var(--danger)' : 'var(--warn-strong)') + '"></span>' +
          '<span class="small od-fill">' + esc(L(i.kind.en, i.kind.th)) + '</span>' +
          '<span class="caption num nowrap">' + esc(C.fmtTime(i.at)) + '</span></div>';
      }).join('') : '<div class="small muted">' + esc(L('No open alerts', 'ไม่มีแจ้งเตือนค้าง')) + '</div>') +
      '<button type="button" class="btn btn-outline btn-sm btn-block" data-act="admin-notif-view" data-fk="nvall">' +
      esc(L('View alerts center', 'เปิดศูนย์แจ้งเตือน')) + '</button></div>';
  }

  function adminChrome(def) {
    var openInc = S.db.incidents.filter(function (i) { return i.status !== 'resolved'; }).length;
    var title = def.title ? def.title[S.lang === 'th' ? 1 : 0] : '';
    return '<div class="shell shell-admin' + (S.admin.collapsed ? ' is-collapsed' : '') + (S.admin.drawer ? ' drawer-open' : '') + '">' +
      '<aside class="a-sidebar">' +
      '<div class="brand-mark">' + I('lock') + '<span class="brand-word">Lockly Admin</span></div>' +
      '<nav class="a-nav" aria-label="' + esc(L('Admin navigation', 'เมนูแอดมิน')) + '">' +
      ADMIN_NAV.map(function (n) {
        return '<button type="button" data-act="admin-go" data-val="' + n[0] + '" data-fk="an' + n[0] + '" aria-current="' + (S.screen === n[0] ? 'page' : 'false') + '">' +
          I(n[1]) + '<span class="nav-label">' + esc(L(n[2], n[3])) + '</span>' +
          (n[0] === '37' && openInc ? '<span class="count-badge" style="margin-left:auto">' + openInc + '</span>' : '') + '</button>';
      }).join('') + '</nav>' +
      '<div class="a-side-foot"><span class="who">admin@lockly.demo</span><span>' + esc(L('Role: administrator', 'บทบาท: แอดมิน')) + '</span>' +
      '<button type="button" class="btn btn-sm btn-outline" data-act="admin-logout" data-fk="alo" style="background:transparent;color:#CCFBF1;border-color:rgba(255,255,255,.3)">' + I('logout') + esc(L('Log out', 'ออกจากระบบ')) + '</button></div>' +
      '</aside>' +
      '<div class="a-content">' +
      '<header class="a-topbar">' +
      '<div class="od-row" style="gap:10px">' +
      '<button type="button" class="ctrl-btn drawer-toggle" data-act="admin-drawer" data-fk="adraw" aria-label="' + esc(L('Menu', 'เมนู')) + '" title="' + esc(L('Menu', 'เมนู')) + '">' + I('menu') + '</button>' +
      '<button type="button" class="ctrl-btn" data-act="admin-collapse" data-fk="acol" aria-label="' + esc(L('Collapse sidebar', 'ย่อแถบข้าง')) + '" title="' + esc(L('Collapse sidebar', 'ย่อแถบข้าง')) + '">' + I('menu') + '</button>' +
      '<div class="a-crumbs"><span>Lockly</span>' + I('chevR') + '<span class="crumb-current">' + esc(title) + '</span></div></div>' +
      '<div class="ctrl-group">' +
      '<div class="notif-wrap"><button type="button" class="ctrl-btn" data-act="admin-notif" data-fk="anbell" aria-haspopup="true" aria-expanded="' + !!S.admin.notifOpen + '" aria-label="' + esc(L('Notifications', 'การแจ้งเตือน')) + '" title="' + esc(L('Notifications', 'การแจ้งเตือน')) + '">' + I('bell') +
      (openInc ? '<span class="count-badge">' + openInc + '</span>' : '') + '</button>' +
      (S.admin.notifOpen ? notifPop() : '') + '</div>' +
      langThemeCtrls() +
      '<span class="chip">' + I('user') + ' admin@lockly.demo</span></div>' +
      '</header>' + offlineBanner() +
      '<main class="a-main" id="main">' + def.main() + '</main></div></div>';
  }

  /* ---------------- overlays ---------------- */
  function navigatorPanel() {
    if (!S.navOpen) return '<button type="button" id="nav-fab" data-act="nav-toggle" data-fk="navfab">' + I('dash') + esc(L('Screens', 'หน้าจอ')) + '</button>';
    function group(title, from, to) {
      var ids = [];
      for (var i = from; i <= to; i++) {
        var id = String(i).padStart(2, '0');
        if (screens[id]) ids.push(id);
      }
      if (!ids.length) return '';
      var out = '<div><div class="nav-group-title">' + esc(title) + '</div><div class="nav-grid">';
      ids.forEach(function (id) {
        var def = screens[id];
        out += '<button type="button" class="nav-item" data-act="nav-go" data-val="' + id + '" data-fk="nv' + id + '" aria-current="' + (S.screen === id) + '">' +
          '<span class="nav-id">' + id + '</span><span class="nav-name">' + esc(def.title ? def.title[S.lang === 'th' ? 1 : 0] : id) + '</span></button>';
      });
      return out + '</div></div>';
    }
    function otherApps() {
      var links = [];
      if (APP !== 'kiosk') links.push(['index.html', '01–19', 'Kiosk', 'ตู้']);
      if (APP !== 'mobile') links.push(['mobile.html', '20–29', 'Mobile companion', 'แอปคู่หู']);
      if (APP !== 'admin') links.push(['admin.html', '30–39', 'Admin', 'แอดมิน']);
      if (!links.length) return '';
      return '<div><div class="nav-group-title">' + esc(L('Open in', 'เปิดใน')) + '</div><div class="nav-grid">' +
        links.map(function (l) {
          return '<a class="nav-item" href="' + l[0] + '"><span class="nav-id">' + l[1] + '</span>' +
            '<span class="nav-name">' + esc(L(l[2], l[3])) + '</span></a>';
        }).join('') + '</div></div>';
    }
    return '<button type="button" id="nav-fab" data-act="nav-toggle" data-fk="navfab">' + I('dash') + esc(L('Close navigator', 'ปิดรายการหน้า')) + '</button>' +
      '<div class="nav-panel" role="dialog" aria-label="' + esc(L('Design navigator — preview & testing', 'ตัวนำทางดีไซน์ — พรีวิวและทดสอบ')) + '">' +
      '<div class="od-row" style="justify-content:space-between"><strong>' + esc(L('Design navigator (preview & testing)', 'ตัวนำทางดีไซน์ (พรีวิวและทดสอบ)')) + '</strong>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="nav-toggle" data-fk="navx">' + I('x') + esc(L('Close', 'ปิด')) + '</button></div>' +
      group(L('Kiosk', 'ตู้'), 1, 19) + group(L('Commercial', 'โฆษณา'), 40, 40) +
      group(L('Mobile companion', 'แอปคู่หู'), 20, 25) +
      group(L('Supporting links', 'ลิงก์สนับสนุน'), 26, 29) + group(L('Admin', 'แอดมิน'), 30, 39) +
      otherApps() + '</div>';
  }

  function demoPanel() {
    if (!S.demoOpen) return '<button type="button" id="demo-fab" data-act="demo-toggle" data-fk="demofab">' + I('sliders') + esc(L('Demo panel', 'แผงเดโม')) + '</button>';
    var tx = C.activeTx();
    function sel(label, bind, val, opts) {
      return '<div class="demo-row"><label class="field-label" for="d-' + bind + '">' + esc(label) + '</label>' +
        '<select class="select" id="d-' + bind + '" data-bind="' + bind + '" data-fk="d-' + bind + '">' +
        opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(val) === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></div>';
    }
    return '<button type="button" id="demo-fab" data-act="demo-toggle" data-fk="demofab">' + I('sliders') + esc(L('Close demo', 'ปิดเดโม')) + '</button>' +
      '<div class="demo-panel" role="dialog" aria-label="' + esc(L('Demo and developer panel', 'แผงเดโมและนักพัฒนา')) + '">' +
      '<div class="od-row" style="justify-content:space-between"><strong>' + esc(L('Demo & developer panel', 'แผงเดโมและนักพัฒนา')) + '</strong>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="demo-toggle" data-fk="demox">' + I('x') + esc(L('Close', 'ปิด')) + '</button></div>' +
      U.banner({ kind: 'warn', text: esc(L('Mock scenarios only — no hardware, banking or real auth is contacted.', 'จำลองสถานการณ์เท่านั้น — ไม่เชื่อมฮาร์ดแวร์ ธนาคาร หรือระบบยืนยันตัวตนจริง')) }) +
      sel(L('World scenario', 'สถานการณ์โลก'), 'scenario', S.scenario, [
        ['active', L('Active storage LK-000129', 'มีการฝาก LK-000129')],
        ['empty', L('Empty — deposit ready', 'ว่าง — พร้อมฝาก')],
        ['maintenance', L('Maintenance', 'ปิดปรับปรุง')],
        ['offline', L('Gateway offline', 'เกตเวย์ออฟไลน์')]
      ]) +
      sel(L('AI inspection result', 'ผลตรวจสอบ AI'), 'demo.ai', S.demo.ai, [
        ['approved', L('Approved', 'ผ่าน')], ['rejected', L('Rejected', 'ไม่ผ่าน')],
        ['inconclusive', L('Inconclusive', 'ไม่แน่ชัด')], ['timeout', L('Timeout / error', 'หมดเวลา/ข้อผิดพลาด')]
      ]) +
      sel(L('Camera', 'กล้อง'), 'demo.cam', S.demo.cam, [['ready', L('Ready', 'พร้อม')], ['unavailable', L('Unavailable', 'ใช้ไม่ได้')]]) +
      sel(L('Weight sensor', 'เซ็นเซอร์น้ำหนัก'), 'demo.weight', S.demo.weight, [
        ['stable', L('Stable 4.00 kg', 'คงที่ 4.00 กก.')], ['none', L('No item', 'ไม่มีของ')],
        ['unstable', L('Unstable', 'ไม่คงที่')], ['overload', L('Overload 6.20 kg', 'น้ำหนักเกิน 6.20 กก.')]
      ]) +
      sel(L('Lock/unlock command ACK', 'ผลยืนยันคำสั่งล็อก'), 'demo.ack', S.demo.ack, [
        ['ok', L('Acknowledged', 'ยืนยันรับคำสั่ง')], ['fail', L('Failed', 'ล้มเหลว')], ['timeout', L('Timeout', 'หมดเวลา')]
      ]) +
      sel(L('Payment state', 'สถานะชำระเงิน'), 'demo.pay', S.demo.pay, [
        ['unpaid', L('Unpaid', 'ยังไม่ชำระ')], ['paid', L('Paid', 'ชำระแล้ว')],
        ['failed', L('Failed', 'ล้มเหลว')], ['expired', L('Expired', 'หมดอายุ')]
      ]) +
      sel(L('Sensor freshness', 'ความสดเซ็นเซอร์'), 'demo.fresh', S.demo.fresh, [
        ['fresh', L('Fresh', 'สด')], ['stale', L('Stale (94 s)', 'เก่า (94 วิ)')], ['offline', L('Offline', 'ออฟไลน์')]
      ]) +
      sel(L('Services health', 'สุขภาพบริการ'), 'demo.services', S.demo.services, [
        ['all', L('All online', 'ทุกบริการปกติ')], ['mqtt-down', L('MQTT + ESP32 down', 'MQTT + ESP32 ล่ม')],
        ['influx-stale', L('InfluxDB stale', 'InfluxDB ข้อมูลเก่า')], ['db-down', L('Firebase offline', 'Firebase ออฟไลน์')]
      ]) +
      sel(L('Owner claim state', 'สถานะรับสิทธิ์เจ้าของ'), 'demo.claim', S.demo.claim, [
        ['claimed', L('Claimed', 'รับสิทธิ์แล้ว')], ['waiting', L('Waiting (QR shown)', 'รอ (แสดง QR)')],
        ['expired', L('Expired', 'หมดอายุ')], ['error', L('Network error', 'เครือข่ายขัดข้อง')]
      ]) +
      sel(L('Network', 'เครือข่าย'), 'demo.net', S.demo.net, [['online', L('Online', 'ออนไลน์')], ['offline', L('Offline', 'ออฟไลน์')]]) +
      sel(L('Recovery evidence', 'หลักฐานกู้คืน'), 'demo.evidence', S.demo.evidence, [
        ['sufficient', L('Sufficient', 'เพียงพอ')], ['insufficient', L('Insufficient', 'ไม่เพียงพอ')]
      ]) +
      sel(L('History dataset', 'ชุดข้อมูลประวัติ'), 'demo.history', S.demo.history, [
        ['normal', L('Normal', 'ปกติ')], ['empty', L('Empty', 'ว่าง')]
      ]) +
      sel(L('Incidents', 'กรณีเหตุการณ์'), 'demo.incident', S.demo.incident, [
        ['none', L('All clear', 'เรียบร้อย')], ['open-warn', L('1 warning open', 'แจ้งเตือนเปิด 1')],
        ['open-crit', L('Critical tamper', 'วิกฤตสงสัยงัดแงะ')]
      ]) +
      '<div class="demo-row"><label class="switch"><input type="checkbox" data-bind="demo.paidUnlockFail"' + (S.demo.paidUnlockFail ? ' checked' : '') + ' data-fk="dpuf"><span class="track"></span>' +
      '<span class="small">' + esc(L('Paid + unlock fails (keep paid)', 'ชำระแล้ว + ปลดล็อกล้มเหลว (คงสถานะชำระ)')) + '</span></label></div>' +
      '<div class="demo-row"><label class="switch"><input type="checkbox" data-bind="demo.boxes"' + (S.demo.boxes ? ' checked' : '') + ' data-fk="dbox"><span class="track"></span>' +
      '<span class="small">' + esc(L('Model outputs bounding boxes', 'โมเดลส่งกรอบตรวจจับ')) + '</span></label></div>' +
      '<div class="demo-row"><label class="switch"><input type="checkbox" data-bind="demo.presence"' + (S.demo.presence ? ' checked' : '') + ' data-fk="dpres"><span class="track"></span>' +
      '<span class="small">' + esc(L('Presence → auto welcome (idle)', 'ตรวจจับการเข้าใกล้ → หน้าต้อนรับอัตโนมัติ')) + '</span></label></div>' +
      '<div class="card card-tight od-stack" style="--od-gap:6px"><div class="caps">' + esc(L('Fixture secrets (demo only)', 'ข้อมูลจำลอง (เฉพาะเดโม)')) + '</div>' +
      '<div class="small num">' + esc(L('Pickup PIN: ', 'PIN รับของ: ')) + esc((tx && tx.pin) || '482915') + '</div>' +
      '<div class="small num">' + esc(L('Recovery code: ', 'รหัสกู้คืน: ')) + esc((tx && tx.recoveryCode) || 'LKRC-7K4Q-9M2X') + '</div>' +
      '<div class="small num">' + esc(L('Admin login: ', 'เข้าสู่ระบบแอดมิน: ')) + esc('admin@lockly.demo / LocklyDemo!') + '</div></div>' +
      U.btn({ label: L('Simulate session timeout', 'จำลองเซสชันหมดเวลา'), act: 'demo-session', variant: 'outline', block: true, icon: 'clock' }) +
      (function () {
        var lc = window.LocklyCommercial;
        /* evaluated while entering Screen 40 (before start() runs) — treat an
           active, non-user-paused commercial as playing so the button reads Pause */
        var playing = C.getState().screen === '40' && !(lc && lc.state.userPaused);
        var sceneN = lc ? lc.state.scene + 1 : 1;
        var chips = '';
        for (var ci = 1; ci <= 7; ci++) {
          chips += '<button type="button" class="chip" aria-pressed="' + (sceneN === ci) + '" data-act="c-scene" data-val="' + ci +
            '" data-fk="cs' + ci + '" style="' + (sceneN === ci ? 'border-color:var(--brand-ink);color:var(--brand-ink)' : '') + '">' + ci + '</button>';
        }
        return '<div class="card card-tight od-stack" style="--od-gap:8px"><div class="caps">' +
          esc(L('Commercial Mode (dev)', 'โหมดโฆษณา (dev)')) + '</div>' +
          '<div class="btn-row">' +
          U.btn({ label: L('Open', 'เปิด'), act: 'c-open', variant: 'primary', size: 'sm', icon: 'play' }) +
          U.btn({ label: L('Replay', 'เล่นใหม่'), act: 'c-replay', variant: 'outline', size: 'sm', icon: 'refresh' }) +
          U.btn({ label: playing ? L('Pause', 'หยุดชั่วคราว') : L('Resume', 'เล่นต่อ'), act: playing ? 'c-pause' : 'c-resume', variant: 'outline', size: 'sm' }) +
          U.btn({ label: L('Reduced motion', 'ลดเคลื่อนไหว'), act: 'c-reduced', variant: S.demo.cReduced ? 'secondary' : 'outline', size: 'sm' }) +
          '</div>' +
          '<div class="od-row" style="gap:6px;flex-wrap:wrap"><span class="caption">' + esc(L('Scene', 'ฉาก')) + '</span>' + chips + '</div>' +
          '<div class="btn-row">' +
          U.btn({ label: L('Presence: user', 'มีผู้ใช้'), act: 'c-present', variant: 'outline', size: 'sm', icon: 'user' }) +
          U.btn({ label: L('Presence: absent', 'ไม่มีผู้ใช้'), act: 'c-absent', variant: 'outline', size: 'sm', icon: 'logout' }) +
          U.btn({ label: L('Apply grace now', 'ใช้ grace ทันที'), act: 'c-grace', variant: 'outline', size: 'sm', icon: 'clock' }) +
          '</div></div>';
      })() +
      U.btn({ label: L('Reset fixture & reload', 'รีเซ็ตข้อมูลจำลองและโหลดใหม'), act: 'demo-reset', variant: 'danger', block: true, icon: 'refresh' }) +
      '</div>';
  }

  function modalHost() {
    if (!S.modal) return '';
    var name = String(S.modal).split(':')[0];
    var fn = modals[name];
    if (!fn) return '';
    var wide = (name === 'help' || name === 'session') ? ' modal-wide' : '';
    return '<dialog class="modal' + wide + '" id="app-modal" aria-modal="true">' + fn() + '</dialog>';
  }

  function toastHost() {
    if (!S.toast) return '<div id="toasts"></div>';
    return '<div id="toasts" aria-live="polite"><div class="toast is-' + (S.toast.kind || 'ok') + '" role="status">' +
      I(S.toast.kind === 'err' ? 'alert' : 'check') + '<span>' + esc(S.toast.msg) + '</span></div></div>';
  }

  /* ---------------- render ---------------- */
  var app;
  function render() {
    S = C.getState();
    document.documentElement.lang = S.lang === 'th' ? 'th' : 'en';
    document.documentElement.setAttribute('data-theme', S.theme);
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.body.setAttribute('data-anim', reduced ? 'off' : (document.hidden ? 'paused' : 'on'));

    var id = S.screen;
    var def = screens[id];
    if (!def) { id = APP_DEFAULT; def = screens[id]; S.screen = id; }
    if (def.chrome === 'admin' && !S.admin.authed) { id = '30'; def = screens['30']; S.screen = '30'; }

    /* focus restore */
    var ae = document.activeElement;
    var fk = ae && ae.getAttribute ? ae.getAttribute('data-fk') : null;
    var selStart = null;
    try { selStart = ae && ae.selectionStart; } catch (e) { selStart = null; }

    var body;
    var wasComm = !!render.wasComm;
    if (def.chrome === 'kiosk') body = kioskChrome(def);
    else if (def.chrome === 'mobile') body = mobileChrome(def);
    else if (def.chrome === 'bare') body = bareChrome(def);
    else if (def.chrome === 'admin') body = adminChrome(def);
    else if (def.chrome === 'commercial') body = '<div class="shell shell-commercial" data-commercial tabindex="-1">' + def.main() + '</div>';
    else body = '<div class="shell" style="min-height:100vh">' + def.main() + '</div>';

    app.innerHTML = body + navigatorPanel() + demoPanel() + toastHost() + modalHost();

    /* commercial lifecycle: start/sync while on Screen 40, clean up on exit */
    if (window.LocklyCommercial) window.LocklyCommercial.onRender(id);
    if (id === '40') { if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; } }
    else if (wasComm) { resetIdle(); }
    render.wasComm = id === '40';

    /* open dialog if modal active */
    if (S.modal) {
      var dlg = document.getElementById('app-modal');
      if (dlg && !dlg.open) {
        var h2 = dlg.querySelector('h2');
        if (h2) { if (!h2.id) h2.id = 'modal-title'; dlg.setAttribute('aria-labelledby', h2.id); }
        try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); }
        var first = dlg.querySelector('button, input, select, textarea');
        if (first) window.setTimeout(function () { try { first.focus(); } catch (e) {} }, 30);
      }
    }

    /* focus restore after render */
    if (fk) {
      var el = document.querySelector('[data-fk="' + fk.replace(/"/g, '') + '"]');
      if (el) {
        try {
          el.focus({ preventScroll: false });
          if (selStart != null && el.setSelectionRange && /text|search|password|tel/.test(el.type || 'text')) {
            el.setSelectionRange(selStart, selStart);
          }
        } catch (e) { /* element may not accept focus */ }
      }
    }
    presenceTick();
  }

  /* ---------------- events ---------------- */
  function onActivate(e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    var inNotif = !!(e.target.closest && e.target.closest('.notif-wrap'));
    var notifClosed = false;
    if (S && S.admin && S.admin.notifOpen && !inNotif) {
      S.admin.notifOpen = false;
      notifClosed = true;
    }
    if (!el) {
      if (notifClosed) C.render();
      return;
    }
    var name = el.getAttribute('data-act');
    if (!name || name === 'noop') { e.preventDefault(); if (notifClosed) C.render(); return; }
    var fn = acts[name];
    if (fn) {
      e.preventDefault();
      fn(el.getAttribute('data-val'), e);
    } else if (notifClosed) C.render();
  }
  function bindValue(el) {
    var path = el.getAttribute('data-bind');
    if (!path) return null;
    var val;
    if (el.type === 'checkbox') val = el.checked;
    else val = el.value;
    return { path: path, val: val };
  }
  function applyBind(el, isInput) {
    var b = bindValue(el);
    if (!b) return;
    var isConfig = b.path.indexOf('db.') === 0 || b.path.indexOf('admin.set') === 0 || b.path === 'admin.rounding';
    if (isConfig && !S.admin.dirty) S.admin.dirty = true;
    setPath(S, b.path, b.val);
    if (b.path === 'scenario') { C.applyScenarioFlags(); C.toast(L('Scenario applied: ', 'ใช้สถานการณ์: ') + b.val); }
    if (b.path.indexOf('demo.') === 0) {
      /* keep fixtures coherent when payment/claim flip */
      if (b.path === 'demo.claim') {
        var tx = C.activeTx();
        if (tx) tx.claim = b.val === 'claimed' ? 'claimed' : (b.val === 'expired' ? 'expired' : 'unclaimed');
      }
      if (b.path === 'demo.pay') {
        var t2 = C.activeTx();
        if (t2 && b.val === 'paid' && t2.payment !== 'paid') {
          t2.payment = 'paid'; t2.paidAt = C.vnow(); t2.billingEnd = t2.paidAt;
          var hours = C.hoursBetween(t2.depositedAt, t2.billingEnd);
          var f = C.feeFor(t2.weight, hours);
          t2.fee = { base: f.base, rate: f.rate, kg: f.kg, hours: Math.round(hours * 100) / 100, total: f.total };
        } else if (t2 && b.val !== 'paid' && t2.storage === 'active' && t2.payment === 'paid' && t2.day === 0 && t2.id === 'LK-000129') {
          t2.payment = b.val === 'failed' ? 'failed' : b.val === 'expired' ? 'expired' : 'unpaid';
          t2.paidAt = null; t2.billingEnd = null;
        }
      }
      if (b.path === 'demo.presence') { S.presenceSeen = false; }
    }
    var live = el.hasAttribute('data-live-render') || el.type === 'checkbox' || el.tagName === 'SELECT' ||
      el.type === 'search' || isInput === 'search' || isConfig;
    if (live) C.render();
  }

  function bindEvents() {
    document.addEventListener('click', onActivate, true);
    document.addEventListener('submit', function (e) {
      /* forms use data-submit — never data-act, so clicking a field inside the
         form cannot bubble into an action (that caused premature login) */
      var form = e.target.closest ? e.target.closest('[data-submit]') : null;
      if (form) {
        e.preventDefault();
        var fnS = acts[form.getAttribute('data-submit')];
        if (fnS) fnS(null, e);
      }
    }, true);
    document.addEventListener('change', function (e) {
      var el = e.target.closest ? e.target.closest('[data-bind]') : null;
      if (el) applyBind(el, false);
    }, true);
    document.addEventListener('input', function (e) {
      var el = e.target.closest ? e.target.closest('[data-bind]') : null;
      if (!el) return;
      var isSearch = el.type === 'search';
      if (isSearch || el.tagName === 'SELECT' || el.type === 'checkbox') applyBind(el, 'search');
      else {
        var b = bindValue(el);
        if (b) { setPath(S, b.path, b.val); if (b.path.indexOf('db.') === 0) { S.admin.dirty = true; } C.persist(); }
      }
    }, true);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && S && (S.navOpen || S.demoOpen)) {
        S.navOpen = false; S.demoOpen = false; C.render();
      }
      /* Enter inside a form field submits that form's action explicitly */
      if (e.key === 'Enter' && e.target && e.target.matches && e.target.matches('input, textarea')) {
        var fEl = e.target.closest ? e.target.closest('[data-submit]') : null;
        if (fEl) {
          e.preventDefault();
          var fnK = acts[fEl.getAttribute('data-submit')];
          if (fnK) fnK(null, e);
        }
      }
      /* table row keyboard activation */
      if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('tr[data-act]')) {
        e.preventDefault();
        onActivate(e);
      }
    }, true);
    document.addEventListener('cancel', function (e) {
      if (e.target && e.target.id === 'app-modal') {
        e.preventDefault();
        acts['modal-close']();
      }
    }, true);
    document.addEventListener('mouseover', function (e) {
      var t = e.target.closest ? e.target.closest('[data-tip]') : null;
      var tip = document.getElementById('chart-tip');
      if (!tip) {
        tip = document.createElement('div');
        tip.id = 'chart-tip';
        tip.hidden = true;
        document.body.appendChild(tip);
      }
      if (t) {
        tip.textContent = t.getAttribute('data-tip');
        tip.hidden = false;
        moveTip(e);
      } else if (!e.target.closest || !e.target.closest('#chart-tip')) {
        tip.hidden = true;
      }
    }, true);
    document.addEventListener('mousemove', function (e) {
      var tip = document.getElementById('chart-tip');
      if (tip && !tip.hidden) moveTip(e);
    }, true);
    function moveTip(e) {
      var tip = document.getElementById('chart-tip');
      if (!tip) return;
      tip.style.left = e.clientX + 'px';
      tip.style.top = e.clientY + 'px';
    }
    document.addEventListener('visibilitychange', function () {
      document.body.setAttribute('data-anim', document.hidden ? 'paused' : 'on');
    });
  }

  /* ---------------- shared acts ---------------- */
  function registerCoreActs() {
    acts['nav-toggle'] = function () { S.navOpen = !S.navOpen; S.demoOpen = false; C.render(); };
    acts['nav-go'] = function (val) { S.navOpen = false; enterScreen(val); };
    acts['demo-toggle'] = function () { S.demoOpen = !S.demoOpen; S.navOpen = false; C.render(); };
    acts['demo-reset'] = function () { C.resetAll(); };
    acts['ui-lang'] = function () {
      S.lang = S.lang === 'en' ? 'th' : 'en';
      S.langExplicit = true; /* an explicit choice persists over the Thai default */
      C.render();
    };
    acts['ui-theme'] = function () { S.theme = S.theme === 'light' ? 'dark' : 'light'; C.render(); };
    acts['modal-close'] = function () {
      var fk = S.lastFocusKey;
      S.modal = null; C.render();
      if (fk) {
        var el = document.querySelector('[data-fk="' + fk + '"]');
        if (el) { try { el.focus(); } catch (e) {} }
      }
    };
    acts['admin-collapse'] = function () { S.admin.collapsed = !S.admin.collapsed; C.render(); };
    acts['admin-drawer'] = function () { S.admin.drawer = !S.admin.drawer; C.render(); };
    acts['admin-notif'] = function () { S.admin.notifOpen = !S.admin.notifOpen; C.render(); };
    acts['admin-notif-view'] = function () { S.admin.notifOpen = false; C.go('37'); };
    acts['demo-session'] = function () { S.demoOpen = false; S.sessionWarned = true; S.modal = 'session'; C.render(); };
    acts['session-continue'] = function () {
      S.modal = null; S.sessionWarned = false; resetIdle(); C.render();
      C.toast(L('Session resumed', 'ดำเนินเซสชันต่อ'));
    };
    acts['session-startover'] = function () {
      S.modal = null; S.sessionWarned = false; resetIdle();
      C.go(APP_DEFAULT);
    };
    acts['noop'] = function () {};
  }

  function enterScreen(val) {
    /* remember modal opener focus */
    C.go(val);
  }

  /* capture focus key before opening modals */
  var origRender = C.render;
  C.render = function () {
    var ae = document.activeElement;
    var fk = ae && ae.getAttribute ? ae.getAttribute('data-fk') : null;
    var prevModal = S ? S.modal : null;
    if (fk && !prevModal) S && (S.lastFocusKey = fk);
    origRender();
  };

  /* ---------------- idle session warning ---------------- */
  var idleTimer = null;
  function resetIdle() {
    if (idleTimer) clearTimeout(idleTimer);
    if (!S) return;
    idleTimer = window.setTimeout(function () {
      if (S && !S.modal && !S.sessionWarned) {
        S.sessionWarned = true;
        S.modal = 'session';
        C.render();
      }
    }, 600000); /* 10 minutes — demo default */
  }

  /* ---------------- pending async flow steps ---------------- */
  function ensureFlowTimers(id) {
    S = C.getState();
    if (id === '06' && S.dep.ai === 'pending' && !S.dep.aiT) {
      S.dep.aiT = true;
      window.setTimeout(function () {
        var s = C.getState();
        s.dep.aiT = false;
        if (s.screen === '06') {
          s.dep.ai = s.demo.ai === 'timeout' ? 'error' : 'result';
          C.render();
        }
      }, 2200);
    }
    if (id === '07' && S.dep.ack === 'wait' && !S.dep.ackT) {
      S.dep.ackT = true;
      window.setTimeout(function () {
        var s = C.getState();
        if (s.screen === '07' && s.dep.ack === 'wait') {
          s.dep.ack = s.demo.ack === 'ok' ? 'ok' : (s.demo.ack === 'fail' ? 'fail' : 'timeout');
          C.render();
        }
      }, 900);
    }
    if (id === '17' && S.ret.unlock === 'wait' && !S.ret.unT) {
      S.ret.unT = true;
      window.setTimeout(function () {
        var s = C.getState();
        if (s.screen === '17' && s.ret.unlock === 'wait') {
          s.ret.unlock = s.demo.ack === 'ok' ? 'ok' : (s.demo.ack === 'fail' ? 'fail' : 'timeout');
          C.render();
        }
      }, 1000);
    }
  }
  window.LocklyFlow = ensureFlowTimers;

  /* ---------------- live ticks ---------------- */
  var presenceScheduled = false;
  function presenceTick() {
    if (!S.demo.presence || S.screen !== '01' || S.presenceSeen || presenceScheduled) return;
    presenceScheduled = true;
    window.setTimeout(function () {
      presenceScheduled = false;
      if (S.demo.presence && S.screen === '01' && !S.presenceSeen) {
        S.presenceSeen = true;
        C.go('02');
      }
    }, 1500);
  }

  /* ---------------- shared-state sync (same origin, other tabs/apps) ---------------- */
  function syncFromStorage() {
    // Live pages take their truth from the gateway; syncing their fixture snapshot
    // from another tab only causes cross-tab re-render storms (and lost form input).
    if (window.LocklyLive && window.LocklyLive.active) return false;
    var keep = S.screen;
    if (!C.reloadFromStorage()) return false;
    S.screen = keep;
    if (!screens[S.screen]) S.screen = APP_DEFAULT;
    /* dismiss local alerts — they described pre-sync state (e.g. a premature
       "payment not confirmed" toast once another tab/app confirms payment) */
    S.toast = null;
    C.render();
    return true;
  }

  /* Return-URL payment confirmation: the mock checkout redirects back with the
     payment session id (PS-…). Works even when local storage is blocked or the
     pages were opened from different origins — the confirmation travels in the
     URL, exactly like a payment-gateway return. Session must match the active
     storage; production must verify server-side instead. */
  function applyReturnPayment(sid) {
    var tx = C.activeTx();
    if (!tx || !sid) return false;
    if (sid !== 'PS-' + tx.id.slice(3)) return false;
    if (tx.payment !== 'paid') {
      tx.payment = 'paid';
      tx.paidAt = C.vnow();
      tx.billingEnd = tx.paidAt;
      var hours = C.hoursBetween(tx.depositedAt, tx.billingEnd);
      var f = C.feeFor(tx.weight, hours);
      tx.fee = { base: f.base, rate: f.rate, kg: f.kg, hours: Math.round(hours * 100) / 100, total: f.total };
    }
    S.demo.pay = 'paid';
    if (S.ret) { S.ret.paidAdv = false; S.ret.unlock = 'wait'; S.ret.unT = false; }
    return true;
  }

  function tick() {
    S = C.getState();
    var now = C.vnow();
    /* clocks */
    C.$$('[data-live="elapsed"]').forEach(function (el) {
      var from = parseInt(el.getAttribute('data-from'), 10);
      if (isNaN(from)) {
        var tx = C.activeTx() || C.completedTx()[0];
        from = tx ? tx.depositedAt : now;
      }
      el.textContent = C.fmtDur(now - from);
    });
    C.$$('[data-live="quote"]').forEach(function (el) {
      var at = parseInt(el.getAttribute('data-at'), 10);
      var left = at + C.CFG.payTtl - now;
      el.textContent = C.fmtCountdown(left);
      if (left <= 0 && S.demo.pay === 'unpaid' && (S.screen === '16' || S.screen === '28')) {
        S.demo.pay = 'expired';
        C.render();
      }
    });
    C.$$('[data-live="qr-ttl"]').forEach(function (el) {
      var at = parseInt(el.getAttribute('data-at'), 10);
      var left = (window.LocklyLive && window.LocklyLive.active ? window.LocklyLive.pickupTtl : C.CFG.pickupTtl) - (now - at);
      el.textContent = L('Refreshes in ', 'รีเฟรชใน ') + C.fmtCountdown(left);
      if (left <= 0) { S.mobile.qrAt = now; C.render(); }
    });
    C.$$('[data-live="return15"]').forEach(function (el) {
      var at = S.ret && S.ret.returnAt ? S.ret.returnAt : now;
      var left = Math.max(0, 15000 - (now - at));
      el.textContent = Math.ceil(left / 1000) + 's';
      if (left <= 0 && S.screen === '19' && S.ret && S.ret.returnAt && window.LocklyActs && window.LocklyActs['ret-end']) {
        window.LocklyActs['ret-end']();
      }
    });
    C.$$('[data-live="clock"]').forEach(function (el) { el.textContent = C.fmtTime(now); });

    /* commercial absence-grace evaluation (Screen 40 lifecycle) */
    if (window.LocklyCommercial) window.LocklyCommercial.onTick();

    /* payment hand-off: detect a confirmation written by the mobile app / another
       tab even when storage events do not fire (bfcache restore, file://, missed
       events). Only polls while the kiosk payment screen is waiting. */
    if (S.screen === '16' && S.demo.pay !== 'paid' &&
        !(C.activeTx() && C.activeTx().payment === 'paid')) {
      try {
        var rawP = window.localStorage.getItem('lockly-proto-v1');
        if (rawP) {
          var incP = JSON.parse(rawP);
          var itx = incP.db && incP.db.tx && incP.db.tx.filter(function (t) { return t.storage === 'active'; })[0];
          if ((itx && itx.payment === 'paid') || (incP.demo && incP.demo.pay === 'paid')) syncFromStorage();
        }
      } catch (errP) { /* unreadable storage (sandbox/file) — return URL covers hand-off */ }
    }
  }

  /* ---------------- boot ---------------- */
  function boot() {
    screens = window.LocklyScreens;
    acts = window.LocklyActs;
    modals = window.LocklyModals;
    C.loadState();
    S = C.getState();
    /* deep link: #s=NN opens a specific screen in this app (cross-app QR/prototype links) */
    var hm = /s=(\d{1,2})/.exec(location.hash || '');
    if (hm) {
      var hid = hm[1].length < 2 ? '0' + hm[1] : hm[1];
      if (screens[hid]) S.screen = hid;
    }
    if (!screens[S.screen]) S.screen = APP_DEFAULT;
    /* return from mock checkout: #s=16&paid=PS-… confirms the payment */
    var paidApplied = false;
    var pm = /paid=([^&]+)/.exec(location.hash || '');
    if (pm) { try { paidApplied = applyReturnPayment(decodeURIComponent(pm[1])); } catch (errP2) { paidApplied = false; } }
    /* login fields always start empty: the admin types the configured email */
    S.admin.email = ''; S.admin.pw = '';
    /* a fresh page load cannot resume a capture timer: show the idle camera again */
    if (S.dep && S.dep.cam === 'counting') { S.dep.cam = 'idle'; S.dep.capN = 3; }
    registerCoreActs();
    modals['session'] = function () {
      return U.modal('m-session', L('Session about to expire', 'เซสชันใกล้หมดเวลา'),
        '<p>' + esc(L('For station safety this session returns to the start screen after inactivity. Any active storage stays safe on the server — nothing is lost.', 'เพื่อความปลอดภัยของสถานี เซสชันจะกลับหน้าแรกหลังไม่มีกิจกรรม การฝากที่ใช้งานอยู่ยังปลอดภัยบนเซิร์ฟเวอร์ ไม่มีข้อมูลสูญหาย')) + '</p>',
        '<div class="btn-row" style="justify-content:flex-end">' +
        U.btn({ label: L('Return to start', 'กลับหน้าแรก'), act: 'session-startover', variant: 'outline' }) +
        U.btn({ label: L('Continue session', 'ดำเนินเซสชันต่อ'), act: 'session-continue', variant: 'primary' }) +
        '</div>');
    };
    app = document.getElementById('app');
    C.setRender(render);
    bindEvents();
    var origGo = C.go;
    C.go = function (v) {
      origGo(v);
      try { ensureFlowTimers(String(v)); } catch (e) { /* timer setup must never block navigation */ }
    };
    render();
    if (paidApplied) C.toast(L('Payment confirmed — continuing to collection', 'ยืนยันการชำระแล้ว — ดำเนินการนำของออก'));
    window.setInterval(tick, 1000);
    tick();
    resetIdle();
    /* same-page hash changes (e.g. refreshed deep links) still route */
    window.addEventListener('hashchange', function () {
      var hm2 = /s=(\d{1,2})/.exec(location.hash || '');
      if (!hm2) return;
      var hid2 = hm2[1].length < 2 ? '0' + hm2[1] : hm2[1];
      if (screens[hid2] && hid2 !== S.screen) C.go(hid2);
    });
    ['pointerdown', 'keydown', 'wheel'].forEach(function (ev) {
      document.addEventListener(ev, function () {
        if (S && !S.modal && !S.sessionWarned) resetIdle();
      }, true);
    });
    /* same-origin cross-tab sync: another entry (mobile/admin) wrote shared state */
    window.addEventListener('storage', function (e) {
      if (e.key !== 'lockly-proto-v1' || !e.newValue) return;
      syncFromStorage();
    });
    /* back/forward-cache restore: in-memory state may predate a mobile payment */
    window.addEventListener('pageshow', function (e) {
      if (e.persisted) syncFromStorage();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
