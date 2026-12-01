/* Lockly core — utilities, bilingual copy helper, deterministic fixtures, mock store.
   All state is mock-only. No hardware, banking, or real auth is contacted. */
(function () {
  'use strict';

  /* ---------------- utilities ---------------- */
  function esc(s) {
    /* entities built at runtime so source stays entity-safe */
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      if (c === '&') return '&' + 'amp;';
      if (c === '<') return '&' + 'lt;';
      if (c === '>') return '&' + 'gt;';
      if (c === '"') return '&' + 'quot;';
      return '&' + '#39;';
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function L(en, th) { return (S && S.lang === 'th') ? th : en; }

  /* ---------------- clock (shared virtual fixture clock, Asia/Bangkok) ---------------- */
  var BOOT = Date.now();
  var EPOCH = Date.parse('2026-11-27T13:30:00+07:00');
  function vnow() {
    if (window.LocklyLive && window.LocklyLive.active) return window.LocklyLive.now();
    return EPOCH + (Date.now() - BOOT);
  }
  var TZ = 'Asia/Bangkok';
  function fmtDate(ms) {
    try {
      return new Intl.DateTimeFormat(S.lang === 'th' ? 'th-TH' : 'en-GB',
        { day: '2-digit', month: 'short', year: 'numeric', timeZone: TZ }).format(ms);
    } catch (e) { return new Date(ms).toLocaleString(); }
  }
  function fmtDay(ms) {
    try {
      return new Intl.DateTimeFormat(S.lang === 'th' ? 'th-TH' : 'en-GB',
        { weekday: 'short', day: 'numeric', month: 'short', timeZone: TZ }).format(ms);
    } catch (e) { return new Date(ms).toDateString(); }
  }
  function fmtTime(ms) {
    try {
      return new Intl.DateTimeFormat(S.lang === 'th' ? 'th-TH' : 'en-GB',
        { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ }).format(ms);
    } catch (e) { return new Date(ms).toTimeString(); }
  }
  function fmtDateTime(ms) { return fmtDate(ms) + ' · ' + fmtTime(ms); }
  function fmtMoney(n) { return '฿' + (Math.round(n * 100) / 100).toFixed(2); }
  function fmtKg(kg) { return (Math.round(kg * 100) / 100).toFixed(2) + ' kg'; }
  function fmtDur(ms) {
    var m = Math.max(0, Math.floor(ms / 60000));
    var h = Math.floor(m / 60); m = m % 60;
    if (S.lang === 'th') return h > 0 ? h + ' ชม. ' + m + ' น.' : m + ' นาที';
    return h > 0 ? h + 'h ' + m + 'm' : m + 'm';
  }
  function fmtCountdown(msLeft) {
    var s = Math.max(0, Math.ceil(msLeft / 1000));
    var m = Math.floor(s / 60); s = s % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }
  function seededRand(seed) {
    var a = seed >>> 0;
    return function () {
      a += 0x6D2B79F5; var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function series(seed, n, base, amp, spike) {
    var r = seededRand(seed), out = [], v = base;
    for (var i = 0; i < n; i++) {
      v += (r() - 0.5) * amp;
      v = base + (v - base) * 0.82;
      var val = v;
      if (spike && i === spike.i) val = spike.v;
      out.push(Math.round(val * 100) / 100);
    }
    return out;
  }

  /* ---------------- pricing / fixtures ---------------- */
  var CFG = {
    base: 10, rate: 5, maxKg: 5,
    pinLen: 6, pinAttempts: 5,
    pickupTtl: 30000, claimTtl: 600000, payTtl: 300000,
    captureCount: 3, successReturn: 15000,
    aiTimeout: 8000, stabilityMs: 2000, tempWarn: 45,
    model: 'lockly-vis-v0.3 (fixture)'
  };
  function cfg() { return (S && S.db && S.db.cfg) ? S.db.cfg : CFG; }
  function feeFor(kg, hours) {
    var c = cfg();
    var base = Number(c.base), rate = Number(c.rate);
    if (isNaN(base)) base = CFG.base;
    if (isNaN(rate)) rate = CFG.rate;
    // Same rule as gateway/app/pricing.py: half-hour blocks rounded up
    // (minimum one), base + rate x kg x hours, in satang rounded half-up.
    var halves = Math.max(1, Math.ceil(Math.max(0, hours) * 2 - 1e-9));
    var baseS = Math.round(base * 100), rateS = Math.round(rate * 100);
    var totalS = baseS + Math.floor(rateS * (Number(kg) || 0) * halves / 2 + 0.5);
    return { base: base, rate: rate, kg: kg, hours: halves / 2, total: totalS / 100 };
  }
  function hoursBetween(a, b) { return Math.max(0, (b - a) / 3600000); }

  var ITEMS = {
    backpack: { en: 'Backpack', th: 'เป้' },
    sleeve: { en: 'Laptop sleeve', th: 'ซองแล็ปท็อป' },
    gym: { en: 'Gym bag', th: 'กระเป๋ายิม' },
    docs: { en: 'Documents', th: 'เอกสาร' },
    grocery: { en: 'Groceries', th: 'ของชำ' },
    helmet: { en: 'Motorcycle helmet', th: 'หมวกกันน็อค' },
    coat: { en: 'Raincoat', th: 'เสื้อกันฝน' },
    phone: { en: 'Phone', th: 'โทรศัพท์' }
  };
  function itemName(key) { var it = ITEMS[key]; return it ? it[S.lang === 'th' ? 'th' : 'en'] : key; }
  function itemPair(key) { return ITEMS[key] || { en: key, th: key }; }

  var DAY = 86400000;
  var H = 3600000;

  function seedDB() {
    function mk(id, o) {
      var dep = EPOCH - (o.ago || 0);
      var dur = o.hours ? o.hours * H : null;
      var fee = o.fee === 0 ? { base: 0, rate: 0, kg: o.kg, hours: 0, total: 0 } : feeFor(o.kg, o.hours || 0);
      return {
        id: id, locker: '01', item: o.item, weight: o.kg,
        depositedAt: dep, retrievedAt: o.retrieved ? dep + dur : null,
        billingEnd: o.retrieved ? dep + dur : null,
        fee: fee,
        storage: o.storage || 'completed',            /* pending|active|retrieving|completed|cancelled|exception */
        payment: o.payment || 'paid',                 /* unpaid|pending|paid|failed|expired */
        paidAt: o.retrieved ? dep + dur - 5 * 60000 : null,
        inspection: o.inspection || 'approved',        /* pending|approved|rejected|inconclusive|error */
        claim: o.claim || (o.storage === 'active' ? 'claimed' : 'claimed'),
        access: o.storage === 'active' ? 'claimed' : 'closed',
        pickup: id.replace('LK-', 'PK') + '7f', claimTok: id.replace('LK-', 'CL') + 'a2',
        pin: o.pin || null,
        recoveryCode: o.recoveryCode || null,
        day: Math.floor((EPOCH - dep) / DAY),
        events: o.events || null,
        note: o.note || null
      };
    }
    var tx = [
      mk('LK-000129', { item: 'backpack', kg: 4.0, hours: 3.5, storage: 'active', payment: 'unpaid', ago: 3.5 * H, pin: '482915', recoveryCode: 'LKRC-7K4Q-9M2X' }),
      mk('LK-000128', { item: 'sleeve', kg: 1.2, hours: 1.25, ago: 5 * H, retrieved: true }),
      mk('LK-000127', { item: 'gym', kg: 3.5, hours: 2, ago: 7 * H, retrieved: true }),
      mk('LK-000126', { item: 'docs', kg: 0.6, hours: 0.5, ago: 9 * H, retrieved: true }),
      mk('LK-000125', { item: 'grocery', kg: 2.4, hours: 4, ago: 1 * DAY + 2 * H, retrieved: true }),
      mk('LK-000124', { item: 'helmet', kg: 1.0, hours: 6, ago: 1 * DAY + 9 * H, retrieved: true }),
      mk('LK-000123', { item: 'coat', kg: 0.8, hours: 0.75, ago: 2 * DAY + 3 * H, retrieved: true }),
      mk('LK-000122', { item: 'phone', kg: 1.5, hours: 5, ago: 2 * DAY + 8 * H, storage: 'exception', payment: 'failed', inspection: 'approved' }),
      mk('LK-000118', { item: 'backpack', kg: 2.0, hours: 2.5, ago: 4 * DAY + 1 * H, retrieved: true }),
      mk('LK-000117', { item: 'docs', kg: 0.5, hours: 0, fee: 0, storage: 'cancelled', payment: 'expired', ago: 5 * DAY + 4 * H, inspection: 'rejected' }),
      mk('LK-000115', { item: 'sleeve', kg: 3.2, hours: 1.5, ago: 6 * DAY + 5 * H, retrieved: true })
    ];

    var inspections = [
      { id: 'IN-0912', tx: 'LK-000129', at: EPOCH - 3.4 * H, result: 'approved', label: { en: 'Backpack', th: 'เป้' }, conf: 0.94, ms: 1820 },
      { id: 'IN-0911', tx: 'LK-000128', at: EPOCH - 5 * H, result: 'approved', label: { en: 'Sleeve', th: 'ซอง' }, conf: 0.91, ms: 1640 },
      { id: 'IN-0910', tx: 'LK-000117', at: EPOCH - 5 * DAY, result: 'rejected', label: { en: 'Lighter', th: 'ไฟแช็ก' }, conf: 0.88, ms: 2100 },
      { id: 'IN-0909', tx: 'LK-000127', at: EPOCH - 7 * H, result: 'approved', label: { en: 'Gym bag', th: 'กระเป๋ายิม' }, conf: 0.89, ms: 1710 },
      { id: 'IN-0908', tx: null, at: EPOCH - 8 * H, result: 'inconclusive', label: { en: 'Unknown', th: 'ไม่ทราบ' }, conf: 0.42, ms: 7600 },
      { id: 'IN-0907', tx: 'LK-000126', at: EPOCH - 9 * H, result: 'approved', label: { en: 'Documents', th: 'เอกสาร' }, conf: 0.96, ms: 1290 },
      { id: 'IN-0906', tx: 'LK-000125', at: EPOCH - 1 * DAY, result: 'approved', label: { en: 'Grocery bag', th: 'ถุงของชำ' }, conf: 0.87, ms: 1980 },
      { id: 'IN-0905', tx: 'LK-000124', at: EPOCH - 1 * DAY - 7 * H, result: 'approved', label: { en: 'Helmet', th: 'หมวก' }, conf: 0.93, ms: 1550 }
    ];

    var incidents = [
      {
        id: 'INC-0015', severity: 'warning', status: 'open',
        kind: { en: 'ESP32 telemetry stale', th: 'ข้อมูลเซ็นเซอร์ ESP32 ล้าสมัย' },
        detail: { en: 'No telemetry for 94 s on locker node. Last reading retained.', th: 'ไม่มีข้อมูล 94 วินาที แสดงค่าล่าสุดที่บันทึกไว้' },
        at: EPOCH - 52 * 60000, vibration: false
      },
      {
        id: 'INC-0014', severity: 'critical', status: 'resolved',
        kind: { en: 'Repeated vibration spike', th: 'ตรวจพบแรงสั่นสะเทือนผิดปกติ' },
        detail: { en: 'MPU6050 spike during occupied hours; inspected and resolved by admin.', th: 'ตรวจพบค่า MPU6050 สูงผิดปกติ ตรวจสอบและปิดกรณีแล้ว' },
        at: EPOCH - 1 * DAY - 5 * H, resolvedAt: EPOCH - 1 * DAY - 4 * H, vibration: true
      },
      {
        id: 'INC-0013', severity: 'info', status: 'resolved',
        kind: { en: 'Invalid PIN attempts (3)', th: 'ใส่ PIN ผิด 3 ครั้ง' },
        detail: { en: 'Rate limit engaged; no unlock issued.', th: 'ระบบจำกัดความพยายามแล้ว ไม่มีคำสั่งปลดล็อก' },
        at: EPOCH - 2 * DAY - 2 * H, resolvedAt: EPOCH - 2 * DAY - 2 * H + 3600000, vibration: false
      }
    ];

    var grants = [
      { id: 'SH-0031', nickname: 'Roommate', storage: 'LK-000129', status: 'active', createdAt: EPOCH - 2 * H, expiresAt: EPOCH + 22 * H, used: false },
      { id: 'SH-0029', nickname: 'Lab partner', storage: 'LK-000118', status: 'revoked', createdAt: EPOCH - 4 * DAY, expiresAt: EPOCH - 3 * DAY, revokedAt: EPOCH - 4 * DAY + 2 * H, used: true },
      { id: 'SH-0028', nickname: 'Family', storage: 'LK-000115', status: 'expired', createdAt: EPOCH - 6 * DAY, expiresAt: EPOCH - 5 * DAY, used: false }
    ];

    var cases = [
      {
        id: 'REC-201', method: 'assisted', status: 'pending', storage: 'LK-000129',
        reason: { en: 'Phone lost with owner session', th: 'ทำโทรศัพท์หายพร้อมเซสชันเจ้าของ' },
        createdAt: EPOCH - 90 * 60000,
        evidence: [
          { k: { en: 'Deposit receipt email', th: 'อีเมลใบเสร็จฝากของ' }, v: { en: 'Verified independently', th: 'ยืนยันแล้ว' }, ok: true },
          { k: { en: 'Locker station photo', th: 'รูปสถานีตู้' }, v: { en: 'Matches station 01', th: 'ตรงกับสถานี 01' }, ok: true },
          { k: { en: 'Item description', th: 'รายละเอียดสิ่งของ' }, v: { en: 'Matches record', th: 'ตรงกับบันทึก' }, ok: true }
        ],
        notes: ''
      },
      {
        id: 'REC-198', method: 'code', status: 'approved', storage: 'LK-000115',
        reason: { en: 'Session expired on shared device', th: 'เซสชันหมดอายุบนอุปกรณ์ที่ใช้ร่วม' },
        createdAt: EPOCH - 5 * DAY, decidedAt: EPOCH - 5 * DAY + 600000,
        evidence: [{ k: { en: 'Recovery code', th: 'รหัสกู้คืน' }, v: { en: 'Redeemed once', th: 'ใช้แล้ว 1 ครั้ง' }, ok: true }],
        notes: ''
      },
      {
        id: 'REC-195', method: 'assisted', status: 'rejected', storage: 'LK-000118',
        reason: { en: 'Claimed without matching evidence', th: 'ไม่มีหลักฐานที่ตรงกัน' },
        createdAt: EPOCH - 3 * DAY, decidedAt: EPOCH - 3 * DAY + 1800000,
        evidence: [
          { k: { en: 'Item photo', th: 'รูปสิ่งของ' }, v: { en: 'Shared link also has this', th: 'ลิงก์แชร์เข้าถึงรูปนี้ได้เช่นกัน' }, ok: false },
          { k: { en: 'Storage ID', th: 'เลขที่การฝาก' }, v: { en: 'Not ownership proof', th: 'ไม่ใช่หลักฐานความเป็นเจ้าของ' }, ok: false }
        ],
        notes: { en: 'Evidence insufficient — storage ID and item photo alone do not prove ownership.', th: 'หลักฐานไม่เพียงพอ — เลขที่การฝากและรูปสิ่งของไม่พิสูจน์ความเป็นเจ้าของ' }
      }
    ];

    var audit = [
      { at: EPOCH - 8 * 60000, who: 'admin@lockly.demo', act: { en: 'Admin login', th: 'เข้าสู่ระบบแอดมิน' }, id: 'AUD-4412' },
      { at: EPOCH - 40 * 60000, who: 'system', act: { en: 'Incident INC-0015 opened', th: 'เปิดกรณี INC-0015' }, id: 'AUD-4411' },
      { at: EPOCH - 2 * H, who: 'owner', act: { en: 'Share link SH-0031 created', th: 'สร้างลิงก์แชร์ SH-0031' }, id: 'AUD-4410' },
      { at: EPOCH - 1 * DAY - 4 * H, who: 'admin@lockly.demo', act: { en: 'Incident INC-0014 resolved', th: 'ปิดกรณี INC-0014' }, id: 'AUD-4409' },
      { at: EPOCH - 2 * DAY, who: 'admin@lockly.demo', act: { en: 'Configuration v12 saved', th: 'บันทึกค่ากำหนด v12' }, id: 'AUD-4408' },
      { at: EPOCH - 5 * DAY, who: 'system', act: { en: 'Recovery code redeemed (REC-198)', th: 'ใช้รหัสกู้คืน (REC-198)' }, id: 'AUD-4407' }
    ];

    var events = [];
    for (var i = 0; i < 24; i++) {
      var kind = i % 5 === 0 ? 'command' : (i % 3 === 0 ? 'telemetry' : 'heartbeat');
      events.push({
        at: EPOCH - (i + 1) * 47000, kind: kind,
        msg: kind === 'command'
          ? 'cmd/lock id=CMD-' + (880 + i) + ' ack=ok (ack≠door state)'
          : kind === 'telemetry'
            ? 'sensor/weight ' + (4 + (i % 3) * 0.01).toFixed(2) + 'kg · temp 28.' + (i % 7) + '°C'
            : 'gw/heartbeat seq=' + (5100 + i)
      });
    }

    return {
      cfg: JSON.parse(JSON.stringify(CFG)),
      lockers: { '01': { id: '01', installed: true, status: 'occupied', activeTx: 'LK-000129' }, '02': { id: '02', installed: false }, '03': { id: '03', installed: false } },
      tx: tx, inspections: inspections, incidents: incidents, grants: grants, cases: cases, audit: audit, events: events,
      configVersion: 12
    };
  }

  /* deterministic series (regenerated on demand, stable seed) */
  var SERIES = {
    temp: series(41, 48, 28.4, 0.5),
    weight: series(42, 48, 3.98, 0.04),
    imu: series(43, 48, 0.06, 0.05, { i: 20, v: 1.32 }),
    lux: series(44, 48, 180, 40)
  };

  /* ---------------- store ---------------- */
  var DEFAULTS = {
    lang: 'th', theme: 'light', screen: '01',
    scenario: 'active',
    demo: {
      ai: 'approved', cam: 'ready', weight: 'stable', ack: 'ok', pay: 'unpaid',
      paidUnlockFail: false, fresh: 'fresh', net: 'online',
      evidence: 'sufficient', history: 'normal', incident: 'open-warn', boxes: false,
      presence: false, services: 'all', claim: 'claimed'
    },
    dep: {
      step: '03', sel: null, guideAck: false, cam: 'idle', ai: 'pending', aiAt: 0,
      photo: true, weight: { status: 'ok', val: 4.0 }, pin: '', pin2: '', pinErr: '',
      ack: 'wait', reinspect: false, capCount: 0, doneId: null
    },
    ret: { step: '13', scanned: false, pin: '', pinTries: 0, pinErr: '', quoteAt: 0, unlock: 'wait', removal: 'none', doneId: null },
    mobile: {
      tab: 'storage', invStatus: 'ready', recId: null, claimStatus: 'idle',
      recMethod: 'code', recStatus: 'idle', recTries: 0, recInput: '',
      histQ: '', histFilter: 'all', shareDialog: false, shareNick: '', shareErr: ''
    },
    admin: {
      authed: false, collapsed: false, drawer: false, page: 'overview',
      iot: 'overview', pay: 'overview', ai: 'overview', alerts: 'overview', recovery: 'overview',
      range: '24h', txView: 'table', txSel: 'LK-000129', lockerSel: '01',
      incSel: 'INC-0015', caseSel: 'REC-201', setCat: 'general', gallerySel: 'IN-0912',
      loginErr: '', fStatus: 'all', fPay: 'all', fQ: '', fDate: 'all', dirty: false, savedFlash: false
    },
    navOpen: false, demoOpen: false, toast: null, modal: null, lastFocusKey: null
  };

  var S;
  function deepMerge(base, over) {
    var out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    if (!over || typeof over !== 'object') return out;
    Object.keys(over).forEach(function (k) {
      if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
        out[k] = deepMerge(base[k], over[k]);
      } else out[k] = over[k];
    });
    return out;
  }
  function loadState() {
    var raw = null;
    try { raw = window.localStorage.getItem('lockly-proto-v1'); } catch (e) { raw = null; }
    var parsed = null;
    try { parsed = raw ? JSON.parse(raw) : null; } catch (e) { parsed = null; }
    S = deepMerge(DEFAULTS, parsed || {});
    /* Thai is the system default until the user explicitly toggles the language */
    if (!S.langExplicit) S.lang = 'th';
    if (parsed && parsed.db && parsed.db.tx && parsed.db.tx.length) {
      /* same-origin persistence: keep the shared world so kiosk / mobile / admin agree */
      S.db = parsed.db;
      if (!S.db.cfg) S.db.cfg = JSON.parse(JSON.stringify(CFG));
    } else {
      S.db = seedDB();
      applyScenarioFlags();
    }
  }
  var saveTimer = null;
  function persist() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        var copy = Object.assign({}, S);
        delete copy.navOpen; delete copy.demoOpen; delete copy.toast; delete copy.modal;
        window.localStorage.setItem('lockly-proto-v1', JSON.stringify(copy));
      } catch (e) { /* sandbox may block storage — memory state still works */ }
    }, 150);
  }
  function resetAll() {
    try { window.localStorage.removeItem('lockly-proto-v1'); } catch (e) {}
    window.location.reload();
  }
  /* re-read the shared same-origin world into memory (another tab/app may have
     advanced state — e.g. mobile confirmed a payment while the kiosk waited) */
  function reloadFromStorage() {
    var raw = null;
    try { raw = window.localStorage.getItem('lockly-proto-v1'); } catch (e) { raw = null; }
    if (!raw) return false;
    try {
      var incoming = JSON.parse(raw);
      Object.keys(incoming).forEach(function (k) { S[k] = incoming[k]; });
      if (incoming.db) S.db = incoming.db;
      return true;
    } catch (e) { return false; }
  }

  /* scenario = world state; demo switches = orthogonal exception knobs.
     Rebuilds the fixture from the seed, then applies the selected world.
     Called on first load without persisted data and whenever the user
     explicitly switches scenario (a full world reset). */
  function applyScenarioFlags() {
    var sc = S.scenario;
    S.db = seedDB();
    S.demo = JSON.parse(JSON.stringify(DEFAULTS.demo));
    var db = S.db;
    if (sc === 'empty') {
      db.tx = db.tx.filter(function (t) { return t.id !== 'LK-000129'; });
      db.grants = db.grants.filter(function (g) { return g.storage !== 'LK-000129'; });
      db.cases = db.cases.filter(function (c) { return c.storage !== 'LK-000129'; });
      db.inspections = db.inspections.filter(function (i) { return i.tx !== 'LK-000129'; });
      db.lockers['01'] = { id: '01', installed: true, status: 'available', activeTx: null };
      S.demo.claim = 'none';
    } else if (sc === 'maintenance') {
      db.tx = db.tx.filter(function (t) { return t.id !== 'LK-000129'; });
      db.grants = db.grants.filter(function (g) { return g.storage !== 'LK-000129'; });
      db.cases = db.cases.filter(function (c) { return c.storage !== 'LK-000129'; });
      db.inspections = db.inspections.filter(function (i) { return i.tx !== 'LK-000129'; });
      db.lockers['01'] = { id: '01', installed: true, status: 'maintenance', activeTx: null };
      S.demo.claim = 'none';
    } else if (sc === 'offline') {
      db.lockers['01'].status = 'unavailable';
      S.demo.net = 'offline'; S.demo.fresh = 'offline'; S.demo.services = 'db-down';
    }
    if (sc === 'active') {
      var a = db.tx.find(function (t) { return t.id === 'LK-000129'; });
      if (a) {
        a.claim = (S.demo.claim === 'claimed') ? 'claimed' : (S.demo.claim === 'expired' ? 'expired' : 'unclaimed');
        a.payment = (S.demo.pay === 'paid') ? 'paid' : (S.demo.pay === 'failed' ? 'failed' : (S.demo.pay === 'expired' ? 'expired' : 'unpaid'));
        if (a.payment === 'paid' && !a.paidAt) a.paidAt = EPOCH - 20 * 60000;
      }
    }
    resetFlows();
  }
  function resetFlows() {
    S.dep = JSON.parse(JSON.stringify(DEFAULTS.dep));
    S.ret = JSON.parse(JSON.stringify(DEFAULTS.ret));
    S.mobile.recId = null; S.mobile.invStatus = 'ready'; S.mobile.claimStatus = 'idle';
    S.mobile.recStatus = 'idle'; S.mobile.recTries = 0; S.mobile.histQ = '';
  }

  /* ---------------- selectors ---------------- */
  function activeTx() { return S.db.tx.find(function (t) { return t.storage === 'active'; }) || null; }
  function ownerStorage() {
    var a = activeTx();
    if (!a) return null;
    return (a.claim === 'claimed' || S.demo.claim === 'claimed') ? a : null;
  }
  function completedTx() {
    return S.db.tx.filter(function (t) { return t.storage === 'completed'; })
      .sort(function (a, b) { return (b.retrievedAt || 0) - (a.retrievedAt || 0); });
  }
  function payState(t) {
    if (t && t.storage === 'completed' && t.payment === 'paid') return 'paid';
    return S.demo.pay;
  }
  function effectivePay() {
    if (S.demo.pay === 'paid') return 'paid';
    return S.demo.pay;
  }
  function locker01() { return S.db.lockers['01']; }
  function sensors() {
    if (window.LocklyLive && window.LocklyLive.active) return window.LocklyLive.sensors();
    var fresh = S.demo.fresh;
    return {
      weight: fresh === 'offline' ? null : (locker01().status === 'occupied' ? 4.0 : 0.0),
      temp: fresh === 'offline' ? null : 28.4,
      ultra: fresh === 'offline' ? null : (locker01().status === 'occupied' ? L('Item present', 'มีสิ่งของอยู่') : L('Empty', 'ว่าง')),
      imu: fresh === 'offline' ? null : L('Normal', 'ปกติ'),
      fresh: fresh,
      at: fresh === 'stale' ? EPOCH - 94000 : vnow()
    };
  }
  function servicesHealth() {
    if (window.LocklyLive && window.LocklyLive.active) return window.LocklyLive.servicesHealth();
    var mode = S.demo.services || 'all';
    function h(key, en, th, def) {
      var st = def;
      if (mode === 'mqtt-down' && (key === 'mqtt' || key === 'esp32')) st = 'offline';
      if (mode === 'influx-stale' && key === 'influx') st = 'stale';
      if (mode === 'db-down' && (key === 'firebase')) st = 'offline';
      if (S.demo.net === 'offline') st = (key === 'gateway') ? 'offline' : st;
      return { key: key, name: en + ' / ' + th, status: st };
    }
    return [
      h('gateway', 'Gateway', 'เกตเวย์', 'online'),
      h('esp32', 'ESP32 Node', 'โหนด ESP32', 'online'),
      h('mqtt', 'MQTT Broker', 'เบรกเกอร์ MQTT', 'online'),
      h('ai', 'AI Service', 'บริการ AI', 'online'),
      h('firebase', 'Firebase RTDB', 'Firebase RTDB', 'online'),
      h('influx', 'InfluxDB', 'InfluxDB', 'online')
    ];
  }

  /* ---------------- mutations ---------------- */
  var renderFn = null;
  function setRender(fn) { renderFn = fn; }
  function render() {
    persist();
    if (renderFn) renderFn();
  }
  function go(screen) {
    S.screen = screen;
    S.navOpen = false;
    render();
    var main = $('#app .shell');
    if (main) main.scrollTop = 0;
    window.scrollTo(0, 0);
  }
  function toast(msg, kind) {
    S.toast = { msg: msg, kind: kind || 'ok', at: Date.now() };
    render();
    setTimeout(function () {
      if (S.toast && Date.now() - S.toast.at >= 2800) { S.toast = null; render(); }
    }, 3000);
  }
  function audit(actEn, actTh) {
    S.db.audit.unshift({ at: vnow(), who: 'admin@lockly.demo', act: { en: actEn, th: actTh }, id: 'AUD-' + (4413 + S.db.audit.length) });
  }

  window.LocklyCore = {
    $: $, $$: $$, esc: esc, L: L,
    vnow: vnow, fmtDate: fmtDate, fmtDay: fmtDay, fmtTime: fmtTime, fmtDateTime: fmtDateTime,
    fmtMoney: fmtMoney, fmtKg: fmtKg, fmtDur: fmtDur, fmtCountdown: fmtCountdown,
    seededRand: seededRand, series: series,
    CFG: CFG, cfg: cfg, feeFor: feeFor, hoursBetween: hoursBetween, feeForTx: function (t) {
      var end = t.billingEnd || vnow();
      return feeFor(t.weight, hoursBetween(t.depositedAt, end));
    },
    ITEMS: ITEMS, itemName: itemName, itemPair: itemPair,
    seedDB: seedDB, SERIES: SERIES, DAY: DAY, H: H,
    getState: function () { return S; }, loadState: loadState, resetAll: resetAll, render: render,
    setRender: setRender, go: go, toast: toast, audit: audit, persist: persist,
    reloadFromStorage: reloadFromStorage,
    applyScenarioFlags: applyScenarioFlags,
    activeTx: activeTx, ownerStorage: ownerStorage, completedTx: completedTx,
    payState: payState, effectivePay: effectivePay, locker01: locker01, sensors: sensors,
    servicesHealth: servicesHealth
  };
})();
