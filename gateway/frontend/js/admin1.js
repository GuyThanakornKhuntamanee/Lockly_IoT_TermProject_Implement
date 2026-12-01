/* Lockly admin — login (30), overview (31), locker (32), IoT (33), transactions (34). */
(function () {
  'use strict';
  var C = window.LocklyCore, U = window.LocklyUI, G = window.LocklyG, CH = window.LocklyCharts;
  var esc = C.esc, L = C.L, I = G.I, illo = G.illo;
  var S, screens = window.LocklyScreens = window.LocklyScreens || {};
  var modals = window.LocklyModals = window.LocklyModals || {};
  var acts = window.LocklyActs = window.LocklyActs || {};
  function g() { S = C.getState(); return S; }
  var FIXTURE_EMAIL = 'admin@lockly.demo', FIXTURE_PW = 'LocklyDemo!';

  function seriesLabels() {
    if (window.LocklyLive && window.LocklyLive.active && window.LocklyLive.seriesLabels) return window.LocklyLive.seriesLabels();
    var out = [];
    var base = C.vnow() - 47 * 1800000;
    for (var i = 0; i < 48; i++) out.push(C.fmtTime(base + i * 1800000));
    return out;
  }
  function statusHealthChip(s) {
    return s === 'online' ? U.st('online') : s === 'stale' ? U.st('stale') : U.st('offline');
  }

  /* ============ 30 Admin login ============ */
  screens['30'] = {
    chrome: 'login', title: ['Admin login', 'เข้าสู่ระบบแอดมิน'],
    main: function () {
      g();
      var show = S.admin.showPw;
      return '<div class="login-split">' +
        '<div class="login-art">' +
        '<div class="brand-mark" style="color:#fff">' + I('lock') + '<span class="brand-word">Lockly</span></div>' +
        '<div class="la-illo">' + illo.hero({ door: 'closed' }) + '</div>' +
        '<div><div class="h1" style="color:#fff">Everything in control.</div>' +
        '<div style="color:#CCFBF1">' + esc(L('IoT operations for station 01 — locker, sensors, AI, incidents.', 'ศูนย์ปฏิบัติการ IoT สถานี 01 — ตู้ เซ็นเซอร์ AI เหตุการณ์')) + '</div></div>' +
        '</div>' +
        '<div class="login-form-wrap"><form class="login-form" data-submit="admin-login-form" novalidate>' +
        '<div><div class="h2">' + esc(L('Admin sign in', 'เข้าสู่ระบบแอดมิน')) + '</div>' +
        '<div class="small">' + esc(L('Admin only — there is no public signup.', 'สำหรับแอดมินเท่านั้น — ไม่มีการสมัครสมาชิกสาธารณะ')) + '</div></div>' +
        (S.admin.loginErr ? U.banner({ kind: 'danger', title: L('Sign-in failed', 'เข้าสู่ระบบไม่สำเร็จ'), text: esc(S.admin.loginErr) }) : '') +
        U.field({ bind: 'admin.email', label: L('Email', 'อีเมล'), type: 'email', value: S.admin.email || '', required: true }) +
        '<div class="field"><label for="f-pw">' + esc(L('Password', 'รหัสผ่าน')) + ' <span class="req">*</span></label>' +
        '<div class="od-row" style="gap:8px">' +
        '<input class="input" id="f-pw" type="' + (show ? 'text' : 'password') + '" data-bind="admin.pw" data-fk="f-pw" value="' + esc(S.admin.pw || '') + '">' +
        '<button type="button" class="btn btn-outline btn-icon" data-act="admin-toggle-pw" data-fk="tgpw" aria-label="' + esc(show ? L('Hide password', 'ซ่อนรหัสผ่าน') : L('Show password', 'แสดงรหัสผ่าน')) + '">' + I(show ? 'eyeOff' : 'eye') + '</button>' +
        '</div></div>' +
        U.btn({ label: S.admin.loggingIn ? L('Signing in…', 'กำลังเข้าสู่ระบบ…') : L('Sign in', 'เข้าสู่ระบบ'), act: 'admin-login', variant: 'primary', size: 'lg', block: true, loading: S.admin.loggingIn, disabled: S.admin.loggingIn }) +
        (window.LocklyLive && window.LocklyLive.active ? '' : U.banner({ kind: 'info', title: L('Demo fixture credentials', 'ข้อมูลจำลองสำหรับเดโม'), text: '<span class="num">' + esc(FIXTURE_EMAIL) + ' / ' + esc(FIXTURE_PW) + '</span>' }) +
        '<div class="small muted">' + esc(L('Mock authentication for the prototype — backend validates role on every protected request.', 'จำลองการยืนยันตัวตนสำหรับต้นแบบ — ระบบตรวจสอบสิทธิ์ทุกคำขอ')) + '</div>') +
        '</form></div></div>';
    }
  };

  /* ============ 31 Overview dashboard ============ */
  screens['31'] = {
    chrome: 'admin', page: 'overview', title: ['Overview dashboard', 'ภาพรวมระบบ'],
    main: function () {
      g();
      var health = C.servicesHealth();
      var online = health.filter(function (h) { return h.status === 'online'; }).length;
      var depositsToday = S.db.tx.filter(function (t) { return t.day === 0; }).length;
      var openInc = S.db.incidents.filter(function (i) { return i.status !== 'resolved'; }).length;
      var lk = C.locker01();
      var sen = C.sensors();
      var livePresence = S.db.livePresence || null;
      // valid === false means the ultrasonic returned no usable echo (unwired,
      // timeout, TRIG crosstalk).  That is "no reading", not "nobody there".
      var presenceLabel = livePresence
        ? (livePresence.confirmed ? L('Person present', 'ตรวจพบคน')
          : livePresence.valid === false ? L('No person · sensor has no reading', 'ไม่พบคน · เซ็นเซอร์อ่านค่าไม่ได้')
          : L('No person', 'ไม่พบคน'))
        : sen.ultra;
      var presenceCm = livePresence && livePresence.distance_cm != null
        ? livePresence.distance_cm
        : sen.ultraCm;
      var freshNote = sen.fresh === 'offline' ? L('offline', 'ออฟไลน์') : sen.fresh === 'stale' ? L('stale · 94 s', 'เก่า · 94 วินาที') : L('live', 'สด');
      return '<div class="reveal od-stack" style="--od-gap:20px">' +
        '<div class="panel" style="padding:20px 24px;display:flex;gap:24px;align-items:center;justify-content:space-between;flex-wrap:wrap">' +
        '<div style="display:flex;gap:20px;align-items:center"><div style="width:96px">' + illo.hero({ door: lk.status === 'occupied' ? 'closed' : 'closed' }) + '</div>' +
        '<div><div class="h2">' + esc(L('IoT Operations', 'ศูนย์ปฏิบัติการ IoT')) + '</div>' +
        '<div class="small">' + esc(L('Station 01 · Locker 01', 'สถานี 01 · ตู้ 01')) + ' · ' + U.st(lk.status === 'occupied' ? 'occupied' : lk.status) + '</div></div></div>' +
        '<div class="pill-row">' + health.map(function (h) {
          return '<span class="chip">' + esc(h.name.split(' / ')[0]) + ' ' + statusHealthChip(h.status) + '</span>';
        }).join('') + '</div></div>' +
        '<div class="grid-4">' +
        U.kpi({ label: L('Locker occupancy', 'การใช้ตู้'), value: '<span class="num">' + (lk.status === 'occupied' ? '1 / 1' : '0 / 1') + '</span>', sub: esc(L('1 installed locker (02/03 not installed)', 'ตู้ติดตั้ง 1 ตู้ (02/03 ยังไม่ติดตั้ง)')) }) +
        U.kpi({ label: L('Services online', 'บริการออนไลน์'), value: '<span class="num">' + online + ' / 6</span>', sub: esc(L('only measured health', 'แสดงเฉพาะที่วัดได้')) }) +
        U.kpi({ label: L('Deposits today', 'รายการฝากวันนี้'), value: '<span class="num">' + depositsToday + '</span>', sub: esc(window.LocklyLive && window.LocklyLive.active ? L('live data', 'ข้อมูลจริง') : L('from fixture dataset', 'จากชุดข้อมูลจำลอง')) }) +
        U.kpi({ label: L('Unresolved alerts', 'แจ้งเตือนค้าง'), value: '<span class="num">' + openInc + '</span>', sub: openInc ? '<span class="t-warn">' + esc(L('needs review', 'ต้องตรวจสอบ')) + '</span>' : esc(L('all clear', 'เรียบร้อย')) }) +
        '</div>' +
        '<div class="a-grid-bento">' +
        '<div class="col-4 card od-stack" style="--od-gap:12px"><div class="caps">' + esc(L('Live sensor snapshot', 'ภาพรวมเซ็นเซอร์สด')) + '</div>' +
        U.kv([
          [L('Weight', 'น้ำหนัก'), '<span class="num" data-live="a-weight">' + liveSensorHtml().weight + '</span>'],
          [L('Temperature', 'อุณหภูมิ'), '<span class="num" data-live="a-temp">' + liveSensorHtml().temp + '</span>'],
          [L('Presence (external)', 'บุคคลภายนอก'), '<span data-live="a-presence">' + liveSensorHtml().presence + '</span>'],
          [L('Freshness', 'ความสด'), esc(freshNote)]
        ]) + (sen.temp != null ? CH.spark(C.SERIES.temp, 'line-2') : '') +
        '<button type="button" class="btn btn-outline btn-sm" data-act="admin-go" data-val="33" data-fk="ov-iot">' + I('activity') + esc(L('Open IoT monitoring', 'เปิดหน้าติดตาม IoT')) + '</button></div>' +
        '<div class="col-4 card od-stack" style="--od-gap:12px"><div class="caps">' + esc(L('Selected trend — temperature 24 h', 'แนวโน้มอุณหภูมิ 24 ชม.')) + '</div>' +
        '<div class="chart">' + CH.line({ labels: seriesLabels(), series: [{ name: L('Temperature', 'อุณหภูมิ'), values: C.SERIES.temp }], h: 160, yUnit: '°' }) + '</div>' +
        '<span class="caption">' + esc(L('Single series — legend not needed', 'ซีรีส์เดียว — ไม่ต้องมีคำอธิบายสี')) + '</span></div>' +
        '<div class="col-4 card od-stack" style="--od-gap:10px"><div class="caps">' + esc(L('Recent system events', 'เหตุระบบล่าสุด')) + '</div>' +
        '<div class="timeline">' + S.db.events.slice(0, 5).map(function (e) {
          return '<div class="tl-item"><span class="tl-dot">' + I(e.kind === 'command' ? 'zap' : e.kind === 'telemetry' ? 'activity' : 'bell') + '</span>' +
            '<div class="tl-body"><span class="small strong">' + esc(e.kind) + '</span>' +
            '<span class="caption num">' + esc(C.fmtTime(e.at) + ' · ' + e.msg) + '</span></div></div>';
        }).join('') + '</div>' +
        '<button type="button" class="btn btn-outline btn-sm" data-act="admin-go" data-val="37" data-fk="ov-inc">' + I('siren') + esc(L('Open alerts', 'เปิดการแจ้งเตือน')) + '</button></div>' +
        '</div></div>';
    }
  };

  /* ============ 32 Locker management ============ */
  screens['32'] = {
    chrome: 'admin', page: 'locker', title: ['Locker management', 'จัดการตู้'],
    main: function () {
      g();
      var lk = C.locker01();
      var tx = C.activeTx();
      var selected = S.admin.lockerSel;
      function card(id, st, installed) {
        var sel = selected === id;
        return '<button type="button" class="list-card" data-act="admin-locker" data-val="' + id + '" data-fk="lk' + id + '"' +
          (installed ? '' : ' disabled aria-disabled="true"') + ' aria-selected="' + sel + '">' +
          '<div class="lc-top"><span class="strong">' + esc(L('Locker', 'ตู้') + ' ' + id) + '</span>' +
          (installed ? U.st(st) : '<span class="chip"><span class="dot"></span>' + esc(L('Not installed', 'ยังไม่ติดตั้ง')) + '</span>') + '</div>' +
          '<div class="caption">' + esc(installed ? (st === 'occupied' ? L('Active storage present', 'มีการฝากใช้งาน') : L('Ready', 'พร้อม')) : L('Coming soon — never selectable', 'เร็ว ๆ นี้ — เลือกไม่ได้')) + '</div></button>';
      }
      var hotspots = [
        { id: 'scale', x: 30, y: 62, label: L('Load cell', 'เซลล์โหลด') },
        { id: 'ultra', x: 70, y: 40, label: L('External presence', 'เซ็นเซอร์ภายนอก') },
        { id: 'imu', x: 30, y: 30, label: L('MPU6050', 'MPU6050') },
        { id: 'temp', x: 70, y: 70, label: L('KY-001 temp', 'อุณหภูมิ KY-001') },
        { id: 'lock', x: 50, y: 50, label: L('Solenoid', 'โซลินอยด์') }
      ];
      return '<div class="reveal od-stack" style="--od-gap:20px">' +
        '<div class="od-row" style="justify-content:space-between;flex-wrap:wrap">' +
        '<div><div class="h2">' + esc(L('Locker & digital twin', 'ตู้และดิจิทัลทวิน')) + '</div>' +
        '<div class="small">' + esc(L('Hotspots are illustrative positions — click for detail', 'จุดเซ็นเซอร์เป็นตำแหน่งเพื่อการสาธิต — คลิกเพื่อดูรายละเอียด')) + '</div></div>' +
        '<div class="pill-row">' + U.btn({ label: lk.status === 'maintenance' ? L('Exit maintenance', 'ออกจากโหมดปรับปรุง') : L('Maintenance mode', 'โหมดปรับปรุง'), act: 'admin-maint', variant: lk.status === 'maintenance' ? 'outline' : 'danger', size: 'sm', icon: 'settings', disabled: !!tx && lk.status !== 'maintenance', reason: tx ? L('Active storage present — routine tests blocked', 'มีการฝากอยู่ — ทดสอบตามปกติไม่ได้') : null }) +
          U.btn({ label: L('Reset for demo', 'รีเซ็ตตู้สำหรับเดโม'), act: 'admin-demo-reset', variant: 'outline', size: 'sm', icon: 'refresh' }) + '</div>' +
        '</div>' +
        '<div class="grid-3">' + card('01', lk.status, true) + card('02', null, false) + card('03', null, false) + '</div>' +
        (selected === '01' ? '<div class="a-grid-bento">' +
          '<div class="col-6 card" style="position:relative;min-height:340px">' +
          '<div class="twin-stage" style="min-height:300px"><div class="glow"></div>' + illo.hero({ door: lk.status === 'occupied' ? 'closed' : 'empty' }) + '</div>' +
          hotspots.map(function (h) {
            return '<button type="button" class="chip" style="position:absolute;left:' + h.x + '%;top:' + h.y + '%;transform:translate(-50%,-50%);background:var(--soft);cursor:pointer" data-act="admin-hotspot" data-val="' + h.id + '" data-fk="hs-' + h.id + '">' +
              '<span class="dot"></span>' + esc(h.label) + '</button>';
          }).join('') + '</div>' +
          '<div class="col-6 od-stack" style="--od-gap:16px">' +
          '<div class="card od-stack" style="--od-gap:8px"><div class="caps">' + esc(L('Hardware status', 'สถานะฮาร์ดแวร์')) + '</div>' +
          U.kv([
            [L('Locker status', 'สถานะตู้'), U.st(lk.status)],
            [L('Last lock command', 'คำสั่งล็อกล่าสุด'), '<span class="num">CMD-883</span> ' + U.st('acknowledged')],
            [L('ACK meaning', 'ความหมาย ACK'), esc(L('Command received — door position not measured', 'รับคำสั่งแล้ว — ไม่วัดตำแหน่งประตู'))],
            [L('Node freshness', 'ความสดของโหนด'), esc(S.demo.fresh === 'fresh' ? L('2 s ago', 'เมื่อ 2 วินาทีที่แล้ว') : S.demo.fresh === 'stale' ? L('94 s ago — stale', '94 วินาที — ข้อมูลเก่า') : L('offline', 'ออฟไลน์'))],
            [L('Firmware ACK', 'ACK จากระบบฝังตัว'), esc(L('receipt of message (proposed)', 'ยืนยันรับข้อความ (ข้อเสนอ)'))]
          ]) + '</div>' +
          (tx ? '<div class="card od-stack" style="--od-gap:8px"><div class="caps">' + esc(L('Active storage', 'การฝากที่ใช้งาน')) + '</div>' +
            U.kv([[L('Storage', 'เลขที่'), '<span class="num">' + esc(tx.id) + '</span>'],
              [L('Item', 'สิ่งของ'), esc(C.itemName(tx.item))],
              [L('Weight', 'น้ำหนัก'), '<span class="num">' + esc(C.fmtKg(tx.weight)) + '</span>'],
              [L('Payment', 'การชำระ'), U.st(tx.payment)]]) + '</div>'
            : '<div class="well card-tight small">' + esc(L('No active storage.', 'ไม่มีการฝากใช้งาน')) + '</div>') +
          '<div class="card od-stack" style="--od-gap:8px"><div class="caps">' + esc(L('Command history', 'ประวัติคำสั่ง')) + '</div>' +
          '<div class="table-wrap"><table class="table"><thead><tr><th>' + esc(L('Command', 'คำสั่ง')) + '</th><th>' + esc(L('Result', 'ผลลัพธ์')) + '</th><th>' + esc(L('At', 'เวลา')) + '</th></tr></thead><tbody>' +
          [['CMD-883 lock', 'acknowledged', C.fmtTime(C.vnow() - 4 * 3600000)],
            ['CMD-882 unlock', 'acknowledged', C.fmtTime(C.vnow() - 3.4 * 3600000)],
            ['CMD-881 buzzer', 'acknowledged', C.fmtTime(C.vnow() - 3.4 * 3600000 - 60000)],
            ['CMD-880 lock', 'timeout', C.fmtTime(C.vnow() - 1 * 86400000)]].map(function (r) {
            return '<tr><td class="num">' + esc(r[0]) + '</td><td>' + U.st(r[1] === 'acknowledged' ? 'acknowledged' : 'timedout') + '</td><td class="num">' + esc(r[2]) + '</td></tr>';
          }).join('') + '</tbody></table></div>' +
          '<span class="caption">' + esc(L('Unsupported commands are read-only — no unrestricted unlock or force-available.', 'คำสั่งที่ไม่รองรับเป็นแบบอ่านอย่างเดียว — ไม่มีปลดล็อกไร้ข้อจำกัด')) + '</span></div>' +
          '</div></div>'
          : '<div class="well card-tight">' + esc(L('Select Locker 01 to view its twin and sensors.', 'เลือกตู้ 01 เพื่อดูทวินและเซ็นเซอร์')) + '</div>') +
        '</div>';
    }
  };

  /* ============ 33 Live IoT monitoring ============ */
  function topoSvg() {
    function box(x, y, w, h, title, sub, accent) {
      return '<g><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="10" fill="var(--surface)" stroke="' + (accent || 'var(--border-2)') + '" stroke-width="2"/>' +
        '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 - 4) + '" text-anchor="middle" style="font:600 13px var(--font);fill:var(--text)">' + esc(title) + '</text>' +
        (sub ? '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 16) + '" text-anchor="middle" class="axis-text">' + esc(sub) + '</text>' : '') + '</g>';
    }
    function line(x1, y1, x2, y2, dash) {
      return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="var(--brand)" stroke-width="2"' + (dash ? ' stroke-dasharray="6 5"' : '') + '/>';
    }
    return '<svg viewBox="0 0 760 300" style="width:100%;height:auto" role="img" aria-label="' + esc(L('Device topology', 'ผังอุปกรณ์')) + '">' +
      line(160, 90, 300, 90) + line(460, 90, 600, 90) +
      line(380, 130, 380, 190) + line(380, 190, 200, 190) + line(380, 190, 560, 190) +
      line(160, 90, 160, 190, true) + line(600, 90, 600, 190, true) +
      box(40, 55, 120, 70, 'Raspberry Pi 5', 'Gateway', 'var(--brand-ink)') +
      box(300, 55, 160, 70, 'MQTT Broker', 'local on Pi') +
      box(600, 55, 120, 70, 'ESP32 Node', 'Arduino C/C++', 'var(--brand-ink)') +
      box(300, 175, 160, 60, 'AI Service', 'REST inspection') +
      box(40, 175, 120, 60, 'KY-018 / presence', 'local I/O') +
      box(600, 175, 120, 60, 'Load · Presence · IMU · Temp', 'attached') +
      box(40, 250, 180, 40, 'Firebase RTDB · InfluxDB', 'protected access') +
      box(540, 250, 180, 40, 'Solenoid · Buzzer', 'authorized commands') +
      line(160, 280, 300, 280) + line(460, 280, 540, 280) +
      '<text x="230" y="82" class="axis-text">HTTPS (protected)</text>' +
      '<text x="480" y="82" class="axis-text">MQTT pub/sub</text>' +
      '<text x="392" y="215" class="axis-text">images</text>' +
      '<text x="8" y="240" class="axis-text">browser never connects to broker/DB directly</text>' +
      '</svg>';
  }
  screens['33'] = {
    chrome: 'admin', page: 'iot', title: ['Live IoT monitoring', 'ติดตาม IoT แบบสด'],
    main: function () {
      g();
      var tab = S.admin.iot || 'overview';
      var health = C.servicesHealth();
      var head = '<div class="od-row" style="justify-content:space-between;flex-wrap:wrap">' +
        '<div class="h2">' + esc(L('Unified IoT workspace', 'ศูนย์ IoT รวม')) + '</div>' +
        '<span class="chip ' + (S.demo.net === 'offline' ? 'chip-danger' : 'chip-ok') + '"><span class="dot"></span>' +
        esc(S.demo.net === 'offline' ? L('Gateway unreachable', 'เข้าถึงเกตเวย์ไม่ได้') : L('Browser → protected gateway API', 'เบราว์เซอร์ → API ที่ป้องกัน')) + '</span></div>' +
        U.tabs([
          { id: 'overview', label: L('Overview', 'ภาพรวม') },
          { id: 'topology', label: L('Device topology', 'ผังอุปกรณ์') },
          { id: 'analytics', label: L('Sensor analytics', 'วิเคราะห์เซ็นเซอร์') },
          { id: 'events', label: L('MQTT & Events', 'MQTT และเหตุการณ์') }
        ], tab, 'admin-iot-tab');
      var body = '';
      if (tab === 'overview') {
        body = '<div class="grid-4">' + health.map(function (h) {
          var sp = h.key === 'influx' ? CH.spark(C.SERIES.temp, 'line-2') : h.key === 'mqtt' ? CH.spark(C.SERIES.imu, 'line-3') : h.key === 'esp32' ? CH.spark(C.SERIES.weight, 'line-1') : '';
          return '<div class="sensor-card"><div class="od-row" style="justify-content:space-between"><span class="strong small">' + esc(h.name) + '</span>' + statusHealthChip(h.status) + '</div>' +
            (sp ? '<div class="chart">' + sp + '</div>' : '<div class="s-fresh">' + I('server') + '<span>' + esc(h.status === 'online' ? L('heartbeat ok', 'เฮาร์ตบีตปกติ') : L('no fresh data', 'ไม่มีข้อมูลใหม่')) + '</span></div>') + '</div>';
        }).join('') + '</div>';
      } else if (tab === 'topology') {
        body = '<div class="card"><div class="topo">' + topoSvg() + '</div>' +
          '<div class="pill-row"><span class="chip">' + esc(L('Camera → AI (REST)', 'กล้อง → AI (REST)')) + '</span>' +
          '<span class="chip">' + esc(L('Solenoid/buzzer: authorized cmds only', 'โซลินอยด์/บัซเซอร์: คำสั่งที่อนุมัติเท่านั้น')) + '</span>' +
          '<span class="chip chip-warn">' + esc(L('No door-position sensor', 'ไม่มีเซ็นเซอร์ตำแหน่งประตู')) + '</span></div></div>';
      } else if (tab === 'analytics') {
        var range = S.admin.range || '24h';
        var metric = S.admin.metric || 'temp';
        var series = metric === 'weight' ? C.SERIES.weight : metric === 'imu' ? C.SERIES.imu : C.SERIES.temp;
        var unit = metric === 'weight' ? ' kg' : metric === 'imu' ? ' g' : '°C';
        var min = Math.min.apply(null, series), max = Math.max.apply(null, series);
        var avg = series.reduce(function (a, b) { return a + b; }, 0) / series.length;
        body = '<div class="od-row" style="gap:12px;flex-wrap:wrap">' +
          U.sel({ bind: 'admin.metric', label: L('Metric', 'เมตริก'), value: metric, options: [['temp', L('Temperature', 'อุณหภูมิ')], ['weight', L('Weight', 'น้ำหนัก')], ['imu', L('IMU magnitude', 'ความแรง IMU')]] }) +
          '<div class="field"><span class="field-label">' + esc(L('Range', 'ช่วงเวลา')) + '</span>' +
          '<div class="pill-row">' + [['15m', '15m'], ['30m', '30m'], ['1h', '1h'], ['6h', '6h'], ['24h', '24h'], ['7d', '7d'], ['custom', L('Custom', 'กำหนดเอง')]].map(function (r) {
            return '<button type="button" class="chip" aria-pressed="' + (range === r[0]) + '" data-act="admin-range" data-val="' + r[0] + '" data-fk="rg-' + r[0] + '" style="' + (range === r[0] ? 'border-color:var(--brand-ink);color:var(--brand-ink)' : '') + '">' + esc(r[1]) + '</button>';
          }).join('') + '</div></div>' +
          '<span class="grow"></span>' +
          U.btn({ label: L('Export CSV', 'ส่งออก CSV'), act: 'admin-csv', variant: 'outline', size: 'sm', icon: 'download' }) +
          '</div>' +
          '<div class="card od-stack" style="--od-gap:10px">' +
          '<div class="od-row" style="justify-content:space-between"><span class="strong">' + esc(L('Trend · ', 'แนวโน้ม · ')) + esc(metric === 'temp' ? L('temperature', 'อุณหภูมิ') : metric === 'weight' ? L('weight', 'น้ำหนัก') : L('IMU magnitude', 'ความแรง IMU')) + ' (' + esc(range) + ')</span>' +
          '<span class="caption num">' + esc(L('min ', 'ต่ำสุด ') + min.toFixed(2) + unit + ' · avg ' + avg.toFixed(2) + unit + ' · max ' + max.toFixed(2) + unit) + '</span></div>' +
          '<div class="chart">' + CH.line({ labels: seriesLabels(), series: [{ name: metric, values: series }], h: 200, yUnit: unit }) + '</div>' +
          (metric === 'imu' ? '<div class="chart">' + CH.line({ labels: seriesLabels(), series: [{ name: L('Ambient light (0-100)', 'แสงสว่าง (0-100)'), values: C.SERIES.light }], h: 140 }) + '</div>' +
            '<span class="caption">' + esc(L('Small multiples instead of a dual axis', 'ใช้กราฟแยกช่องแทนสองแกน')) + '</span>' : '') +
          '<div class="btn-row"><button type="button" class="btn btn-outline btn-sm" data-act="admin-table-view" data-fk="tb1">' + I('clipboard') + esc(L('View as table', 'ดูเป็นตาราง')) + '</button></div>' +
          (S.admin.showTable ? CH.table([L('Time', 'เวลา'), L('Value', 'ค่า')], series.slice(0, 12).map(function (v, i) { return [seriesLabels()[i], v + unit]; })) : '') +
          '</div>';
      } else {
        body = '<div class="card od-stack" style="--od-gap:8px">' +
          '<div class="od-row" style="justify-content:space-between"><span class="strong">' + esc(L('Event stream', 'สตรีมเหตุการณ์')) + '</span>' +
          '<span class="caption">' + esc(L('secrets redacted', 'ข้อมูลลับถูกปกปิด')) + '</span></div>' +
          S.db.events.map(function (e) {
            return '<div class="well card-tight od-row" style="justify-content:space-between;gap:10px">' +
              '<span class="pill-row"><span class="chip chip-' + (e.kind === 'command' ? 'info' : e.kind === 'telemetry' ? 'brand' : 'ok') + '">' + esc(e.kind) + '</span>' +
              '<span class="small num">' + esc(e.msg) + '</span></span>' +
              '<span class="caption num">' + esc(C.fmtTime(e.at)) + '</span></div>';
          }).join('') + '</div>';
      }
      return '<div class="reveal od-stack" style="--od-gap:16px">' + head + body + '</div>';
    }
  };

  /* ============ 34 Transactions ============ */
  function txTimeline(t) {
    var insp = S.db.inspections.find(function (i) { return i.tx === t.id; });
    var rows = [
      [insp ? (insp.result === 'approved' ? L('AI inspection approved', 'ผ่านการตรวจสอบ AI') : L('AI: ' + insp.result, 'AI: ' + insp.result)) : L('AI result not recorded', 'ไม่มีบันทึกผล AI'), C.fmtTime(insp ? insp.at : t.depositedAt - 120000), insp ? 'is-ok' : ''],
      [L('Deposited & secured', 'ฝากและปิดล็อก'), C.fmtTime(t.depositedAt), 'is-ok'],
      [L('Lock command ACK', 'ยืนยันคำสั่งล็อก'), C.fmtTime(t.depositedAt + 15000), 'is-ok'],
      [t.claim === 'claimed' ? L('Owner claimed', 'เจ้าของรับสิทธิ์แล้ว') : L('Claim not recorded', 'ไม่มีบันทึกการรับสิทธิ์'), t.claim === 'claimed' ? C.fmtTime(t.depositedAt + 40000) : '—', t.claim === 'claimed' ? 'is-ok' : ''],
      [t.payment === 'paid' ? L('Payment (simulated)', 'ชำระ (จำลอง)') : L('Payment ' + t.payment, 'การชำระ ' + t.payment), t.paidAt ? C.fmtTime(t.paidAt) : '—', t.payment === 'paid' ? 'is-ok' : t.payment === 'failed' ? 'is-danger' : 'is-warn'],
      [t.retrievedAt ? L('Item removal confirmed', 'ยืนยันนำของออกแล้ว') : L('Removal not recorded', 'ไม่มีบันทึกการนำออก'), t.retrievedAt ? C.fmtTime(t.retrievedAt - 30000) : '—', t.retrievedAt ? 'is-ok' : ''],
      [t.storage === 'completed' ? L('Return & completion', 'คืนตู้และเสร็จสิ้น') : L('Completion not reached', 'ยังไม่เสร็จสิ้น'), t.retrievedAt ? C.fmtTime(t.retrievedAt) : '—', t.storage === 'completed' ? 'is-ok' : 'is-warn']
    ];
    return '<div class="timeline">' + rows.map(function (r) {
      return '<div class="tl-item ' + r[2] + '"><span class="tl-dot">' + I(r[2] === 'is-ok' ? 'check' : r[2] === 'is-danger' ? 'x' : 'clock') + '</span>' +
        '<div class="tl-body"><span class="small strong">' + esc(r[0]) + '</span><span class="caption num">' + esc(r[1]) + '</span></div></div>';
    }).join('') + '</div>';
  }

  screens['34'] = {
    chrome: 'admin', page: 'tx', title: ['Transactions', 'รายการธุรกรรม'],
    main: function () {
      g();
      var f = S.admin;
      var q = (f.fQ || '').toLowerCase();
      var list = S.db.tx.filter(function (t) {
        if (f.fStatus !== 'all' && t.storage !== f.fStatus) return false;
        if (f.fPay !== 'all' && t.payment !== f.fPay) return false;
        if (f.fDate === 'today' && t.day !== 0) return false;
        if (f.fDate === 'week' && t.day > 6) return false;
        if (q) {
          var item = C.itemPair(t.item);
          if ((t.id + ' ' + t.locker + ' ' + item.en + ' ' + item.th).toLowerCase().indexOf(q) < 0) return false;
        }
        return true;
      });
      var srt = f.txSort || null;
      if (srt && srt.key) {
        list = list.slice().sort(function (a, b) {
          var va, vb;
          switch (srt.key) {
            case 'id': va = a.id; vb = b.id; break;
            case 'item': va = C.itemPair(a.item).en; vb = C.itemPair(b.item).en; break;
            case 'locker': va = a.locker; vb = b.locker; break;
            case 'weight': va = a.weight; vb = b.weight; break;
            case 'date': va = a.depositedAt; vb = b.depositedAt; break;
            case 'total': va = a.fee.total; vb = b.fee.total; break;
            case 'storage': va = a.storage; vb = b.storage; break;
            case 'payment': va = a.payment; vb = b.payment; break;
            default: va = a.depositedAt; vb = b.depositedAt;
          }
          var r = va < vb ? -1 : va > vb ? 1 : 0;
          return srt.dir === 'asc' ? r : -r;
        });
      }
      var perPage = 8;
      var pages = Math.max(1, Math.ceil(list.length / perPage));
      var page = Math.min(Math.max(0, f.txPage || 0), pages - 1);
      var shown = list.slice(page * perPage, page * perPage + perPage);
      var sel = S.db.tx.find(function (t) { return t.id === f.txSel; }) || list[0];
      var view = f.txView || 'table';
      var pager = pages > 1 ? '<div class="od-row" style="justify-content:center;gap:12px">' +
        U.btn({ label: '‹', act: 'admin-tx-page', val: '-1', variant: 'outline', size: 'sm', disabled: page === 0, fk: 'txp-prev' }) +
        '<span class="caption num">' + esc((page + 1) + ' / ' + pages) + '</span>' +
        U.btn({ label: '›', act: 'admin-tx-page', val: '1', variant: 'outline', size: 'sm', disabled: page >= pages - 1, fk: 'txp-next' }) +
        '</div>' : '';
      var head = '<div class="od-row" style="justify-content:space-between;flex-wrap:wrap;gap:12px">' +
        '<div class="h2">' + esc(L('Storage transactions', 'ธุรกรรมการฝาก')) + '</div>' +
        '<div class="seg" role="group" aria-label="' + esc(L('View', 'มุมมอง')) + '">' +
        '<button type="button" data-act="admin-tx-view" data-val="table" aria-pressed="' + (view === 'table') + '" data-fk="v-t">' + esc(L('Table', 'ตาราง')) + '</button>' +
        '<button type="button" data-act="admin-tx-view" data-val="cards" aria-pressed="' + (view === 'cards') + '" data-fk="v-c">' + esc(L('Cards', 'การ์ด')) + '</button></div></div>' +
        '<div class="od-row" style="gap:10px;flex-wrap:wrap">' +
        '<div class="search-wrap" style="min-width:200px">' + I('search') +
        '<input class="input search-input" type="search" data-bind="admin.fQ" data-fk="txq" value="' + esc(f.fQ || '') + '" placeholder="' + esc(L('Search ID, item, locker', 'ค้นหาเลขที่ สิ่งของ ตู้')) + '" aria-label="' + esc(L('Search transactions', 'ค้นธุรกรรม')) + '"></div>' +
        U.sel({ bind: 'admin.fStatus', label: L('Storage', 'สถานะ'), value: f.fStatus, options: [['all', L('All', 'ทั้งหมด')], ['active', L('Active', 'ฝากอยู่')], ['completed', L('Completed', 'เสร็จสิ้น')], ['exception', L('Exception', 'ข้อยกเว้น')], ['cancelled', L('Cancelled', 'ยกเลิก')]] }) +
        U.sel({ bind: 'admin.fPay', label: L('Payment', 'การชำระ'), value: f.fPay, options: [['all', L('All', 'ทั้งหมด')], ['paid', L('Paid', 'ชำระแล้ว')], ['unpaid', L('Unpaid', 'ยังไม่ชำระ')], ['failed', L('Failed', 'ล้มเหลว')], ['expired', L('Expired', 'หมดอายุ')]] }) +
        U.sel({ bind: 'admin.fDate', label: L('Date', 'วันที่'), value: f.fDate, options: [['all', L('All time', 'ทุกช่วง')], ['today', L('Today', 'วันนี้')], ['week', L('7 days', '7 วัน')]] }) +
        U.btn({ label: L('Export', 'ส่งออก'), act: 'admin-tx-export', variant: 'outline', size: 'sm', icon: 'download' }) +
        '</div>';

      var tableView = '<div class="split-table">' +
        '<div class="table-wrap"><table class="table"><thead><tr>' +
        [['id', 'ID'], ['item', L('Item', 'สิ่งของ')], ['locker', L('Locker', 'ตู้')], ['weight', L('Weight', 'น้ำหนัก')],
          ['date', L('Deposited', 'ฝากเมื่อ')], ['total', L('Total', 'รวม')], ['storage', L('Storage', 'สถานะ')], ['payment', L('Pay', 'ชำระ')]]
          .map(function (h) {
            var on = f.txSort && f.txSort.key === h[0];
            return '<th scope="col"><button type="button" class="sort-btn" data-act="admin-tx-sort" data-val="' + h[0] +
              '" data-fk="ts-' + h[0] + '" title="' + esc(L('Sort by this column', 'เรียงตามคอลัมน์นี้')) + '">' +
              esc(h[1]) + (on ? (f.txSort.dir === 'asc' ? ' ↑' : ' ↓') : '') + '</button></th>';
          }).join('') +
        '</tr></thead><tbody>' + shown.map(function (t) {
          var item = C.itemPair(t.item);
          return '<tr data-act="admin-tx-sel" data-val="' + esc(t.id) + '" data-fk="tx-' + esc(t.id) + '" aria-selected="' + (sel && sel.id === t.id) + '" tabindex="0">' +
            '<td class="num strong">' + esc(t.id) + '</td><td>' + esc(L(item.en, item.th)) + '</td><td>' + esc(t.locker) + '</td>' +
            '<td class="num">' + esc(t.weight.toFixed(2)) + '</td><td class="num">' + esc(C.fmtDate(t.depositedAt)) + '</td>' +
            '<td class="num">' + esc(C.fmtMoney(t.fee.total)) + '</td><td>' + U.st(t.storage) + '</td><td>' + U.st(t.payment) + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        inspector(sel) + '</div>';

      var cardView = '<div class="grid-3">' + shown.map(function (t) {
        var item = C.itemPair(t.item);
        return '<button type="button" class="list-card" data-act="admin-tx-sel" data-val="' + esc(t.id) + '" data-fk="tc-' + esc(t.id) + '" aria-selected="' + (sel && sel.id === t.id) + '">' +
          '<div class="lc-top"><span class="strong num">' + esc(t.id) + '</span>' + U.st(t.storage) + '</div>' +
          '<div class="small">' + esc(L(item.en, item.th)) + ' · ' + esc(C.fmtKg(t.weight)) + '</div>' +
          '<div class="od-row" style="justify-content:space-between"><span class="strong num">' + esc(C.fmtMoney(t.fee.total)) + '</span>' + U.st(t.payment) + '</div></button>';
      }).join('') + '</div>' + (sel ? '<div class="inspector">' + inspectorInner(sel) + '</div>' : '');

      function inspector(t) { return t ? '<div class="inspector">' + inspectorInner(t) + '</div>' : '<div class="inspector">' + U.empty({ icon: 'inbox', title: L('Select a transaction', 'เลือกธุรกรรม') }) + '</div>'; }
      function inspectorInner(t) {
        if (!t) return U.empty({ icon: 'inbox', title: L('Select a transaction', 'เลือกธุรกรรม') });
        var item = C.itemPair(t.item);
        return '<div class="od-row" style="justify-content:space-between"><span class="h3 num">' + esc(t.id) + '</span>' + U.st(t.storage) + '</div>' +
          '<div class="record-top"><div class="record-thumb">' + I('package') + '</div>' +
          '<div><div class="strong">' + esc(L(item.en, item.th)) + '</div>' +
          '<div class="caption">' + esc(L('Locker', 'ตู้') + ' ' + t.locker + ' · ' + C.fmtKg(t.weight)) + '</div></div></div>' +
          '<div class="pill-row">' + U.st(t.inspection) + U.st(t.payment) + U.st(t.claim) + '</div>' +
          '<div class="caps">' + esc(L('Status dimensions (separate)', 'มิติสถานะ (แยกกัน)')) + '</div>' +
          U.kv([
            [L('Locker op', 'การทำงานตู้'), esc(U.stText(t.storage === 'active' ? 'occupied' : t.storage === 'completed' ? 'available' : t.storage))],
            [L('Storage', 'การฝาก'), esc(U.stText(t.storage))],
            [L('Payment', 'การชำระ'), esc(U.stText(t.payment))],
            [L('Inspection', 'ตรวจสอบ'), esc(U.stText(t.inspection))],
            [L('Owner access', 'สิทธิ์เจ้าของ'), esc(U.stText(t.claim))]
          ]) +
          '<div class="caps">' + esc(L('Pricing snapshot', 'อัตราที่บันทึก')) + '</div>' +
          U.kv([
            [L('Base / rate', 'ค่าฐาน / อัตรา'), '<span class="num">' + esc(C.fmtMoney(t.fee.base) + ' / ' + C.fmtMoney(t.fee.rate)) + '</span>'],
            [L('Hours', 'ชั่วโมง'), '<span class="num">' + t.fee.hours + '</span>'],
            [L('Total', 'รวม'), '<span class="strong num">' + esc(C.fmtMoney(t.fee.total)) + '</span>']
          ]) +
          '<div class="caps">' + esc(L('Lifecycle', 'วงจรชีวิต')) + '</div>' + txTimeline(t) +
          '<div class="caps">' + esc(L('Audit', 'บันทึกตรวจสอบ')) + '</div>' +
          '<div class="caption">' + esc(L('No PIN, recovery codes or tokens in this view.', 'ไม่มี PIN รหัสกู้คืน หรือโทเค็นในมุมมองนี้')) + '</div>' +
          (t.storage === 'exception' ? U.banner({ kind: 'danger', title: L('Paid unlock / payment exception', 'ข้อยกเว้นการชำระ/ปลดล็อก'), text: esc(L('Routed to controlled recovery — historical record stays read-only.', 'ส่งไปยังขั้นตอนกู้คืนที่ควบคุม — บันทึกประวัติอ่านอย่างเดียว')) }) : '');
      }

      return '<div class="reveal od-stack" style="--od-gap:16px">' + head +
        (list.length ? (view === 'table' ? tableView : cardView) + pager
          : U.empty({ icon: 'search', title: L('No transactions match', 'ไม่พบธุรกรรม'), text: L('Clear filters to see all records.', 'ล้างตัวกรองเพื่อดูรายการทั้งหมด') })) +
        '</div>';
    }
  };

  /* ---------------- acts ---------------- */
  acts['admin-login'] = function () {
    g();
    if (!(S.admin.email || '').trim() || !(S.admin.pw || '')) {
      S.admin.loginErr = L('Enter your email and password first', 'กรอกอีเมลและรหัสผ่านให้ครบก่อน');
      C.render();
      return;
    }
    S.admin.loggingIn = true; S.admin.loginErr = ''; C.render();
    window.setTimeout(function () {
      g();
      var ok = (S.admin.email || '').trim() === FIXTURE_EMAIL && (S.admin.pw || '') === FIXTURE_PW;
      S.admin.loggingIn = false;
      if (ok) {
        S.admin.authed = true; S.admin.loginErr = '';
        C.audit('Admin login', 'เข้าสู่ระบบแอดมิน');
        C.go('31');
      } else {
        S.admin.loginErr = L('Invalid credentials or unauthorized role (fixture check).', 'ข้อมูลไม่ถูกต้องหรือไม่มีสิทธิ์ (ตรวจสอบด้วยข้อมูลจำลอง)');
        C.render();
      }
    }, 900);
  };
  acts['admin-login-form'] = function (val, ev) { acts['admin-login'](); };
  acts['admin-toggle-pw'] = function () { g(); S.admin.showPw = !S.admin.showPw; C.render(); };
  acts['admin-logout'] = function () {
    g(); S.admin.authed = false; S.admin.pw = '';
    C.audit('Admin logout', 'ออกจากระบบแอดมิน');
    C.go('30');
  };
  /* Live sensor values for the overview card. live.js patches these spans as
     each SSE snapshot arrives, so they update without re-rendering the page. */
  function liveSensorHtml() {
    var st = C.getState();
    var sen = C.sensors();
    var p = (st.db && st.db.livePresence) || null;
    var label = p
      ? (p.confirmed ? L('Person present', 'ตรวจพบคน')
        : p.valid === false ? L('No person · sensor has no reading', 'ไม่พบคน · เซ็นเซอร์อ่านค่าไม่ได้')
        : L('No person', 'ไม่พบคน'))
      : sen.ultra;
    var cm = p && p.distance_cm != null ? p.distance_cm : sen.ultraCm;
    return {
      weight: sen.weight == null ? '—' : sen.weight.toFixed(2) + ' kg',
      temp: sen.temp == null ? '—' : sen.temp.toFixed(1) + ' °C',
      presence: esc(label || '—') + (cm != null ? ' <span class="num">· ' + Number(cm).toFixed(1) + ' cm</span>' : '')
    };
  }
  window.LocklyAdminLive = liveSensorHtml;

  acts['admin-go'] = function (val) { C.go(val); };
  acts['admin-locker'] = function (val) { g(); S.admin.lockerSel = val; C.render(); };
  acts['admin-hotspot'] = function (val) { g(); S.modal = 'hotspot:' + val; C.render(); };
  acts['admin-maint'] = function () { S.modal = 'maint'; C.render(); };
  acts['admin-maint-confirm'] = function () {
    g();
    var lk = C.locker01();
    if (lk.status === 'maintenance') { lk.status = C.activeTx() ? 'occupied' : 'available'; C.toast(L('Maintenance exited', 'ออกจากโหมดปรับปรุงแล้ว')); }
    else { lk.status = 'maintenance'; C.audit('Maintenance mode enabled', 'เปิดโหมดปรับปรุง'); C.toast(L('Maintenance mode on — deposits blocked', 'เปิดโหมดปรับปรุง — ปิดกั้นการฝาก')); }
    S.modal = null; C.render();
  };
  acts['admin-demo-reset'] = function () { S.modal = 'demo-reset'; C.render(); };
  acts['admin-demo-reset-confirm'] = function () {
    // Prototype-only behaviour; live.js replaces this with the gateway call.
    g();
    C.locker01().status = 'available';
    S.modal = null;
    C.toast(L('Locker reset — available', 'รีเซ็ตตู้แล้ว — ว่าง'));
    C.render();
  };
  acts['admin-iot-tab'] = function (val) { g(); S.admin.iot = val; C.render(); };
  acts['admin-range'] = function (val) { g(); S.admin.range = val; C.render(); };
  acts['admin-table-view'] = function () { g(); S.admin.showTable = !S.admin.showTable; C.render(); };
  acts['admin-csv'] = function () {
    g();
    var rows = ['time,value', C.SERIES.temp.map(function (v, i) { return seriesLabels()[i] + ',' + v; }).join('\n')].join('\n');
    try {
      var blob = new Blob([rows], { type: 'text/csv' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'lockly-sensor-export.csv';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    C.toast(window.LocklyLive && window.LocklyLive.active ? L('CSV exported', 'ส่งออก CSV แล้ว') : L('CSV exported (fixture data)', 'ส่งออก CSV แล้ว (ข้อมูลจำลอง)'));
    } catch (e) { C.toast(L('Export blocked in this environment', 'ส่งออกไม่ได้ในสภาพแวดล้อมนี้'), 'err'); }
  };
  acts['admin-tx-view'] = function (val) { g(); S.admin.txView = val; C.render(); };
  acts['admin-tx-sort'] = function (val) {
    g();
    var s = S.admin.txSort || { key: null, dir: 'desc' };
    if (s.key === val) s.dir = s.dir === 'asc' ? 'desc' : 'asc';
    else { s.key = val; s.dir = (val === 'date' || val === 'total' || val === 'weight') ? 'desc' : 'asc'; }
    S.admin.txSort = s; S.admin.txPage = 0; C.render();
  };
  acts['admin-tx-page'] = function (val) {
    g();
    var next = (S.admin.txPage || 0) + parseInt(val, 10);
    if (next >= 0) { S.admin.txPage = next; C.render(); }
  };
  acts['admin-tx-sel'] = function (val) { g(); S.admin.txSel = val; C.render(); };
  acts['admin-tx-export'] = function () { C.toast(L('Export is a mock action in this prototype', 'การส่งออกเป็นการกระทำจำลองในต้นแบบนี้')); };

  modals['maint'] = function () {
    return U.modal('m-maint', L('Toggle maintenance mode', 'สลับโหมดปรับปรุง'),
      '<p>' + esc(L('Maintenance blocks routine deposits and testing while a transaction is active. Every change is audited.', 'โหมดปรับปรุงปิดกั้นการฝากและการทดสอบระหว่างมีธุรกรรมอยู่ ทุกการเปลี่ยนแปลงถูกบันทึก')) + '</p>',
      '<div class="btn-row" style="justify-content:flex-end">' +
      U.btn({ label: L('Cancel', 'ยกเลิก'), act: 'modal-close', variant: 'outline' }) +
      U.btn({ label: L('Confirm', 'ยืนยัน'), act: 'admin-maint-confirm', variant: 'danger' }) + '</div>');
  };
  modals['demo-reset'] = function () {
    return U.modal('m-demo-reset', L('Reset locker for demo', 'รีเซ็ตตู้สำหรับเดโม'),
      '<p>' + esc(L('Ends the current deposit (it is kept as cancelled in the history) and sets locker 01 to Available. The lock is not moved — take any test item out of the locker first.',
        'ปิดรายการฝากปัจจุบัน (เก็บไว้ในประวัติเป็น “ยกเลิก”) และตั้งตู้ 01 เป็น “ว่าง” ระบบจะไม่สั่งล็อก/ปลดล็อก — กรุณานำของทดสอบออกจากตู้ก่อน')) + '</p>',
      '<div class="btn-row" style="justify-content:flex-end">' +
      U.btn({ label: L('Cancel', 'ยกเลิก'), act: 'modal-close', variant: 'outline' }) +
      U.btn({ label: L('Reset to available', 'รีเซ็ตเป็นว่าง'), act: 'admin-demo-reset-confirm', variant: 'danger' }) + '</div>');
  };
  modals['hotspot'] = function () {
    var id = (S.modal || '').split(':')[1] || 'scale';
    var data = {
      scale: [L('Load cell (HX711-class)', 'เซลล์โหลด (ระดับ HX711)'), L('Calibrated tare · stability window 2 s · proposed 5 kg capacity', 'เทียบศูนย์แล้ว · หน้าต่างคงที่ 2 วิ · ขีดจำกัด 5 กก. (ข้อเสนอ)')],
      ultra: [L('External presence', 'อัลตราโซนิกภายนอก'), L('Person outside — not a door sensor', 'บุคคลภายนอก — ไม่ใช่เซ็นเซอร์ประตู')],
      imu: [L('MPU6050', 'MPU6050'), L('Vibration anomaly is not proof of tampering', 'ค่าสั่นผิดปกติไม่ใช่หลักฐานการงัดแงะ')],
      temp: [L('KY-001 temperature', 'อุณหภูมิ KY-001'), L('Warning threshold configurable (demo 45 °C)', 'ขีดเตือนตั้งได้ (เดโม 45 °C)')],
      lock: [L('Solenoid lock', 'ล็อกโซลินอยด์'), L('Commands authorized by gateway only; ACK ≠ door closed', 'คำสั่งจากเกตเวย์เท่านั้น; ACK ≠ ประตูปิด')]
    }[id] || ['—', '—'];
    return U.modal('m-hotspot', data[0],
      '<p>' + esc(data[1]) + '</p>' +
      U.kv([
        [L('Last reading', 'ค่าล่าสุด'), '<span class="num">' + esc(id === 'temp' ? '28.4 °C' : id === 'scale' ? '4.00 kg' : '—') + '</span>'],
        [L('Freshness', 'ความสด'), esc(S.demo.fresh === 'fresh' ? L('2 s', '2 วิ') : S.demo.fresh === 'stale' ? L('94 s — stale', '94 วิ — เก่า') : L('offline', 'ออฟไลน์'))],
        [L('Detail history', 'ประวัติรายละเอียด'), esc(L('opens in sensor analytics', 'เปิดในหน้าวิเคราะห์เซ็นเซอร์'))]
      ]),
      U.btn({ label: L('Close', 'ปิด'), act: 'modal-close', variant: 'primary' }));
  };

})();
