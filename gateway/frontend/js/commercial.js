/* Lockly Screen 40 — Commercial Mode / Digital Signage
   Additive kiosk presentation layer: 7 cinematic scenes, ~35 s seamless loop.
   Decorative only — never touches hardware, transactions, tokens or payments. */
(function () {
  'use strict';
  var C = window.LocklyCore, G = window.LocklyG;
  var esc = C.esc, L = C.L, I = G.I;
  var S, screens = window.LocklyScreens = window.LocklyScreens || {};
  var acts = window.LocklyActs = window.LocklyActs || {};
  function g() { S = C.getState(); return S; }

  /* ---------------- centralized prototype configuration ---------------- */
  var CONFIG = {
    enabled: true,
    screenId: 40,
    durationMs: 35000,
    sceneCount: 7,
    sceneMs: 5000,
    loop: true,
    presenceDistanceCm: 100,     /* proposed prototype default */
    presenceDebounceMs: 150,
    absenceGraceMs: 10000,
    exitTransitionMs: 150,
    tapToStart: true,
    audio: false,
    reducedMotion: true,
    alternateLanguages: true   /* each loop flips TH ↔ EN, first run Thai */
  };

  /* ---------------- advertising copy (EN / TH) ---------------- */
  var COPY = {
    1: { en: ['More freedom. Less to carry.', 'Smart storage, made simple.'],
         th: ['อิสระมากขึ้น พกพาน้อยลง', 'ที่เก็บของอัจฉริยะ ใช้ง่ายแค่สัมผัส'] },
    2: { en: ['Drop it off.', 'A simpler way to store your belongings.'],
         th: ['ฝากสิ่งของได้ง่าย ๆ', 'วิธีเก็บของที่เรียบง่ายกว่าเดิม'] },
    3: { en: ['Smart by design.', ''],
         th: ['เทคโนโลยีที่ช่วยดูแลสิ่งของ', ''] },
    4: { en: ['Your locker. In your pocket.', ''],
         th: ['ติดตามรายการฝากผ่านมือถือ', ''] },
    5: { en: ['Share with ease.', ''],
         th: ['แบ่งปันสิทธิ์รับของได้สะดวก', ''] },
    6: { en: ['Ready when you are.', 'Retrieve with your QR and PIN.'],
         th: ['รับสิ่งของคืนด้วย QR และ PIN', ''] },
    7: { en: ['Smart storage, made simple.', ''],
         th: ['ฝากง่าย รับคืนสะดวก', ''] }
  };
  var FEAT = {
    en: ['AI visual inspection', 'Smart scale', 'IoT sensors', 'QR access'],
    th: ['ตรวจสอบภาพด้วย AI', 'ตาชั่งอัจฉริยะ', 'เซ็นเซอร์ IoT', 'การเข้าถึงด้วย QR']
  };
  function copy(n) {
    var c = COPY[n] || { en: ['', ''], th: ['', ''] };
    /* advertisement language alternates per loop — independent of the UI toggle */
    return LC.adLang === 'en' ? c.en : c.th;
  }
  function adL(en, th) { return LC.adLang === 'en' ? en : th; }
  function invite() {
    return adL('Approach or tap to get started', 'เดินเข้ามาใกล้ หรือสัมผัสหน้าจอเพื่อเริ่มต้น');
  }
  function noteText(n) {
    if (n === 3) return adL('Conceptual illustration — not live telemetry', 'ภาพประกอบเชิงแนวคิด — ไม่ใช่ข้อมูลสด');
    if (n === 6) return adL('Illustrative QR — not a working credential', 'QR ตัวอย่าง — ไม่ใช่สิทธิ์ใช้งานจริง');
    return '';
  }

  /* ---------------- commercial art (premium white/matte locker family) ---------------- */
  function lg(id, c1, c2) {
    return '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient>';
  }
  /* same geometry as the interactive action locker (front 64,50 → 234,220) */
  function commLocker(o) {
    o = o || {};
    var gid = G.nid('cl');
    var doorCls = o.animDoor ? ' class="cl-door c-door-anim"' : ' class="cl-door"';
    return '<svg class="cl-svg" viewBox="0 0 300 250" role="img" aria-hidden="true" focusable="false">' +
      '<defs>' + lg(gid, '#FFFFFF', '#E2E8F0') + '</defs>' +
      (o.rings ? '<circle cx="160" cy="132" r="116" fill="none" stroke="rgba(6,182,212,.35)" stroke-width="3"/>' +
        '<circle cx="160" cy="132" r="94" fill="none" stroke="rgba(13,148,136,.45)" stroke-width="2" stroke-dasharray="6 10"/>' : '') +
      '<ellipse cx="160" cy="230" rx="96" ry="12" fill="rgba(15,23,42,.16)"/>' +
      /* matte enclosure: top + side + front */
      '<path d="M64 50 L130 24 L244 24 L234 50 Z" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M234 50 L244 24 L244 196 L234 220 Z" fill="#CBD5E1" stroke="#94A3B8" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="64" y="50" width="170" height="170" rx="14" fill="url(#' + gid + ')" stroke="#CBD5E1" stroke-width="2"/>' +
      /* interior compartment */
      '<rect x="74" y="62" width="96" height="146" rx="9" fill="#0B3A36"/>' +
      '<rect x="82" y="72" width="80" height="8" rx="4" fill="#0D9488" opacity=".55"/>' +
      '<path d="M84 148h76" stroke="#134E4A" stroke-width="4" stroke-linecap="round"/>' +
      '<circle class="cl-led" cx="156" cy="196" r="4" fill="#22D3EE"/>' +
      /* electronics + label plate */
      '<rect x="186" y="78" width="38" height="58" rx="8" fill="#0F172A"/>' +
      '<circle class="cl-led" cx="205" cy="94" r="5" fill="#06B6D4"/>' +
      '<circle cx="205" cy="112" r="5" fill="#0D9488"/>' +
      '<rect x="196" y="124" width="18" height="5" rx="2.5" fill="#334155"/>' +
      '<rect x="186" y="152" width="38" height="40" rx="8" fill="#F1F5F9" stroke="#CBD5E1"/>' +
      '<rect x="192" y="160" width="26" height="6" rx="3" fill="#0D9488"/>' +
      '<rect x="192" y="172" width="18" height="5" rx="2.5" fill="#94A3B8"/>' +
      /* hinged door (overlap at x=70 keeps it attached) */
      '<g' + doorCls + '>' +
      '<path d="M70 54 L16 80 L16 208 L70 216 Z" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M70 58 L24 82 L24 202 L70 212 Z" fill="#F8FAFC"/>' +
      '<rect x="30" y="134" width="12" height="34" rx="6" fill="#0F172A" opacity=".9"/>' +
      '<circle cx="36" cy="142" r="3" fill="#06B6D4"/>' +
      '</g></svg>';
  }
  function commParcel() {
    return '<svg class="cl-parcel" viewBox="0 0 96 60" role="img" aria-hidden="true" focusable="false">' +
      '<path d="M14 22 L48 6 L84 22 L48 38 Z" fill="#FCD34D"/>' +
      '<path d="M14 22 L48 38 L48 56 L14 40 Z" fill="#F59E0B"/>' +
      '<path d="M84 22 L48 38 L48 56 L84 40 Z" fill="#D97706"/>' +
      '<path d="M31 14 L65 30" stroke="#0F766E" stroke-width="4" stroke-linecap="round"/></svg>';
  }
  function commPhone(o) {
    o = o || {};
    var ui = '';
    if (o.ui === 'pass') {
      ui = '<rect x="10" y="26" width="44" height="10" rx="5" fill="#0D9488"/>' +
        '<rect x="10" y="42" width="34" height="6" rx="3" fill="#94A3B8"/>' +
        '<rect x="10" y="54" width="44" height="26" rx="6" fill="#CCFBF1"/>' +
        '<rect x="16" y="60" width="20" height="6" rx="3" fill="#0F766E"/>' +
        '<rect x="16" y="70" width="32" height="4" rx="2" fill="#0D9488" opacity=".6"/>';
    } else if (o.ui === 'qr') {
      ui = '<rect x="10" y="26" width="44" height="8" rx="4" fill="#06B6D4"/>' + decoRects(14, 42, 36, 36, 6);
    } else if (o.ui === 'share') {
      ui = '<rect x="8" y="30" width="22" height="34" rx="5" fill="#CCFBF1" stroke="#0D9488"/>' +
        '<rect x="36" y="38" width="22" height="34" rx="5" fill="#E0F2FE" stroke="#06B6D4"/>' +
        '<path d="M30 46h6M36 46l-3-3M36 46l-3 3" stroke="#0D9488" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
        '<rect x="12" y="36" width="14" height="5" rx="2.5" fill="#0D9488"/>' +
        '<rect x="40" y="44" width="14" height="5" rx="2.5" fill="#06B6D4"/>';
    }
    return '<svg class="cl-phone" viewBox="0 0 64 130" role="img" aria-hidden="true" focusable="false">' +
      '<rect x="2" y="2" width="60" height="126" rx="12" fill="#0F172A"/>' +
      '<rect x="6" y="8" width="52" height="114" rx="9" fill="#FFFFFF"/>' +
      '<rect x="24" y="12" width="16" height="4" rx="2" fill="#334155"/>' + ui + '</svg>';
  }
  /* deliberately coarse, deterministic, non-operational pattern */
  function decoRects(x0, y0, w, h, cells) {
    var r = C.seededRand(404);
    var s = w / cells, out = '';
    for (var y = 0; y < cells; y++) for (var x = 0; x < cells; x++) {
      if (r() > 0.5) out += '<rect x="' + (x0 + x * s) + '" y="' + (y0 + y * s) + '" width="' + (s - 1) + '" height="' + (s - 1) + '" fill="#0F172A"/>';
    }
    /* finder-style corners make it read as a QR without encoding anything */
    out += '<rect x="' + x0 + '" y="' + y0 + '" width="' + (s * 2) + '" height="' + (s * 2) + '" fill="none" stroke="#0F172A" stroke-width="3"/>';
    return '<g>' + out + '</g>';
  }
  function decoQR() {
    return '<svg viewBox="0 0 100 100" class="cl-decoqr" role="img" aria-hidden="true" focusable="false">' +
      '<rect width="100" height="100" fill="#FFFFFF"/>' + decoRects(8, 8, 84, 84, 7) + '</svg>';
  }

  /* ---------------- scenes ---------------- */
  function brandHero(cls) {
    return '<div class="c-logo-hero ' + (cls || '') + '"><span class="brand-mark">' + I('lock') +
      '<span class="brand-word">Lockly</span></span></div>';
  }
  function featChips() {
    var labels = LC.adLang === 'en' ? FEAT.en : FEAT.th;
    var icons = ['bot', 'weight', 'activity', 'qrcode'];
    return '<div class="c-feats">' + labels.map(function (t, i) {
      return '<span class="c-feat c-anim">' + I(icons[i]) + '<span class="c-feat-t">' + esc(t) + '</span></span>';
    }).join('') + '</div>';
  }
  function techOverlay() {
    return '<svg class="c-tech" viewBox="0 0 300 250" aria-hidden="true" focusable="false">' +
      '<path class="c-wire" d="M120 90 L40 40 M180 100 L262 56 M130 170 L48 214 M190 160 L258 200" ' +
      'stroke="#22D3EE" stroke-width="2" fill="none" stroke-dasharray="120" stroke-dashoffset="120"/>' +
      '<circle class="c-hot" cx="120" cy="90" r="7" fill="none" stroke="#22D3EE" stroke-width="3"/>' +
      '<circle class="c-hot" cx="180" cy="100" r="7" fill="none" stroke="#0D9488" stroke-width="3"/>' +
      '<circle class="c-hot" cx="130" cy="170" r="7" fill="none" stroke="#22D3EE" stroke-width="3"/>' +
      '<circle class="c-hot" cx="190" cy="160" r="7" fill="none" stroke="#0D9488" stroke-width="3"/>' +
      '</svg>';
  }
  function sceneArt(n) {
    if (n === 1) {
      return '<div class="c-art c-art-split">' + brandHero('c-anim') +
        '<div class="c-locker-wrap c-anim">' + commLocker({ rings: true }) + '</div></div>';
    }
    if (n === 2) {
      return '<div class="c-art c-art-center">' +
        '<div class="c-locker-wrap c-anim">' + commLocker({ animDoor: true }) + '</div>' +
        '<div class="c-parcel-fly c-parcel-in">' + commParcel() + '</div>' +
        '<div class="c-place-ring"></div></div>';
    }
    if (n === 3) {
      return '<div class="c-art c-art-center c-art-dim">' +
        '<div class="c-locker-wrap c-anim">' + commLocker({}) + '</div>' +
        techOverlay() + '<div class="scanline"></div>' + featChips() + '</div>';
    }
    if (n === 4) {
      return '<div class="c-art c-art-pair">' +
        '<div class="c-locker-wrap c-anim sm">' + commLocker({}) + '</div>' +
        '<div class="c-pass c-anim-pass">' + '<div class="c-pass-card"><span class="strong">' +
        esc(L('Storage pass', 'บัตรการฝาก')) + '</span><span class="caption">LK · PIN · QR</span></div></div>' +
        '<div class="c-phone-wrap c-anim sm">' + commPhone({ ui: 'pass' }) + '</div></div>';
    }
    if (n === 5) {
      return '<div class="c-art c-art-pair">' +
        '<div class="c-phone-wrap c-anim sm">' + commPhone({ ui: 'share' }) + '</div>' +
        '<svg class="c-link" viewBox="0 0 120 40" aria-hidden="true"><path d="M6 20h108" stroke="#0D9488" stroke-width="3" ' +
        'stroke-dasharray="8 8" fill="none" class="c-link-draw"/></svg>' +
        '<div class="c-pass c-anim-pass c-pass-share"><div class="c-pass-card cyan">' +
        '<span class="strong">' + esc(L('Access pass', 'บัตรสิทธิ์')) + '</span><span class="caption">' +
        esc(L('shared access', 'การเข้าถึงแบบแชร์')) + '</span></div></div>' +
        '<div class="c-phone-wrap c-anim sm second">' + commPhone({ ui: 'pass' }) + '</div></div>';
    }
    if (n === 6) {
      return '<div class="c-art c-art-pair">' +
        '<div class="c-phone-wrap c-anim sm">' + commPhone({ ui: 'qr' }) +
        '<div class="c-scanbeam"></div>' +
        '<div class="c-pindots"><i></i><i></i><i></i><i></i></div></div>' +
        '<div class="c-locker-wrap c-anim">' + commLocker({ animDoor: true }) + '</div>' +
        '<div class="c-parcel-fly c-parcel-out">' + commParcel() + '</div>' +
        '<div class="c-done c-anim">' + I('check') + '</div></div>';
    }
    /* scene 7 */
    return '<div class="c-art c-art-center">' + brandHero('c-anim c-anim-late') +
      '<div class="c-locker-wrap c-anim">' + commLocker({ rings: true }) + '</div></div>';
  }
  function sceneHTML(n) {
    var cp = copy(n);
    var pos = n === 1 ? 'c-copy-left' : n === 3 ? 'c-copy-top' : n === 7 ? 'c-copy-center' : 'c-copy-bottom';
    var env = (n === 1 || n === 7) ? 'deep' : n === 3 ? 'digital' : 'studio';
    var note = noteText(n);
    return '<section class="csc env-' + env + '" data-scene="' + n + '" aria-hidden="true">' +
      '<div class="c-copy ' + pos + '">' +
      '<h2 class="c-h c-anim">' + esc(cp[0]) + '</h2>' +
      (cp[1] ? '<p class="c-sub c-anim">' + esc(cp[1]) + '</p>' : '') +
      (note ? '<p class="c-note c-anim">' + esc(note) + '</p>' : '') +
      '</div>' +
      '<div class="c-scene-art">' + sceneArt(n) + '</div>' +
      '</section>';
  }

  /* ---------------- orchestrator ---------------- */
  var LC = {
    scene: 0, playing: false, userPaused: false, wasActive: false, exiting: false,
    timer: null, lastAnimated: -1,
    tapHandler: null, keyHandler: null, visHandler: null,
    ignoreUntil: 0,
    adLang: 'th', cycles: 0,   /* advertisement language: Thai first, flips each loop */
    presence: 'unknown', absenceAt: 0, graceArmed: false, lastPresenceAt: 0, debTimer: null,
    lastActivityAt: 0
  };

  /* A tap or key press is a sign of life too: it holds the ads back. */
  function markActivity() { LC.lastActivityAt = Date.now(); }
  document.addEventListener('pointerdown', markActivity, true);
  document.addEventListener('keydown', markActivity, true);

  function shellEl() { return document.querySelector('[data-commercial]'); }
  /* rewrite a scene's copy for the current advertisement language */
  function applySceneCopy(sec, n) {
    var cp = copy(n);
    var h = sec.querySelector('.c-h');
    if (h) h.textContent = cp[0];
    var sub = sec.querySelector('.c-sub');
    if (sub && cp[1]) sub.textContent = cp[1];
    var note = sec.querySelector('.c-note');
    if (note) {
      var nt = noteText(n);
      if (nt) { note.textContent = nt; note.hidden = false; }
    }
    if (n === 3) {
      var labels = LC.adLang === 'en' ? FEAT.en : FEAT.th;
      var feats = sec.querySelectorAll('.c-feat');
      for (var i = 0; i < feats.length && i < labels.length; i++) {
        var t = feats[i].querySelector('.c-feat-t');
        if (t) t.textContent = labels[i];
      }
    }
  }
  function applyInvite() {
    var st = shellEl();
    if (!st) return;
    var el = st.querySelector('.c-invite-text');
    if (el) el.textContent = invite();
  }
  function bind() {
    if (LC.tapHandler) return;
    LC.tapHandler = function (e) {
      if (!CONFIG.tapToStart) return;
      if (C.getState().screen !== '40') return;
      if (Date.now() < LC.ignoreUntil) return;
      if (e.target.closest && e.target.closest('.demo-panel, .nav-panel, #nav-fab, #demo-fab')) return;
      if (e.target.closest && e.target.closest('[data-commercial]')) exitToIdle();
    };
    LC.keyHandler = function (e) {
      if (C.getState().screen !== '40') return;
      if (e.target.closest && e.target.closest('.demo-panel, .nav-panel, #nav-fab, #demo-fab, button, a, input, select, textarea')) return;
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        if (Date.now() < LC.ignoreUntil) return;
        e.preventDefault();
        exitToIdle();
      }
    };
    LC.visHandler = function () {
      if (document.hidden) { if (LC.timer) { clearTimeout(LC.timer); LC.timer = null; } }
      else if (LC.playing && !LC.userPaused) schedule();
    };
    document.addEventListener('click', LC.tapHandler);
    document.addEventListener('keydown', LC.keyHandler);
    document.addEventListener('visibilitychange', LC.visHandler);
  }
  function unbind() {
    if (LC.tapHandler) document.removeEventListener('click', LC.tapHandler);
    if (LC.keyHandler) document.removeEventListener('keydown', LC.keyHandler);
    if (LC.visHandler) document.removeEventListener('visibilitychange', LC.visHandler);
    LC.tapHandler = LC.keyHandler = LC.visHandler = null;
  }
  function restartAnims(sec) {
    var els = sec.querySelectorAll('.c-anim, .c-anim-pass, .c-parcel-fly, .c-place-ring, .c-wire, .c-hot, .c-link-draw, .c-scanbeam, .c-pindots i, .c-done, .c-door-anim, .cl-led');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      el.style.animation = 'none';
      /* force reflow so the animation restarts from zero */
      void el.getBoundingClientRect().width;
      el.style.animation = '';
    }
  }
  function showScene(i) {
    var n = ((i % CONFIG.sceneCount) + CONFIG.sceneCount) % CONFIG.sceneCount;
    var changed = n !== LC.scene;
    LC.scene = n;
    var st = shellEl();
    if (!st) return;
    var secs = st.querySelectorAll('.csc');
    for (var k = 0; k < secs.length; k++) {
      var sec = secs[k];
      var active = Number(sec.getAttribute('data-scene')) === n + 1;
      sec.classList.toggle('is-active', active);
      sec.setAttribute('aria-hidden', active ? 'false' : 'true');
      if (active) {
        applySceneCopy(sec, n + 1); /* copy follows the alternating ad language */
        if (changed) restartAnims(sec);
      }
    }
    st.classList.toggle('c-hot-invite', n === CONFIG.sceneCount - 1);
    LC.lastAnimated = n;
  }
  function schedule() {
    if (LC.timer) clearTimeout(LC.timer);
    if (!LC.playing || LC.userPaused) return;
    LC.timer = setTimeout(function () {
      LC.timer = null;
      if (!LC.playing || LC.userPaused) return;
      if (CONFIG.alternateLanguages && LC.scene >= CONFIG.sceneCount - 1) {
        /* completed a full cycle: flip TH ↔ EN for the next loop */
        LC.adLang = LC.adLang === 'th' ? 'en' : 'th';
        LC.cycles += 1;
        applyInvite();
      }
      showScene(LC.scene + 1);
      schedule();
    }, CONFIG.sceneMs);
  }
  function sync() {
    var st = shellEl();
    if (!st) return;
    showScene(LC.scene); /* same index after re-render: fresh DOM animates naturally */
    st.classList.toggle('c-paused', !LC.playing || LC.userPaused);
    st.classList.toggle('c-force-reduced', !!(S && S.demo && S.demo.cReduced));
  }
  function start() {
    if (LC.playing || LC.userPaused || LC.exiting || !CONFIG.enabled) return;
    LC.playing = true;
    bind();
    showScene(LC.scene);
    schedule();
    sync(); /* clears the paused class applied before playback began */
    var st = shellEl();
    if (st) { try { st.focus({ preventScroll: true }); } catch (e) { /* focus is best-effort */ } }
  }
  function stop() {
    LC.playing = false;
    LC.userPaused = false;
    if (LC.timer) { clearTimeout(LC.timer); LC.timer = null; }
    unbind();
    LC.adLang = 'th';   /* every commercial session starts in Thai */
    LC.cycles = 0;
  }
  function exitToIdle() {
    if (C.getState().screen !== '40' || LC.exiting) return;
    LC.exiting = true;
    LC.ignoreUntil = Date.now() + CONFIG.exitTransitionMs + 200;
    stop();
    var st = shellEl();
    if (st) st.classList.add('c-exiting');
    window.setTimeout(function () {
      LC.exiting = false;
      if (C.getState().screen === '40') C.go('01');   /* a person is here: welcome page (tap to start) */
      /* Leaving by tap with nobody in front: start the countdown again. */
      if (LC.presence === 'absent') { LC.absenceAt = Date.now(); LC.graceArmed = true; }
    }, CONFIG.exitTransitionMs);
  }
  /* Nobody in front and nobody touching -> Commercial page, from any screen
     except where leaving would strand something physical:
       HOLD   the locker is open or the item is inside (unlock, weigh, review,
              PIN, secure; collect and return) -> never left automatically.
       PHONE  the person is busy on their phone (claim QR, pickup-QR scan,
              payment QR) and not touching the kiosk -> a longer grace.
     An in-progress deposit that never opened the locker is cancelled first. */
  var HOLD_SCREENS = { '07': 1, '08': 1, '09': 1, '10': 1, '11': 1, '17': 1, '18': 1, '19': 1 };
  var PHONE_SCREENS = { '12': 1, '13': 1, '16': 1 };
  /* Inside a deposit/retrieval people read, frame the photo or think of a PIN
     without touching the screen, and the ultrasonic can miss them; only a long
     stretch with no touch at all counts as an abandoned transaction. */
  var FLOW_GRACE_MS = 120000;    /* 2 min without a touch mid-transaction */
  var PHONE_GRACE_MS = 180000;   /* 3 min while they use their phone */
  function graceFor(s) {
    if (s.screen === '01' || s.screen === '02') return CONFIG.absenceGraceMs;  /* 10 s on the welcome screens */
    return PHONE_SCREENS[s.screen] ? PHONE_GRACE_MS : FLOW_GRACE_MS;
  }
  function safeToEnter() {
    var s = C.getState();
    if (s.screen === String(CONFIG.screenId) || HOLD_SCREENS[s.screen]) return false;
    if (s.screen === '06' && s.dep && s.dep.ai === 'pending') return false;  /* AI still inspecting */
    return true;
  }
  function enterCommercial() {
    var s = C.getState();
    if (s.screen !== '01' && s.screen !== '02') {
      if (window.LocklyLive && typeof window.LocklyLive.abandonForCommercial === 'function') {
        window.LocklyLive.abandonForCommercial(s.screen);
      }
      s.modal = null;
    }
    C.go(String(CONFIG.screenId));
  }
  function setPresence(state) {
    var now = Date.now();
    if (state !== 'present' && state !== LC.presence && now - LC.lastPresenceAt < CONFIG.presenceDebounceMs) {
      if (LC.debTimer) clearTimeout(LC.debTimer);
      LC.debTimer = window.setTimeout(function () { LC.debTimer = null; setPresence(state); }, CONFIG.presenceDebounceMs);
      return;
    }
    if (LC.debTimer) { clearTimeout(LC.debTimer); LC.debTimer = null; }
    LC.lastPresenceAt = now;
    if (state === LC.presence) return;
    LC.presence = state;
    if (state === 'present') {
      LC.graceArmed = false;
      if (C.getState().screen === '40') exitToIdle();
    } else if (state === 'absent') {
      LC.absenceAt = now;
      LC.graceArmed = true;
    } else {
      LC.graceArmed = false; /* unknown is never treated as absence */
    }
  }
  function forceGrace() {
    if (LC.presence !== 'absent') setPresence('absent');
    LC.graceArmed = true;
    LC.absenceAt = Date.now() - CONFIG.absenceGraceMs;
    onTick();
  }
  function onTick() {
    if (!CONFIG.enabled || !LC.graceArmed || LC.presence !== 'absent') return;
    if (C.getState().screen === '40') return;
    if (!safeToEnter()) return; /* active interaction holds the grace; re-checked each tick */
    if (Date.now() - Math.max(LC.absenceAt, LC.lastActivityAt) >= graceFor(C.getState())) {
      LC.graceArmed = false;
      enterCommercial();   /* nobody in front of the kiosk: Commercial page */
    }
  }
  function onRender(id) {
    if (id === '40') {
      LC.wasActive = true;
      sync();
      if (CONFIG.enabled && !LC.playing && !LC.userPaused && !LC.exiting) start();
    } else if (LC.wasActive) {
      LC.wasActive = false;
      stop(); /* clears timers and unbinds listeners */
    }
  }
  function pause() { if (!LC.playing) return; LC.userPaused = true; if (LC.timer) { clearTimeout(LC.timer); LC.timer = null; } sync(); }
  function resume() { if (!LC.userPaused) return; LC.userPaused = false; if (C.getState().screen === '40') { LC.playing = true; bind(); schedule(); } sync(); }
  function gotoScene(n1based) {
    var n = Math.max(1, Math.min(CONFIG.sceneCount, n1based)) - 1;
    if (C.getState().screen !== '40') C.go('40');
    showScene(n);
    if (LC.playing && !LC.userPaused) schedule(); else sync();
  }
  function replay() {
    if (C.getState().screen !== '40') C.go('40');
    LC.userPaused = false;
    LC.playing = true;
    LC.adLang = 'th';   /* replay restarts the bilingual cycle in Thai */
    LC.cycles = 0;
    bind();
    showScene(0);
    schedule();
    sync();
  }

  /* ---------------- screen 40 registration ---------------- */
  screens['40'] = {
    chrome: 'commercial',
    title: ['Commercial Mode', 'โหมดโฆษณา'],
    main: function () {
      g();
      var scenes = '';
      for (var n = 1; n <= CONFIG.sceneCount; n++) scenes += sceneHTML(n);
      return '<div class="c-top"><span class="c-pill"><span class="brand-mark">' + I('lock') +
        '<span class="brand-word">Lockly</span></span></span></div>' +
        '<div class="c-stage">' + scenes + '</div>' +
        '<div class="c-invite" aria-live="off"><span class="c-invite-cue" aria-hidden="true"></span>' +
        '<span class="c-invite-text">' + esc(invite()) + '</span></div>';
    }
  };

  /* ---------------- development controls ---------------- */
  acts['c-open'] = function () { LC.graceArmed = false; C.go('40'); };
  acts['c-scene'] = function (v) { gotoScene(parseInt(v, 10) || 1); };
  acts['c-replay'] = function () { replay(); };
  acts['c-pause'] = function () { pause(); C.render(); };
  acts['c-resume'] = function () { resume(); C.render(); };
  acts['c-present'] = function () {
    setPresence('present');
    C.toast(L('Presence simulated: user present', 'จำลอง presence: มีผู้ใช้'));
  };
  acts['c-absent'] = function () {
    setPresence('absent');
    C.toast(L('Presence simulated: absent — grace period started', 'จำลอง absence — เริ่มช่วงผ่อนผัน'));
  };
  acts['c-grace'] = function () { forceGrace(); };
  acts['c-reduced'] = function () {
    g();
    S.demo.cReduced = !S.demo.cReduced;
    C.render();
  };

  window.LocklyCommercial = {
    CONFIG: CONFIG,
    state: LC,
    onRender: onRender,
    onTick: onTick,
    setPresence: setPresence,
    forceGrace: forceGrace,
    exitToIdle: exitToIdle,
    pause: pause,
    resume: resume,
    gotoScene: gotoScene,
    replay: replay,
    sync: sync
  };
})();
