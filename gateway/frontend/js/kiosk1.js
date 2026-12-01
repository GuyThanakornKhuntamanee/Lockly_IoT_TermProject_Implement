/* Lockly kiosk — entry (01–02) and deposit journey (03–12). */
(function () {
  'use strict';
  var C = window.LocklyCore, U = window.LocklyUI, G = window.LocklyG;
  var esc = C.esc, L = C.L, I = G.I, illo = G.illo;
  var S, screens = window.LocklyScreens = window.LocklyScreens || {};
  var modals = window.LocklyModals = window.LocklyModals || {};
  var acts = window.LocklyActs = window.LocklyActs || {};
  function g() { S = C.getState(); return S; }
  var DEP_STEPS = ['03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
  function depIdx(id) { return DEP_STEPS.indexOf(id); }
  function depStepper(id) {
    return U.stepper([L('Locker', 'ตู้'), L('Guidelines', 'ข้อกำหนด'), L('Photo', 'รูปภาพ'),
      L('Inspection', 'ตรวจสอบ'), L('Deposit', 'ฝากของ'), L('Weight', 'น้ำหนัก'),
      L('Review', 'ทวนรายการ'), L('PIN', 'รหัส PIN'), L('Secure', 'ปิดล็อก'), L('Claim', 'รับสิทธิ์')],
      depIdx(id));
  }
  function footer(back, backAct, next, nextAct, extra) {
    return '<div class="action-bar">' +
      (back ? U.btn({ label: back, act: backAct, variant: 'ghost', icon: 'chevL' }) : '<span class="grow"></span>') +
      (extra || '') +
      (next ? U.btn({ label: next.label, act: nextAct, variant: 'primary', icon: next.icon || 'arrowR', disabled: next.disabled, reason: next.reason, loading: next.loading }) : '') +
      '</div>';
  }
  function cancelBtn(disabled, reason) {
    return U.btn({ label: L('Cancel deposit', 'ยกเลิกการฝาก'), act: 'dep-cancel', variant: 'ghost', disabled: disabled, reason: reason });
  }
  function availInfo() {
    var lk = C.locker01();
    var count = lk.status === 'available' ? 1 : 0;
    return { count: count, lk: lk };
  }

  /* ============ 01 Idle / Attract ============ */
  screens['01'] = {
    chrome: 'kiosk', title: ['Idle / Attract', 'หน้าแรก / ดึงดูด'],
    main: function () {
      g();
      var a = availInfo();
      var occupied = a.lk.status === 'occupied';
      var available = a.lk.status === 'available';
      var lockerMessage = occupied
        ? L('Locker 01 occupied — retrieval open', 'ตู้ 01 มีสิ่งของ — เปิดรับคืน')
        : available
          ? L('1 locker available', 'ว่าง 1 ตู้')
          : L('Locker transaction in progress', 'ตู้กำลังทำรายการ');
      return '<div class="split split-a reveal">' +
        '<div class="k-hero">' +
        '<div class="caps" style="color:var(--brand-ink)">' + esc(L('Smart storage station', 'สถานีจัดเก็บอัจฉริยะ')) + '</div>' +
        '<h1 class="h-display">' + esc(L('Smart storage, made simple.', 'ที่เก็บของอัจฉริยะ ใช้ง่ายแค่สัมผัส')) + '</h1>' +
        '<p class="lead">' + esc(L('Deposit in a minute. Retrieve with a QR and your PIN.', 'ฝากของได้ในหนึ่งนาที รับคืนด้วย QR และ PIN ของคุณ')) + '</p>' +
        '<div class="pill-row">' +
        '<span class="chip chip-lg ' + (occupied ? 'chip-brand' : available ? 'chip-ok' : 'chip-warn') + '"><span class="dot"></span>' +
        esc(lockerMessage) + '</span>' +
        '<span class="chip chip-lg">' + esc(L('Station 01', 'สถานี 01')) + '</span></div>' +
        U.btn({ label: L('Tap to start', 'แตะเพื่อเริ่ม'), act: 'k-welcome', variant: 'primary', size: 'lg', icon: 'arrowR', cls: 'k-tap-cta' }) +
        '<p class="caption">' + esc(L('or step closer — presence is detected automatically (illustrative)', 'หรือเข้าใกล้ขึ้น — ระบบจะตรวจจับการเข้าใกล้ (เพื่อการสาธิต)')) + '</p>' +
        '</div>' +
        '<div class="k-stage"><div class="illo" style="--od-gap:16px">' + illo.attract() + '</div></div>' +
        '</div>';
    },
    footer: function () {
      g();
      return '<div class="action-bar"><span class="grow"></span>' +
        U.btn({ label: L('Retrieve item', 'รับสิ่งของคืน'), act: 'k-retrieve', variant: 'outline', icon: 'scan' }) +
        U.btn({ label: L('Help', 'ช่วยเหลือ'), act: 'k-help', variant: 'ghost', icon: 'help' }) +
        U.btn({ label: L('Pricing', 'ค่าบริการ'), act: 'k-price', variant: 'ghost', icon: 'card' }) + '</div>';
    }
  };

  /* ============ 02 Welcome / Main menu ============ */
  screens['02'] = {
    chrome: 'kiosk', title: ['Welcome / Main menu', 'ยินดีต้อนรับ / เมนูหลัก'],
    main: function () {
      g();
      var a = availInfo();
      var canDep = a.lk.status === 'available';
      var busy = S.dep.step !== '03' || S.ret.step !== '13';
      return '<div class="reveal od-stack" style="--od-gap:24px">' +
        '<div class="od-row" style="justify-content:space-between">' +
        '<div><h1 class="h1">' + esc(L('What would you like to do?', 'คุณต้องการทำอะไร')) + '</h1>' +
        '<p class="lead">' + esc(L('Station 01 · Locker 01', 'สถานี 01 · ตู้ 01')) + '</p></div>' +
        '<span class="chip chip-lg ' + (canDep ? 'chip-ok' : 'chip-warn') + '"><span class="dot"></span>' +
        esc(canDep ? L('1 locker available', 'ว่าง 1 ตู้') : L('No locker available', 'ไม่มีตู้ว่าง')) + '</span></div>' +
        '<div class="action-cards">' +
        '<button type="button" class="action-card is-deposit" data-act="k-deposit" data-fk="ac-dep"' +
        (canDep ? '' : ' disabled aria-disabled="true" title="' + esc(L('No safe available locker', 'ไม่มีตู้ว่างที่ปลอดภัย')) + '"') + '>' +
        '<div class="ac-illo">' + illo.action({ mode: 'deposit' }) + '</div>' +
        '<div class="ac-title">' + esc(L('Deposit item', 'ฝากสิ่งของ')) + '</div>' +
        '<div class="ac-sub">' + esc(L('Store an item safely in a minute', 'เก็บของอย่างปลอดภัยในหนึ่งนาที')) + '</div>' +
        (canDep ? '' : '<span class="chip chip-warn"><span class="dot"></span>' + esc(L('Unavailable now', 'ยังไม่พร้อม')) + '</span>') +
        '</button>' +
        '<button type="button" class="action-card is-retrieve" data-act="k-retrieve" data-fk="ac-ret">' +
        '<div class="ac-illo">' + illo.action({ mode: 'retrieve' }) + '</div>' +
        '<div class="ac-title">' + esc(L('Retrieve item', 'รับสิ่งของคืน')) + '</div>' +
        '<div class="ac-sub">' + esc(L('Show your pickup QR and PIN', 'แสดง QR รับของและ PIN ของคุณ')) + '</div>' +
        '</button></div>' +
        '<div class="btn-row" style="justify-content:center">' +
        U.btn({ label: L('Pricing information', 'ข้อมูลค่าบริการ'), act: 'k-price', variant: 'ghost', icon: 'card' }) +
        U.btn({ label: L('Help', 'ช่วยเหลือ'), act: 'k-help', variant: 'ghost', icon: 'help' }) +
        '</div></div>';
    },
    footer: function () {
      g();
      var busy = S.dep.step !== '03' || S.ret.step !== '13';
      return '<div class="action-bar">' +
        (busy ? U.btn({ label: L('Back to start', 'กลับหน้าแรก'), act: 'k-reset-flows', variant: 'ghost', icon: 'chevL' })
          : U.btn({ label: L('Back to start', 'กลับหน้าแรก'), act: 'k-idle', variant: 'ghost', icon: 'chevL' })) +
        '<span class="grow"></span></div>';
    }
  };

  /* ============ 03 Select locker ============ */
  screens['03'] = {
    chrome: 'kiosk', title: ['Select locker', 'เลือกตู้'],
    main: function () {
      g();
      var lk = C.locker01();
      var race = S.dep.race;
      function slot(id, state) {
        var disabled = state !== 'available';
        var label = state === 'available' ? L('Available', 'พร้อมใช้งาน')
          : state === 'occupied' ? L('Occupied', 'มีสิ่งของ')
          : state === 'maintenance' ? L('Maintenance', 'ปิดปรับปรุง')
          : state === 'unavailable' ? L('Unavailable', 'ใช้งานไม่ได้')
          : state === 'reserved' ? L('In use — deposit in progress', 'มีผู้กำลังฝากของ') : L('Coming soon', 'เร็ว ๆ นี้');
        var chipCls = state === 'available' ? 'chip-ok' : state === 'occupied' ? 'chip-brand' : 'chip-warn';
        var sel = S.dep.sel === id;
        return '<button type="button" class="action-card" data-act="dep-sel" data-val="' + id + '" data-fk="slot' + id + '"' +
          (disabled ? ' disabled aria-disabled="true"' : '') +
          ' style="text-align:center;' + (sel ? 'border-color:var(--brand-ink);box-shadow:0 0 0 3px var(--soft-2)' : '') + '">' +
          '<div class="ac-illo" style="height:110px">' + illo.locker({ door: state === 'available' ? 'closed' : 'closed' }) + '</div>' +
          '<div class="strong" style="font-size:24px">' + esc(L('Locker', 'ตู้') + ' ' + id) + '</div>' +
          '<span class="chip ' + chipCls + '" style="justify-self:center"><span class="dot"></span>' + esc(label) + '</span>' +
          '</button>';
      }
      var placeholder = function (id) {
        return '<div class="action-card" style="opacity:.55;pointer-events:none;text-align:center">' +
          '<div class="ac-illo" style="height:110px">' + illo.locker({ door: 'closed' }) + '</div>' +
          '<div class="strong" style="font-size:24px">' + esc(L('Locker', 'ตู้') + ' ' + id) + '</div>' +
          '<span class="chip"><span class="dot"></span>' + esc(L('Not installed · coming soon', 'ยังไม่ติดตั้ง · เร็ว ๆ นี้')) + '</span></div>';
      };
      return '<div class="reveal od-stack" style="--od-gap:24px">' +
        depStepper('03') +
        '<div><h1 class="h1">' + esc(L('Choose your locker', 'เลือกตู้ของคุณ')) + '</h1>' +
        '<p class="lead">' + esc(L('Only installed lockers can be selected.', 'เลือกได้เฉพาะตู้ที่ติดตั้งแล้วเท่านั้น')) + '</p></div>' +
        (race ? U.banner({ kind: 'danger', title: L('Locker just became unavailable', 'ตู้เพิ่งถูกใช้งานไป'), text: esc(L('Your selection was not reserved. Choose again or retrieve instead.', 'การเลือกของคุณถูกยกเลิก กรุณาเลือกใหม่ หรือเลือกรับคืน')) }) : '') +
        '<div class="grid-3">' + slot('01', lk.status) + placeholder('02') + placeholder('03') + '</div>' +
        (S.dep.sel ? '<div class="card"><div class="od-row" style="justify-content:space-between">' +
          '<div><div class="caps">' + esc(L('Selected', 'ที่เลือก')) + '</div><div class="h3">' + esc(L('Locker 01', 'ตู้ 01')) + '</div>' +
          '<div class="small">' + esc(L('Max 5 kg · base fee applies after secure deposit', 'สูงสุด 5 กก. · คิดค่าฐานหลังฝากสำเร็จ')) + '</div></div>' +
          U.btn({ label: L('Change', 'เปลี่ยน'), act: 'dep-sel-clear', variant: 'ghost' }) + '</div></div>' : '') +
        '</div>';
    },
    footer: function () {
      g();
      return footer(L('Back', 'กลับ'), 'dep-back-welcome',
        { label: L('Confirm selection', 'ยืนยันการเลือก'), disabled: !S.dep.sel, reason: !S.dep.sel ? L('Select a locker first', 'เลือกตู้ก่อน') : null }, 'dep-sel-confirm');
    }
  };

  /* ============ 04 Item guidelines ============ */
  screens['04'] = {
    chrome: 'kiosk', title: ['Item guidelines', 'ข้อกำหนดสิ่งของ'],
    main: function () {
      g();
      var banned = [
        ['flame', 'Flammables', 'วัตถุไวไฟ'], ['flask', 'Hazardous chemicals', 'สารอันตราย'],
        ['sword', 'Weapons', 'อาวุธ'], ['pill', 'Illegal drugs', 'ยาเสพติด'],
        ['paw', 'Live animals', 'สัตว์มีชีวิต'], ['ban', 'Other illegal items', 'สิ่งผิดกฎหมายอื่น']
      ];
      return '<div class="reveal od-stack" style="--od-gap:20px">' + depStepper('04') +
        '<div class="od-row" style="gap:20px;align-items:flex-start">' +
        '<div style="width:120px;flex:none">' + illo.shield({}) + '</div>' +
        '<div><h1 class="h1">' + esc(L('Before you deposit', 'ก่อนฝากของ')) + '</h1>' +
        '<p class="lead">' + esc(L('The locker must never hold these categories.', 'ตู้ห้ามเก็บสิ่งของเหล่านี้โดยเด็ดขาด')) + '</p></div></div>' +
        '<div class="do-dont">' + banned.map(function (b) {
          return '<div class="guideline is-no">' + I(b[0]) + '<span class="g-label">' + esc(L(b[1], b[2])) + '</span></div>';
        }).join('') + '</div>' +
        U.banner({ kind: 'info', text: esc(L('AI screening checks the captured image only — it cannot guarantee full contents or safety.', 'การตรวจสอบด้วย AI ดูเฉพาะรูปภาพที่ถ่าย — ไม่สามารถรับประกันเนื้อหาหรือความปลอดภัยทั้งหมดได้')) }) +
        '<label class="check card card-tight"><input type="checkbox" data-bind="dep.guideAck" data-fk="guideAck"' + (S.dep.guideAck ? ' checked' : '') + '>' +
        '<span>' + esc(L('I have read and understand the item guidelines.', 'ฉันได้อ่านและเข้าใจข้อกำหนดสิ่งของแล้ว')) + '</span></label>' +
        '</div>';
    },
    footer: function () {
      g();
      return footer(L('Back', 'กลับ'), 'dep-back-select',
        { label: L('Continue', 'ต่อไป'), disabled: !S.dep.guideAck, reason: !S.dep.guideAck ? L('Please acknowledge the guidelines', 'กรุณายืนยันการอ่านข้อกำหนด') : null }, 'dep-guide-next');
    }
  };

  /* ============ 05 Camera capture ============ */
  function camPreview() {
    if (window.LocklyLive && window.LocklyLive.active) {
      var liveView = window.LocklyLive.camPreview(S.dep.cam);
      if (liveView) return liveView;
    }
    g();
    var stt = S.dep.cam;
    if (C.getState().demo.cam === 'unavailable') {
      return '<div class="cam-frame" style="background:linear-gradient(160deg,#1E293B,#334155)">' +
        '<div class="od-stack center" style="--od-gap:8px;position:relative;color:#F8FAFC">' +
        I('camera') + '<div class="strong">' + esc(L('Camera unavailable', 'กล้องใช้งานไม่ได้')) + '</div>' +
        '<div class="small" style="color:#CBD5E1">' + esc(L('Check camera permission and retry', 'ตรวจสอบสิทธิ์กล้องแล้วลองใหม่')) + '</div></div></div>';
    }
    if (stt === 'captured') {
      return '<div class="cam-frame"><div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 40%, #24443F, #0F172A)"></div>' +
        '<div style="position:relative;width:60%">' + illo.package({}) + '</div>' +
        '<span class="chip chip-ok" style="position:absolute;left:14px;top:14px"><span class="dot"></span>' + esc(L('Photo captured', 'ถ่ายภาพแล้ว')) + '</span></div>';
    }
    if (stt === 'counting') {
      return '<div class="cam-frame"><div class="cam-guide"></div>' +
        '<div style="position:absolute;width:55%">' + illo.package({}) + '</div>' +
        '<div class="cam-count">' + S.dep.capN + '</div>' +
        (S.dep.capN === 1 ? '<div class="cam-flash"></div>' : '') + '</div>';
    }
    return '<div class="cam-frame"><div class="cam-guide"></div>' +
      '<div style="position:absolute;width:55%;opacity:.85">' + illo.package({}) + '</div>' +
      '<span class="chip" style="position:absolute;left:14px;top:14px;background:rgba(255,255,255,.9)">' + I('camera') + esc(L('Live preview', 'ตัวอย่างสด')) + '</span>' +
      '<span class="caption" style="position:absolute;bottom:12px;color:#CBD5E1">' + esc(L('Center the item · avoid faces and personal info', 'วางสิ่งของกลางเฟรม · หลีกเลี่ยงใบหน้าและข้อมูลส่วนตัว')) + '</span></div>';
  }
  screens['05'] = {
    chrome: 'kiosk', title: ['Camera capture', 'ถ่ายภาพสิ่งของ'],
    main: function () {
      g();
      var cam = S.dep.cam, unavailable = S.demo.cam === 'unavailable';
      var lightOk = S.demo.fresh !== 'stale';
      return '<div class="reveal od-stack" style="--od-gap:24px">' +
        depStepper('05') +
        '<div style="display:grid;gap:24px;grid-template-columns:.9fr 1.1fr;align-items:start" data-k="cam">' +
        '<div class="od-stack" style="--od-gap:16px">' +
        '<h1 class="h1">' + esc(L('Take a photo of your item', 'ถ่ายภาพสิ่งของของคุณ')) + '</h1>' +
        '<div class="steps">' +
        '<div class="step-row is-done"><span class="st-n">1</span><div><div class="st-title">' + esc(L('Camera ready', 'กล้องพร้อม')) + '</div>' +
        '<div class="st-sub">' + esc(unavailable ? L('Camera unavailable — retry required', 'กล้องใช้ไม่ได้ — ต้องลองใหม่') : L('Gateway camera connected', 'กล้องของเกตเวย์เชื่อมต่อแล้ว')) + '</div></div></div>' +
        '<div class="step-row ' + (lightOk ? 'is-done' : 'is-current') + '"><span class="st-n">2</span><div><div class="st-title">' + esc(L('Lighting', 'แสงสว่าง')) + '</div>' +
        '<div class="st-sub">' + esc(lightOk ? L('Light OK — single screen flash if needed', 'แสงเพียงพอ — จะกะพริบหน้าจอครั้งเดียวหากจำเป็น') : L('Low light — brief illumination will be used', 'แสงน้อย — จะใช้ไฟจากหน้าจอชั่วคราว')) + '</div></div></div>' +
        '<div class="step-row"><span class="st-n">3</span><div><div class="st-title">' + esc(L('AI service', 'บริการ AI')) + '</div>' +
        '<div class="st-sub">' + esc(L('Ready for inspection after capture', 'พร้อมตรวจสอบหลังถ่ายภาพ')) + '</div></div></div></div>' +
        (cam === 'captured'
          ? '<div class="btn-row">' + U.btn({ label: L('Retake', 'ถ่ายใหม่'), act: 'cam-retake', variant: 'outline', icon: 'refresh' }) + '</div>'
          : U.btn({ label: unavailable ? L('Retry camera', 'ลองกล้องใหม่') : L('Capture photo', 'ถ่ายภาพ'), act: 'cam-capture', variant: 'primary', size: 'lg', icon: 'camera', disabled: cam === 'counting' || unavailable, reason: unavailable ? L('Camera unavailable', 'กล้องใช้งานไม่ได้') : null })) +
        (cam === 'captured' ? '<p class="small">' + esc(L('Review the photo. Retake if the item is not clear.', 'ตรวจสอบรูปภาพ หากไม่ชัดเจนสามารถถ่ายใหม่')) + '</p>' : '') +
        '</div>' +
        '<div class="od-stack" style="--od-gap:12px">' + camPreview() +
        (cam === 'captured'
          ? '<div class="btn-row">' + U.btn({ label: L('Use this photo', 'ใช้รูปนี้'), act: 'cam-use', variant: 'primary', size: 'lg', icon: 'check' }) + '</div>'
          : '<div class="caption center">' + esc(L('3-second countdown · illumination fires while capturing', 'นับถอยหลัง 3 วินาที · เปิดไฟระหว่างถ่าย')) + '</div>') +
        '</div></div></div>';
    },
    footer: function () {
      g();
      return footer(L('Back', 'กลับ'), 'dep-back-guide', null, null, cancelBtn());
    }
  };

  /* ============ 06 AI inspection ============ */
  screens['06'] = {
    chrome: 'kiosk', title: ['AI inspection', 'ตรวจสอบด้วย AI'],
    main: function () {
      g();
      var ai = S.dep.ai, outcome = S.demo.ai;
      var pending = ai === 'pending';
      var heading = pending
        ? L('Inspecting your item', 'กำลังตรวจสอบสิ่งของ')
        : outcome === 'approved'
          ? L('Inspection complete', 'ตรวจสอบเสร็จสิ้น: ผ่าน')
          : outcome === 'rejected'
            ? L('Inspection complete', 'ตรวจสอบเสร็จสิ้น: ไม่อนุญาต')
            : outcome === 'inconclusive'
              ? L('Inspection complete', 'ตรวจสอบเสร็จสิ้น: ไม่แน่ชัด')
              : L('Inspection could not finish', 'การตรวจสอบไม่สำเร็จ');
      // This comes from the actual inspection response (Gemini's item_name and
      // the YOLO detections passed through the gateway), not from demo state.
      var detail = S.dep.aiDetail || {};
      var labels = (detail.detections || []).map(function (d) { return d['class'] || d.class_name; }).filter(Boolean);
      var aiEvidence = '';
      if (ai === 'result') {
        var sourceUnavailable = detail.source === 'unavailable' || /vision analysis unavailable|inspection unavailable|quota|rate limit/i.test(detail.reason || '');
        // YOLO is a safety hint, not the semantic Decision Engine.  In
        // particular, do not call a background false-positive (for example a
        // couch) the user's detected item when Gemini did not return a verdict.
        var itemName = sourceUnavailable ? '' : (detail.item_name || '');
        var reason = sourceUnavailable
          ? (/quota|rate limit/i.test(detail.reason || '')
            ? L('Gemini is temporarily rate-limited. Please wait a moment and try again; this is not a recognition of the item.', 'Gemini ใช้โควตาชั่วคราวครบแล้ว กรุณารอสักครู่แล้วลองใหม่ ผลนี้ไม่ได้เกิดจากการระบุสิ่งของ')
            : L('Vision analysis is temporarily unavailable. This result is not a recognition of the item.', 'ระบบวิเคราะห์ภาพชั่วคราวไม่พร้อมใช้งาน ผลนี้ไม่ได้เกิดจากการระบุสิ่งของ'))
          : (detail.reason || L('No additional explanation was returned.', 'ไม่มีคำอธิบายเพิ่มเติมจากระบบ'));
        aiEvidence = '<div class="card" style="padding:16px;border:1px solid var(--line);background:var(--panel);display:grid;gap:8px">' +
          '<div class="small" style="font-weight:700">' + esc(L('AI inspection details', 'รายละเอียดผลตรวจ AI')) + '</div>' +
          '<div><span class="small">' + esc(sourceUnavailable ? L('Gemini result', 'ผลจาก Gemini') : L('Detected item', 'สิ่งของที่ตรวจพบ')) + ': </span><strong>' + esc(sourceUnavailable ? L('Unavailable for this attempt', 'ยังไม่ได้รับผลในการตรวจครั้งนี้') : (itemName || L('No item was identified', 'ไม่สามารถระบุสิ่งของได้'))) + '</strong></div>' +
          (!sourceUnavailable && labels.length ? '<div class="small">' + esc(L('Object detector labels', 'ป้ายกำกับจากตัวตรวจจับวัตถุ')) + ': ' + esc(labels.join(', ')) + '</div>' : '') +
          '<div class="small">' + esc(L('Reason', 'เหตุผล')) + ': ' + esc(reason) + '</div>' +
          '</div>';
      }
      var chip = pending ? '<span class="chip chip-info"><span class="dot"></span>' + esc(L('Analyzing', 'กำลังวิเคราะห์')) + '</span>'
        : outcome === 'approved' ? U.st('approved')
        : outcome === 'rejected' ? U.st('rejected')
        : outcome === 'inconclusive' ? U.st('inconclusive') : U.st('error');
      var steps = [
        [L('Upload captured image', 'อัปโหลดรูปที่ถ่าย'), pending ? 'is-current' : 'is-done'],
        [L('Visual model pass', 'โมเดลตรวจสอบภาพ'), ai === 'result' || ai === 'error' ? 'is-done' : pending ? 'is-current' : ''],
        [L('Decision for this session', 'ผลการตัดสินใจ'), ai === 'result' ? (outcome === 'approved' ? 'is-done' : 'is-current') : '']
      ];
      return '<div class="reveal od-stack" style="--od-gap:24px">' +
        depStepper('06') +
        '<div style="display:grid;gap:24px;grid-template-columns:1.05fr .95fr;align-items:start">' +
        '<div class="inspect-stage" style="aspect-ratio:4/3">' +
        '<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 45%, #24443F, #0F172A)"></div>' +
        (window.LocklyLive && window.LocklyLive.captureHtml && window.LocklyLive.captureHtml()
          ? window.LocklyLive.captureHtml()
          : '<div style="position:absolute;width:52%;left:24%;top:22%">' + illo.package({}) + '</div>') +
        (pending ? '<div class="scanline"></div><div class="ring-pulse"></div>' : '') +
        (ai === 'result' && outcome === 'rejected' ? '<span class="chip chip-danger" style="position:absolute;left:14px;top:14px">' + I('x') + esc(L('Blocked', 'ถูกบล็อก')) + '</span>' : '') +
        (ai === 'result' && outcome === 'approved' ? '<span class="chip chip-ok" style="position:absolute;left:14px;top:14px">' + I('check') + esc(L('Cleared', 'ผ่าน')) + '</span>' : '') +
        '</div>' +
        '<div class="od-stack" style="--od-gap:16px">' +
        '<div class="od-row" style="justify-content:space-between"><h1 class="h1">' + esc(heading) + '</h1>' + chip + '</div>' +
        '<div class="steps">' + steps.map(function (s, i) {
          return '<div class="step-row ' + s[1] + '"><span class="st-n">' + (s[1] === 'is-done' ? '✓' : (i + 1)) + '</span>' +
            '<div><div class="st-title">' + esc(s[0]) + '</div></div></div>';
        }).join('') + '</div>' +
        (pending ? '<div class="od-row">' + U.progressLine() + '<span class="small">' + esc(L('This usually takes a few seconds…', 'มักใช้เวลาสักครู่…')) + '</span></div>' +
          '<div class="caption">' + esc(L('Progress is not a fabricated percentage', 'ไม่แสดงความคืบหน้าที่แต่งขึ้น')) + '</div>' : '') +
        aiEvidence +
        (ai === 'result' && outcome === 'approved' ?
          U.banner({ kind: 'ok', title: L('No prohibited item detected in the captured image', 'ไม่พบสิ่งของต้องห้ามในรูปภาพ'), text: esc(L('Continue to open the locker and place your item.', 'ดำเนินการเพื่อเปิดตู้และวางสิ่งของของคุณ')) }) : '') +
        (ai === 'result' && outcome === 'rejected' ?
          U.banner({ kind: 'danger', title: L('Deposit blocked', 'ไม่อนุญาตให้ฝาก'), text: esc(L('A prohibited category may be present. Cancel safely or inspect a different item.', 'อาจเป็นสิ่งของต้องห้าม ยกเลิกอย่างปลอดภัย หรือตรวจสอบสิ่งของอื่น')) }) : '') +
        (ai === 'result' && outcome === 'inconclusive' ?
          U.banner({ kind: 'warn', title: L('Inspection inconclusive', 'ผลตรวจสอบไม่แน่ชัด'), text: esc(L('Retake the photo so the item is clearer.', 'ถ่ายภาพใหม่ให้สิ่งของชัดเจนขึ้น')) }) : '') +
        (ai === 'error' ? U.banner({ kind: 'danger', title: ({
            state: L('This deposit cannot be inspected again', 'ไม่สามารถตรวจสอบรายการฝากนี้ซ้ำได้'),
            camera: L('Camera unavailable', 'กล้องไม่พร้อมใช้งาน'),
            network: L('Cannot reach the locker system', 'เชื่อมต่อระบบตู้ไม่ได้'),
            failed: L('Inspection could not run', 'ไม่สามารถตรวจสอบได้')
          })[S.dep.aiErrorKind] || L('Inspection timed out', 'การตรวจสอบหมดเวลา'),
          text: esc(S.dep.aiErrorKind === 'state'
            ? L('Cancel this deposit and start again. Nothing unlocks.', 'กรุณายกเลิกรายการนี้แล้วเริ่มฝากใหม่ — ไม่มีการปลดล็อก')
            : L('Deposit stays blocked. Retry safely — nothing unlocks.', 'ยังไม่สามารถฝากได้ ลองใหม่ได้อย่างปลอดภัย — ไม่มีการปลดล็อก')) }) : '') +
        '</div></div></div>';
    },
    footer: function () {
      g();
      var ai = S.dep.ai, out = S.demo.ai;
      var next = null;
      if (ai === 'result' && out === 'approved') next = { label: L('Continue', 'ต่อไป'), disabled: false };
      return '<div class="action-bar">' +
        U.btn({ label: L('Back', 'กลับ'), act: 'dep-back-cam', variant: 'ghost', icon: 'chevL' }) +
        '<span class="grow"></span>' +
        (ai === 'result' && out === 'rejected' ? U.btn({ label: L('Cancel safely', 'ยกเลิกอย่างปลอดภัย'), act: 'dep-cancel', variant: 'danger' }) : '') +
        (ai === 'result' && out === 'inconclusive' ? U.btn({ label: L('Retake photo', 'ถ่ายใหม่'), act: 'ai-retake', variant: 'outline', icon: 'camera' }) : '') +
        (ai === 'error' ? U.btn({ label: L('Retry safely', 'ลองใหม่'), act: 'ai-retry', variant: 'primary', icon: 'refresh' }) : '') +
        (next ? U.btn({ label: next.label, act: 'ai-continue', variant: 'primary', icon: 'arrowR' }) : '') +
        '</div>';
    }
  };

  /* ============ 07 Unlock & deposit ============ */
  screens['07'] = {
    chrome: 'kiosk', title: ['Unlock & deposit', 'ปลดล็อกและฝากของ'],
    main: function () {
      g();
      var ack = S.dep.ack, ok = ack === 'ok';
      var twinState = ok ? 'open' : 'closed';
      return '<div class="reveal split split-b">' +
        '<div>' + depStepper('07') + '</div><div></div>' +
        '<div class="twin-stage"><div class="glow"></div>' + illo.hero({ door: twinState }) + '</div>' +
        '<div class="od-stack" style="--od-gap:16px">' +
        '<h1 class="h1">' + esc(L('Open the locker & place your item', 'เปิดตู้และวางสิ่งของ')) + '</h1>' +
        '<div class="steps">' +
        '<div class="step-row ' + (ack === 'wait' ? 'is-current' : ok ? 'is-done' : '') + '"><span class="st-n">' + (ok ? '✓' : '1') + '</span>' +
        '<div><div class="st-title">' + esc(L('Gateway sends unlock command', 'เกตเวย์ส่งคำสั่งปลดล็อก')) + '</div>' +
        '<div class="st-sub">' + esc(L('Authorized server-side only — UI never commands hardware', 'อนุมัติจากเซิร์ฟเวอร์เท่านั้น — หน้าไม่สั่งงานฮาร์ดแวร์โดยตรง')) + '</div></div></div>' +
        '<div class="step-row ' + (ok ? 'is-current' : ack === 'fail' || ack === 'timeout' ? 'is-current' : '') + '"><span class="st-n">' + (ok ? '✓' : '2') + '</span>' +
        '<div><div class="st-title">' + esc(L('Command acknowledgement', 'ผลยืนยันคำสั่ง')) + '</div>' +
        '<div class="st-sub">' + (ack === 'wait' ? esc(L('Waiting for acknowledgement…', 'รอผลยืนยัน…'))
          : ok ? esc(L('Acknowledged — receipt of command, not door position', 'ยืนยันรับคำสั่งแล้ว — ไม่ใช่ตำแหน่งประตูจริง'))
          : esc(L('Command failed or timed out — reconciliation required', 'คำสั่งล้มเหลว/หมดเวลา — ต้องตรวจสอบสถานะก่อน'))) + '</div></div></div>' +
        (ok ? '<div class="step-row is-current"><span class="st-n">3</span><div><div class="st-title">' + esc(L('Open manually & place the item', 'เปิดเองและวางสิ่งของ')) + '</div>' +
          '<div class="st-sub">' + esc(L('Please open the door by hand. Short buzzer if supported.', 'กรุณาเปิดประตูด้วยตนเอง ส่งเสียงเตือนสั้นหากรองรับ')) + '</div></div></div>' : '') +
        '</div>' +
        (ok ? U.banner({ kind: 'info', text: esc(L('Door position is not measured — confirm you have placed the item inside.', 'ไม่มีเซ็นเซอร์ตำแหน่งประตู — ยืนยันว่าคุณวางสิ่งของเรียบร้อยแล้ว')) }) : '') +
        (ack === 'fail' || ack === 'timeout' ? U.banner({ kind: 'danger', title: L('Unlock not confirmed', 'ยืนยันการปลดล็อกไม่ได้'), text: esc(L('Deposit is blocked until command and device state reconcile. No repeated unsafe commands.', 'การฝากถูกบล็อกจนกว่าสถานะจะตรงกัน ไม่ส่งคำสั่งซ้ำที่ไม่ปลอดภัย')) }) : '') +
        (S.dep.afterUnlockCancel ? U.banner({ kind: 'warn', title: L('Item may be inside', 'อาจมีสิ่งของอยู่ด้านใน'), text: esc(L('Cancelling after unlock requires a safe return flow — follow on-screen guidance or request assistance.', 'การยกเลิกหลังปลดล็อกต้องผ่านขั้นตอนคืนของที่ปลอดภัย — ทำตามหน้าจอหรือขอความช่วยเหลือ')) }) : '') +
        (ack === 'wait' ? '<div class="od-row">' + U.progressLine() + '<span class="small">' + esc(L('Sending command…', 'กำลังส่งคำสั่ง…')) + '</span></div>' : '') +
        (ack === 'fail' || ack === 'timeout' ? U.protoBar([{ label: L('Reconcile & retry', 'ตรวจสอบและลองใหม่'), act: 'unlock-send', variant: 'outline' }]) : '') +
        '</div></div>';
    },
    footer: function () {
      g();
      var ack = S.dep.ack;
      return '<div class="action-bar">' +
        U.btn({ label: L('Back', 'กลับ'), act: 'dep-back-inspect', variant: 'ghost', icon: 'chevL', disabled: ack === 'ok', reason: ack === 'ok' ? L('Door may be open — use safe return', 'ประตูอาจเปิดอยู่ — ใช้ขั้นตอนคืนของ') : null }) +
        cancelBtn(ack === 'wait', ack === 'wait' ? L('Command in flight', 'มีคำสั่งกำลังดำเนินการ') : null) +
        '<span class="grow"></span>' +
        (ack === 'wait' ? U.btn({ label: L('Sending…', 'กำลังส่ง…'), act: 'noop', variant: 'primary', loading: true })
          : ack === 'ok'
            ? U.btn({ label: L('I have placed the item', 'ฉันวางสิ่งของแล้ว'), act: 'unlock-placed', variant: 'primary', icon: 'arrowR' })
            : U.btn({ label: L('Request unlock', 'ขอปลดล็อก'), act: 'unlock-send', variant: 'primary', icon: 'zap' })) +
        '</div>';
    }
  };

  /* ============ 08 Weight measurement ============ */
  function weightInfo() {
    if (window.LocklyLive && window.LocklyLive.active) return window.LocklyLive.weightInfo();
    g();
    var mode = S.demo.weight, fresh = S.demo.fresh;
    if (fresh === 'offline' || fresh === 'stale')
      return { state: 'stale', val: null, ok: false, note: fresh === 'offline' ? L('Sensor offline — no reading', 'เซ็นเซอร์ออฟไลน์ — ไม่มีค่า') : L('Reading stale — last update ' + C.fmtTime(C.vnow() - 94000), 'ค่าเก่า — อัปเดตล่าสุด ' + C.fmtTime(C.vnow() - 94000)) };
    if (mode === 'none') return { state: 'none', val: 0, ok: false, note: L('No item detected — place your item on the scale', 'ไม่ตรวจพบสิ่งของ — วางสิ่งของบนตาชั่ง') };
    if (mode === 'overload') return { state: 'overload', val: 6.2, ok: false, note: L('Over the 5 kg limit — remove the item', 'เกินขีดจำกัด 5 กก. — นำสิ่งของออก') };
    if (mode === 'unstable') return { state: 'unstable', val: 4.12, ok: false, note: L('Waiting for a stable reading…', 'รอค่าคงที่…') };
    return { state: 'stable', val: 4.0, ok: true, note: L('Stable · item present', 'คงที่ · มีสิ่งของอยู่') };
  }
  screens['08'] = {
    chrome: 'kiosk', title: ['Weight measurement', 'ชั่งน้ำหนัก'],
    main: function () {
      g();
      var w = weightInfo();
      var ex = C.feeFor(4, 3.5);
      return '<div class="reveal split split-b">' +
        '<div>' + depStepper('08') + '</div><div></div>' +
        '<div class="k-stage od-stack" style="--od-gap:16px">' + illo.scale() +
        '<div class="readout"><div class="r-val" data-live="weight-value">' + (w.val == null ? '—' : w.val.toFixed(2)) + '</div>' +
        '<div class="r-unit">' + esc(L('kilograms', 'กิโลกรัม')) + '</div>' +
        '<span class="chip ' + (w.ok ? 'chip-ok' : w.state === 'overload' ? 'chip-danger' : 'chip-warn') + '" style="justify-self:center"><span class="dot"></span>' + '<span data-live="weight-note">' + esc(w.note) + '</span></span></div></div>' +
        '<div class="od-stack" style="--od-gap:16px">' +
        '<h1 class="h1">' + esc(L('Check the weight', 'ตรวจสอบน้ำหนัก')) + '</h1>' +
        U.kv([
          [L('Maximum allowed', 'สูงสุดที่อนุญาต'), '<span class="num">' + esc(C.fmtKg(Number(C.cfg().maxKg) || C.CFG.maxKg)) + '</span>'],
          [L('Sensor', 'เซ็นเซอร์'), esc(L('Load cell (stable window 2 s)', 'เซลล์โหลด (หน้าต่างคงที่ 2 วินาที)'))],
          [L('Recorded by', 'บันทึกโดย'), esc(L('Gateway — not editable by user', 'เกตเวย์ — ผู้ใช้แก้ไขไม่ได้'))]
        ]) +
        U.banner({ kind: 'info', title: L('Pricing example', 'ตัวอย่างค่าบริการ'), text: esc(L('Base ' + C.fmtMoney(ex.base) + ' + ' + ex.kg + ' kg × ' + ex.hours + ' h × ' + C.fmtMoney(ex.rate) + '/kg/h ≈ ' + C.fmtMoney(ex.total) + ' (illustrative, not final)', 'ค่าฐาน ' + C.fmtMoney(ex.base) + ' + ' + ex.kg + ' กก. × ' + ex.hours + ' ชม. × ' + C.fmtMoney(ex.rate) + '/กก./ชม. ≈ ' + C.fmtMoney(ex.total) + ' (โดยประมาณ ไม่ใช่ราคาจริง)')) }) +
        (S.dep.weightWarn ? U.banner({ kind: 'danger', title: L('Weight changed before locking', 'น้ำหนักเปลี่ยนก่อนล็อกตู้'), text: esc(S.dep.weightWarn) }) : '') +
        (w.state !== 'stable' ? U.banner({ kind: 'warn', text: esc(L('Confirmation is disabled until a fresh, stable, in-limit reading exists.', 'ปุ่มยืนยันจะถูกปิดจนกว่าจะได้ค่าใหม่ คงที่ และไม่เกินขีดจำกัด')) }) : '') +
        '</div></div>';
    },
    footer: function () {
      g();
      var w = weightInfo();
      return '<div class="action-bar">' +
        U.btn({ label: L('Back', 'กลับ'), act: 'dep-back-unlock', variant: 'ghost', icon: 'chevL' }) +
        U.btn({ label: L('Re-measure', 'ชั่งใหม่'), act: 'w-remeasure', variant: 'ghost', icon: 'refresh' }) +
        '<span class="grow"></span>' +
        cancelBtn() +
        U.btn({ label: L('Confirm weight', 'ยืนยันน้ำหนัก'), act: 'w-confirm', variant: 'primary', icon: 'check',
          disabled: !w.ok, reason: !w.ok ? w.note : null }) + '</div>';
    }
  };

  /* ============ 09 Review & confirm ============ */
  screens['09'] = {
    chrome: 'kiosk', title: ['Review & confirm', 'ทวนและยืนยัน'],
    main: function () {
      g();
      var w = weightInfo();
      var ex = C.feeFor(w.val || 4, 3.5);
      // Live: show what the AI inspection named, not the prototype's backpack.
      var aiName = window.LocklyLive && window.LocklyLive.active && S.dep.aiDetail && S.dep.aiDetail.item_name
        ? String(S.dep.aiDetail.item_name) : null;
      return '<div class="reveal split">' +
        '<div class="od-stack" style="--od-gap:16px">' + depStepper('09') +
        '<h1 class="h1">' + esc(L('Review your deposit', 'ทวนรายการฝากของ')) + '</h1>' +
        '<div class="card od-stack" style="--od-gap:12px">' +
        '<div class="record-top"><div class="record-thumb">' + I('package') + '</div>' +
        '<div><div class="strong">' + esc(aiName ? aiName + L(' (captured)', ' (ตามที่ถ่าย)') : L('Backpack (captured)', 'เป้ (ตามที่ถ่าย)')) + '</div>' +
        '<div class="small">' + esc(L('AI result: no prohibited item detected in image', 'ผล AI: ไม่พบสิ่งของต้องห้ามในรูปภาพ')) + '</div></div></div>' +
        U.kv([
          [L('Recorded weight', 'น้ำหนักที่บันทึก'), '<span class="num" data-live="weight-review">' + esc(C.fmtKg(w.val || 4)) + '</span>'],
          [L('Locker', 'ตู้'), '01'],
          [L('Inspection', 'การตรวจสอบ'), U.st('approved')]
        ]) + '</div>' +
        U.banner({ kind: 'info', text: esc(L('If the item changes after inspection, inspection must repeat. Sensor presence cannot prove the item matches the photo.', 'หากสิ่งของเปลี่ยนหลังตรวจสอบ ต้องตรวจสอบใหม่ การตรวจจับด้วยเซ็นเซอร์ไม่พิสูจน์ว่าตรงกับรูปภาพ')) }) +
        '</div>' +
        '<div class="od-stack" style="--od-gap:16px">' +
        U.ticket({ tx: { id: L('New deposit', 'การฝากใหม่'), locker: '01', weight: w.val || 4, depositedAt: C.vnow(), item: aiName || 'backpack' }, fee: ex }) +
        U.banner({ kind: 'info', text: esc(L('Billing starts only after the deposit is secured successfully.', 'คิดค่าบริการเมื่อการฝากสำเร็จและปิดล็อกเรียบร้อยเท่านั้น')) }) +
        U.banner({ kind: 'warn', text: esc(L('AI screening is guidance — it does not guarantee contents are safe.', 'การตรวจสอบด้วย AI เป็นคำแนะนำ — ไม่รับประกันว่าเนื้อหาปลอดภัย')) }) +
        '</div></div>';
    },
    footer: function () {
      return footer(L('Re-measure', 'ชั่งใหม่'), 'review-remeasure',
        { label: L('Confirm & set PIN', 'ยืนยันและตั้ง PIN') }, 'review-next', cancelBtn());
    }
  };

  /* ============ 10 Create pickup PIN ============ */
  screens['10'] = {
    chrome: 'kiosk', title: ['Create pickup PIN', 'ตั้งรหัส PIN รับของ'],
    main: function () {
      g();
      var d = S.dep, len = C.CFG.pinLen;
      var entry = d.pinStage === 2 ? d.pin2 : d.pin;
      return '<div class="reveal split split-b">' +
        '<div class="od-stack" style="--od-gap:16px">' + depStepper('10') +
        '<div style="max-width:260px">' + illo.phone({ check: false }) + '</div>' +
        '<h1 class="h2">' + esc(L('Create your pickup PIN', 'ตั้งรหัส PIN รับของ')) + '</h1>' +
        '<p class="lead">' + esc(L('You will scan your pickup QR and enter this PIN to retrieve. Six digits.', 'คุณจะสแกน QR รับของแล้วใส่ PIN นี้เพื่อรับคืน หกหลัก')) + '</p>' +
        U.banner({ kind: 'info', text: esc(L('The PIN never appears in QR codes, links, logs, or receipts. Only a protected verifier is stored.', 'PIN ไม่ปรากฏใน QR ลิงก์ บันทึก หรือใบเสร็จ เก็บเฉพาะข้อมูลตรวจสอบที่ป้องกันแล้ว')) }) +
        '</div>' +
        '<div class="card od-stack center" style="--od-gap:20px">' +
        '<div class="caps">' + esc(d.pinStage === 2 ? L('Confirm PIN', 'ยืนยัน PIN') : L('Enter a new PIN', 'ใส่ PIN ใหม่')) + '</div>' +
        U.pinDots(len, entry.length, !!d.pinErr) +
        '<div class="pin-mask num" aria-live="polite" aria-label="' + esc(L('PIN entry', 'การใส่ PIN')) + '">' +
        (entry.length ? '•'.repeat(entry.length) : '······') + '</div>' +
        (d.pinErr ? '<div class="err" role="alert">' + I('alert') + esc(d.pinErr) + '</div>' : '<div class="caption">' + esc(L('Digits are masked as you type', 'ซ่อนตัวเลขขณะพิมพ์')) + '</div>') +
        U.keypad('pin-key', { del: true, clear: true }) +
        '</div></div>';
    },
    footer: function () {
      g();
      var need = C.CFG.pinLen;
      var ready = (S.dep.pinStage === 2 ? S.dep.pin2 : S.dep.pin).length === need;
      return '<div class="action-bar">' +
        U.btn({ label: L('Back', 'กลับ'), act: 'dep-back-review', variant: 'ghost', icon: 'chevL' }) +
        cancelBtn() +
        '<span class="grow"></span>' +
        U.btn({ label: S.dep.pinStage === 2 ? L('Confirm PIN', 'ยืนยัน PIN') : L('Continue', 'ต่อไป'), act: 'pin-next', variant: 'primary', icon: 'arrowR',
          disabled: !ready, reason: !ready ? L('Enter all six digits', 'ใส่ให้ครบ 6 หลัก') : null }) + '</div>';
    }
  };

  /* ============ 11 Secure locker ============ */
  screens['11'] = {
    chrome: 'kiosk', title: ['Secure locker', 'ปิดล็อกตู้'],
    main: function () {
      g();
      var ack = S.dep.lockAck;
      return '<div class="reveal split split-b">' +
        '<div class="od-stack" style="--od-gap:16px">' + depStepper('11') +
        '<div class="twin-stage"><div class="glow"></div>' + illo.hero({ door: ack === 'ok' ? 'closed' : 'open' }) + '</div>' +
        '<div class="od-row" style="justify-content:center;gap:8px">' +
        '<span class="chip"><span class="dot"></span>' + esc(L('Manual door close required', 'ปิดประตูด้วยตนเอง')) + '</span></div></div>' +
        '<div class="od-stack" style="--od-gap:16px">' +
        '<h1 class="h1">' + esc(L('Secure your locker', 'ปิดล็อกตู้ของคุณ')) + '</h1>' +
        '<div class="card od-stack" style="--od-gap:10px">' +
        '<label class="check"><input type="checkbox" checked disabled><span>' + I('check') + ' ' + esc(L('Item placed and reviewed', 'วางสิ่งของและทวนแล้ว')) + '</span></label>' +
        '<label class="check"><input type="checkbox" checked disabled><span>' + I('check') + ' ' + esc(L('Weight recorded', 'บันทึกน้ำหนักแล้ว')) + '</span></label>' +
        '<label class="check"><input type="checkbox" checked disabled><span>' + I('check') + ' ' + esc(L('Pickup PIN configured', 'ตั้งค่า PIN รับของแล้ว')) + '</span></label></div>' +
        U.banner({ kind: 'info', title: L('Please close the locker door manually', 'กรุณาปิดประตูตู้ด้วยตนเอง'), text: esc(L('Then confirm. The gateway revalidates state before requesting the lock command.', 'เมื่อปิดแล้วยืนยัน เกตเวย์จะตรวจสอบสถานะก่อนส่งคำสั่งล็อก')) }) +
        (ack === 'wait' ? '<div class="od-row">' + U.progressLine() + '<span class="small">' + esc(L('Requesting lock command…', 'กำลังขอคำสั่งล็อก…')) + '</span></div>' : '') +
        (ack === 'ok' ? U.banner({ kind: 'ok', title: L('Storage activated', 'เปิดใช้งานการฝากแล้ว'), text: esc(L('Lock command acknowledged. Physical door status is not measured. Billing and storage are now active.', 'ยืนยันรับคำสั่งล็อกแล้ว ไม่มีการวัดตำแหน่งประตูจริง เริ่มคิดค่าบริการและเปิดใช้งานการฝากแล้ว')) }) : '') +
        (ack === 'fail' || ack === 'timeout' ? U.banner({ kind: 'danger', title: L('Lock not confirmed', 'ยืนยันการล็อกไม่ได้'), text: esc(L('Reservation stays in recovery — never marked available automatically. Reconcile before any retry.', 'การจองยังคงสถานะกู้คืน — ไม่ถูกทำให้ว่างอัตโนมัติ ตรวจสอบก่อนลองใหม่')) }) : '') +
        (ack !== 'ok' ? U.protoBar([{ label: L('I have closed the door', 'ฉันปิดประตูแล้ว'), act: 'secure-confirm', variant: 'primary' }]) : '') +
        (ack === 'fail' || ack === 'timeout' ? U.protoBar([{ label: L('Reconcile & retry lock', 'ตรวจสอบและลองล็อกใหม่'), act: 'secure-confirm', variant: 'outline' }],
          L('Command/device state must reconcile first', 'ต้องให้สถานะตรงกันก่อน')) : '') +
        '</div></div>';
    },
    footer: function () {
      g();
      var ack = S.dep.lockAck;
      if (ack === 'ok') return '<div class="action-bar"><span class="grow"></span>' +
        U.btn({ label: L('Continue', 'ต่อไป'), act: 'secure-next', variant: 'primary', icon: 'arrowR' }) + '</div>';
      return '<div class="action-bar">' +
        U.btn({ label: L('Back', 'กลับ'), act: 'dep-back-pin', variant: 'ghost', icon: 'chevL', disabled: ack === 'wait', reason: ack === 'wait' ? L('Command in flight', 'มีคำสั่งกำลังดำเนินการ') : null }) +
        cancelBtn(ack === 'wait', ack === 'wait' ? L('Command in flight', 'มีคำสั่งกำลังดำเนินการ') : null) +
        '<span class="grow"></span>' +
        U.btn({ label: ack === 'wait' ? L('Securing…', 'กำลังล็อก…') : L('Confirm & lock', 'ยืนยันและล็อก'), act: ack === 'wait' ? 'noop' : 'secure-confirm', variant: 'primary', icon: 'lock', loading: ack === 'wait', disabled: ack === 'wait' }) + '</div>';
    }
  };

  /* ============ 12 Deposit successful & claim ============ */
  screens['12'] = {
    chrome: 'kiosk', title: ['Deposit successful — claim', 'ฝากสำเร็จ — รับสิทธิ์'],
    main: function () {
      g();
      var tx = C.activeTx();
      // Live: the gateway's transaction says whether the phone has claimed it.
      // The prototype's S.demo.claim defaults to 'claimed' and would hide the QR.
      var claim = window.LocklyLive && window.LocklyLive.active
        ? (tx && tx.claim === 'claimed' ? 'claimed' : 'waiting')
        : S.demo.claim;
      var url = (window.LocklyLive && window.LocklyLive.active ? window.LocklyLive.claimUrl(tx) : null) || ('https://lockly.demo/c/' + (tx ? tx.claimTok : 'CL-new'));
      return '<div class="reveal split">' +
        '<div class="od-stack" style="--od-gap:16px">' + depStepper('12') +
        '<div class="success-check">' + I('check') + '</div>' +
        '<h1 class="h1">' + esc(L('Deposit complete!', 'ฝากสำเร็จ!')) + '</h1>' +
        '<div style="max-width:280px;justify-self:center">' + illo.handoff() + '</div>' +
        (tx ? U.kv([
          [L('Storage ID', 'เลขที่การฝาก'), '<span class="num">' + esc(tx.id) + '</span>'],
          [L('Locker', 'ตู้'), esc(tx.locker)],
          [L('Weight', 'น้ำหนัก'), '<span class="num">' + esc(C.fmtKg(tx.weight)) + '</span>']
        ]) : '') +
        U.banner({ kind: 'info', text: esc(L('Scan this code on your phone to claim ownership — no account needed.', 'สแกนรหัสนี้บนโทรศัพท์เพื่อรับสิทธิ์ความเป็นเจ้าของ — ไม่ต้องสมัครบัญชี')) }) +
        '</div>' +
        '<div class="card od-stack center" style="--od-gap:16px">' +
        '<div class="caps">' + esc(L('One-time claim QR', 'QR รับสิทธิ์ครั้งเดียว')) + '</div>' +
        (claim === 'claimed'
          ? '<div class="success-check">' + I('shield') + '</div><div class="strong">' + esc(L('Ownership claimed on phone', 'รับสิทธิ์ความเป็นเจ้าของบนโทรศัพท์แล้ว')) + '</div>' +
            '<div class="small">' + esc(L('Your private recovery code is on your phone only.', 'รหัสกู้คืนส่วนตัวอยู่บนโทรศัพท์ของคุณเท่านั้น')) + '</div>'
          : claim === 'expired'
            ? U.banner({ kind: 'warn', title: L('Claim link expired', 'ลิงก์รับสิทธิ์หมดอายุ'), text: esc(L('Reissue requires a verified recovery path — storage stays active and safe.', 'การออกใหม่ต้องผ่านช่องทางกู้คืนที่ยืนยันแล้ว — การฝากยังอยู่อย่างปลอดภัย')) })
            : claim === 'error'
              ? U.banner({ kind: 'danger', title: L('Network error', 'เครือข่ายขัดข้อง'), text: esc(L('The kiosk will update only after the backend confirms. Retry when reconnected.', 'ตู้จะอัปเดตเมื่อระบบยืนยันเท่านั้น ลองใหม่เมื่อเชื่อมต่ออีกครั้ง')) })
              : '<div class="qr-frame">' + window.LocklyQR.svg(url, { label: L('Claim QR', 'QR รับสิทธิ์') }) + '</div>' +
                '<div class="small">' + esc(L('Open with any phone camera', 'เปิดด้วยกล้องโทรศัพท์ทั่วไป')) + '</div>' +
                '<div class="od-row" style="justify-content:center">' + U.progressLine() + '<span class="small">' + esc(L('Waiting for claim…', 'รอการรับสิทธิ์…')) + '</span></div>') +
        U.protoBar([
          { label: L('Open claim on phone', 'เปิดรับสิทธิ์บนมือถือ'), act: 'claim-open', variant: 'primary', icon: 'phone' },
          { label: L('Simulate expiry', 'จำลองหมดอายุ'), act: 'claim-expire', variant: 'outline' }
        ], L('Claim QR ≠ pickup QR — different tokens', 'QR รับสิทธิ์ ≠ QR รับของ — ต่างกัน')) +
        '</div></div>';
    },
    footer: function () {
      g();
      var liveTx = window.LocklyLive && window.LocklyLive.active ? C.activeTx() : null;
      var claimed = liveTx ? liveTx.claim === 'claimed' : S.demo.claim === 'claimed';
      return '<div class="action-bar"><span class="grow"></span>' +
        (claimed
          ? U.btn({ label: L('Done — welcome', 'เสร็จสิ้น — กลับหน้าแรก'), act: 'claim-done', variant: 'primary', icon: 'check' })
          : U.btn({ label: L('Done — welcome', 'เสร็จสิ้น — กลับหน้าแรก'), act: 'claim-done', variant: 'outline', icon: 'check' })) + '</div>';
    }
  };

  /* ---------------- kiosk acts ---------------- */
  function resetDep() {
    g();
    S.dep = { step: '03', sel: null, guideAck: false, cam: 'idle', ai: 'pending', aiAt: 0, photo: true, weight: { status: 'ok', val: 4.0 }, pin: '', pin2: '', pinErr: '', ack: 'wait', reinspect: false, capCount: 0, capN: 3, pinStage: 1, lockAck: 'wait', doneId: null };
  }

  acts['k-idle'] = function () { C.go('01'); };
  acts['k-welcome'] = function () { C.go('02'); };
  acts['k-deposit'] = function () {
    g();
    if (C.locker01().status !== 'available') { C.toast(L('No safe available locker', 'ไม่มีตู้ว่างที่ปลอดภัย'), 'err'); return; }
    resetDep(); C.go('03');
  };
  acts['k-retrieve'] = function () {
    g();
    S.ret = { step: '13', scanned: false, pin: '', pinTries: 0, pinErr: '', quoteAt: 0, unlock: 'idle', removal: 'none', lockAck: 'wait', doneId: null, paidAdv: false, scanState: null, unT: false };
    C.go('13');
  };
  acts['k-help'] = function () { S.modal = 'help'; C.render(); };
  acts['k-price'] = function () { S.modal = 'price'; C.render(); };
  acts['k-reset-flows'] = function () { resetDep(); acts['k-retrieve'](); resetDep(); S.ret.step = '13'; C.toast(L('Flows reset for demo', 'รีเซ็ตขั้นตอนเพื่อสาธิต')); C.go('02'); };

  acts['dep-sel'] = function (val) { g(); S.dep.sel = val; C.render(); };
  acts['dep-sel-clear'] = function () { g(); S.dep.sel = null; C.render(); };
  acts['dep-back-welcome'] = function () { C.go('02'); };
  acts['dep-sel-confirm'] = function () {
    g();
    if (C.locker01().status !== 'available') { S.dep.race = true; S.dep.sel = null; C.render(); return; }
    S.dep.race = false; S.dep.sel = '01'; C.go('04');
  };
  acts['dep-back-select'] = function () { C.go('03'); };
  acts['dep-guide-next'] = function () { g(); if (S.dep.guideAck) C.go('05'); };
  acts['dep-cancel'] = function () { S.modal = 'dep-cancel'; C.render(); };
  acts['dep-cancel-confirm'] = function () {
    g();
    var note = S.dep.cancelNote;
    S.modal = null;
    resetDep();
    C.toast(note || L('Deposit cancelled safely', 'ยกเลิกการฝากอย่างปลอดภัย'));
    C.go('02');
  };
  acts['dep-back-guide'] = function () { C.go('04'); };
  acts['dep-back-cam'] = function () { g(); S.dep.cam = 'idle'; C.go('05'); };

  acts['cam-capture'] = function () {
    g();
    if (S.dep.cam === 'counting' || S.dep.cam === 'captured') return;
    if (S.demo.cam === 'unavailable') { C.toast(L('Camera unavailable', 'กล้องใช้งานไม่ได้'), 'err'); return; }
    S.dep.cam = 'counting'; S.dep.capN = 3; S.dep.capAt = Date.now(); C.render();
    var tick = function () {
      g();
      if (S.dep.cam !== 'counting') return;
      var left = 2700 - (Date.now() - (S.dep.capAt || Date.now()));
      if (left <= 0) { S.dep.cam = 'captured'; S.dep.capN = 1; C.render(); return; }
      S.dep.capN = Math.max(1, Math.ceil(left / 900));
      C.render();
      window.setTimeout(tick, Math.min(900, left));
    };
    window.setTimeout(tick, 900);
  };
  acts['cam-retake'] = function () { g(); S.dep.cam = 'idle'; C.render(); };
  acts['cam-use'] = function () {
    g();
    S.dep.ai = 'pending'; S.dep.aiT = false; C.go('06');
  };
  acts['ai-retry'] = function () {
    g(); S.dep.ai = 'pending'; S.dep.aiT = false; C.render();
    if (window.LocklyFlow) window.LocklyFlow('06');
  };
  acts['ai-retake'] = function () { g(); S.dep.cam = 'idle'; S.dep.ai = 'pending'; C.go('05'); };
  acts['ai-continue'] = function () { g(); S.dep.ack = 'wait'; S.dep.ackT = false; C.go('07'); };
  acts['dep-back-inspect'] = function () { C.go('06'); };
  acts['dep-back-unlock'] = function () { C.go('07'); };

  acts['unlock-send'] = function () {
    g();
    S.dep.ack = 'wait'; S.dep.ackT = true; C.render();
    window.setTimeout(function () {
      g();
      S.dep.ack = S.demo.ack === 'ok' ? 'ok' : (S.demo.ack === 'fail' ? 'fail' : 'timeout');
      C.render();
    }, 1100);
  };
  acts['unlock-placed'] = function () { g(); C.go('08'); };

  acts['w-remeasure'] = function () { C.toast(L('Reading refreshed', 'อัปเดตค่าแล้ว')); C.render(); };
  acts['w-confirm'] = function () {
    g();
    var w = weightInfo();
    if (!w.ok) { C.toast(w.note, 'err'); return; }
    C.go('09');
  };
  acts['review-remeasure'] = function () { C.go('08'); };
  acts['review-next'] = function () { g(); S.dep.pin = ''; S.dep.pin2 = ''; S.dep.pinStage = 1; S.dep.pinErr = ''; C.go('10'); };
  acts['dep-back-review'] = function () { C.go('09'); };

  acts['pin-key'] = function (val) {
    g();
    var stage = S.dep.pinStage || 1;
    var key = stage === 2 ? 'pin2' : 'pin';
    if (val === 'del') S.dep[key] = S.dep[key].slice(0, -1);
    else if (val === 'clear') S.dep[key] = '';
    else if (S.dep[key].length < C.CFG.pinLen) S.dep[key] += val;
    S.dep.pinErr = '';
    C.render();
  };
  acts['pin-next'] = function () {
    g();
    if ((S.dep.pinStage || 1) === 1) {
      if (S.dep.pin.length !== C.CFG.pinLen) return;
      S.dep.pinStage = 2; S.dep.pinErr = ''; C.render(); return;
    }
    if (S.dep.pin2.length !== C.CFG.pinLen) return;
    if (S.dep.pin !== S.dep.pin2) {
      S.dep.pinErr = L('PINs do not match — enter again', 'PIN ไม่ตรงกัน — กรุณาใส่อีกครั้ง');
      S.dep.pin2 = ''; C.render(); return;
    }
    S.dep.pinErr = ''; C.toast(L('PIN configured (verifier stored)', 'ตั้งค่า PIN แล้ว (เก็บข้อมูลตรวจสอบ)')); C.go('11');
  };
  acts['dep-back-pin'] = function () { g(); S.dep.pinStage = 1; S.dep.pin2 = ''; C.go('10'); };

  acts['secure-confirm'] = function () {
    g();
    S.dep.lockAck = 'wait'; C.render();
    window.setTimeout(function () {
      g();
      var ok = S.demo.ack === 'ok';
      S.dep.lockAck = ok ? 'ok' : (S.demo.ack === 'fail' ? 'fail' : 'timeout');
      if (ok) activateDeposit();
      C.render();
    }, 1400);
  };
  function activateDeposit() {
    g();
    var pin = S.dep.pin;
    var w = weightInfo();
    var now = C.vnow();
    var fee = C.feeFor(w.val || 4, 0.01);
    var id = 'LK-000' + (130 + S.db.tx.filter(function (t) { return t.id.indexOf('LK-00013') === 0; }).length);
    var tx = {
      id: id, locker: '01', item: 'backpack', weight: w.val || 4,
      depositedAt: now, retrievedAt: null, billingEnd: null,
      fee: { base: fee.base, rate: fee.rate, kg: fee.kg, hours: 0, total: fee.total },
      storage: 'active', payment: 'unpaid', paidAt: null,
      inspection: 'approved', claim: 'unclaimed', access: 'unclaimed',
      pickup: 'PK' + id.slice(3) + '7f', claimTok: 'CL' + id.slice(3) + 'a2',
      pin: pin, recoveryCode: null, day: 0, events: null, note: null
    };
    S.db.tx.unshift(tx);
    S.db.lockers['01'] = { id: '01', installed: true, status: 'occupied', activeTx: id };
    S.db.inspections.unshift({ id: 'IN-0913', tx: id, at: now, result: 'approved', label: { en: 'Backpack', th: 'เป้' }, conf: 0.94, ms: 1760 });
    S.demo.claim = 'waiting';
    S.demo.pay = 'unpaid';
    S.dep.doneId = id;
  }
  acts['secure-next'] = function () { C.go('12'); };
  acts['claim-open'] = function () { window.location.href = 'mobile.html#s=26'; };
  acts['claim-expire'] = function () { g(); S.demo.claim = 'expired'; C.render(); };
  acts['claim-done'] = function () {
    g(); resetDep(); S.demo.claim = 'claimed';
    var tx = C.activeTx(); if (tx) tx.claim = 'claimed';
    C.toast(L('Welcome back — storage is in My Storage', 'ยินดีต้อนรับ — การฝากอยู่ในรายการของฉัน'));
    C.go('01');
  };

  /* kiosk modals */
  modals['help'] = function () {
    function sec(icon, title, body) {
      return '<div class="help-sec"><div class="od-row help-sec-head">' + I(icon) +
        '<span class="strong">' + esc(title) + '</span></div>' + body + '</div>';
    }
    function steps(list) {
      return '<ol class="help-steps">' + list.map(function (t, i) {
        return '<li><span class="st-n">' + (i + 1) + '</span><span>' + esc(t) + '</span></li>';
      }).join('') + '</ol>';
    }
    function p(t) { return '<p class="small">' + esc(t) + '</p>'; }
    var faq = [
      [L('Do I need an account?', 'ต้องสมัครบัญชีไหม?'),
        L('No. Ordinary users have no account — you claim ownership from the kiosk QR on your phone.', 'ไม่ต้อง ผู้ใช้ทั่วไปไม่มีบัญชี — รับสิทธิ์ความเป็นเจ้าของจาก QR ที่ตู้ บนโทรศัพท์ของคุณ')],
      [L('Is the payment real?', 'ชำระเงินจริงไหม?'),
        L('No. Every payment in this prototype is simulated — no real money moves and there is no bank app.', 'ไม่จริง การชำระเงินทั้งหมดในต้นแบบเป็นการจำลอง — ไม่มีเงินจริงและไม่ใช่แอปธนาคาร')],
      [L('What if the locker will not open?', 'หากตู้เปิดไม่ได้?'),
        L('Stay on screen and follow the guided recovery — do not force the door. The attendant can assist (fixture).', 'อยู่หน้าจอและทำตามขั้นตอนกู้คืน — อย่าฝืนประตู เจ้าหน้าที่ช่วยได้ (ข้อมูลจำลอง)')],
      [L('Where is my PIN stored?', 'PIN เก็บไว้ที่ไหน?'),
        L('Only a protected verifier is stored server-side. Your PIN never appears in QR codes, links, receipts or logs.', 'เก็บเฉพาะข้อมูลตรวจสอบที่ป้องกันบนเซิร์ฟเวอร์ PIN ไม่ปรากฏใน QR ลิงก์ ใบเสร็จ หรือบันทึก')]
    ];
    return U.modal('m-help', L('Help & how to use', 'วิธีใช้งานและช่วยเหลือ'), [
      sec('package', L('How to deposit', 'วิธีฝากสิ่งของ'),
        steps([
          L('Tap Deposit on the main menu.', 'แตะ ฝากสิ่งของ ที่เมนูหลัก'),
          L('Choose Locker 01 and confirm.', 'เลือกตู้ 01 แล้วยืนยัน'),
          L('Read the item guidelines and tick the checkbox.', 'อ่านข้อกำหนดสิ่งของแล้วทำเครื่องหมาย'),
          L('Photograph the item — center it in the frame.', 'ถ่ายภาพสิ่งของ — วางให้อยู่กลางกรอบ'),
          L('Wait for the AI inspection to finish.', 'รอการตรวจสอบด้วย AI เสร็จสิ้น'),
          L('Open the locker when it unlocks and place the item inside.', 'เมื่อตู้ปลดล็อก ให้เปิดและวางสิ่งของด้านใน'),
          L('Confirm the stable weight, review the price, and set a 6-digit PIN.', 'ยืนยันน้ำหนักคงที่ ทวนราคา แล้วตั้ง PIN 6 หลัก'),
          L('Close the door manually and confirm to secure the locker.', 'ปิดประตูด้วยตนเองแล้วยืนยันเพื่อล็อกตู้')
        ])),
      sec('scan', L('How to retrieve', 'วิธีรับสิ่งของคืน'),
        steps([
          L('Tap Retrieve on the main menu.', 'แตะ รับสิ่งของคืน ที่เมนูหลัก'),
          L('Show your pickup QR from My Storage to the scanner.', 'แสดง QR รับของจากหน้ารายการของฉันที่สแกนเนอร์'),
          L('Enter your 6-digit pickup PIN.', 'ใส่ PIN รับของ 6 หลัก'),
          L('Pay the simulated fee — scan the payment QR with your phone camera.', 'ชำระค่าบริการจำลอง — สแกน QR ชำระเงินด้วยกล้องโทรศัพท์'),
          L('Open the locker and take your item out.', 'เปตู้แล้วนำสิ่งของออก'),
          L('Close the door and confirm to finish — your receipt is saved to History.', 'ปิดประตูแล้วยืนยันเพื่อจบ — ใบเสร็จถูกบันทึกในประวัติ')
        ])),
      sec('shield', L('Claim ownership on your phone', 'รับสิทธิ์ความเป็นเจ้าของบนมือถือ'),
        p(L('After a deposit the kiosk shows a one-time claim QR. Open it with your phone camera to become the owner — no account needed. Your private recovery code appears once on your phone; save it somewhere secure.', 'หลังฝากสำเร็จ ตู้จะแสดง QR รับสิทธิ์ครั้งเดียว เปิดด้วยกล้องโทรศัพท์เพื่อเป็นเจ้าของ — ไม่ต้องสมัครบัญชี รหัสกู้คืนส่วนตัวแสดงครั้งเดียวบนโทรศัพท์ บันทึกไว้ในที่ปลอดภัย'))),
      sec('qrcode', L('Pickup QR and PIN', 'QR รับของและ PIN'),
        p(L('Show Pickup QR in the app is your ticket at the kiosk. The QR alone never unlocks — you also enter your separate 6-digit PIN. The QR refreshes for safety; an already-accepted session stays valid.', 'แสดง QR รับของในแอปคือตั๋วของคุณที่ตู้ QR อย่างเดียวไม่ปลดล็อก — ต้องใส่ PIN 6 หลักของคุณด้วย QR รีเฟรชเพื่อความปลอดภัย เซสชันที่รับไว้แล้วยังใช้ได้'))),
      sec('share', L('Share storage access', 'แชร์สิทธิ์การฝาก'),
        p(L('From Storage Details you can create a share link with a nickname and revoke it any time. Send your PIN separately — links and QR codes never contain the PIN. Shared friends can view, pay and retrieve, but cannot manage ownership.', 'จากหน้ารายละเอียดการฝาก สร้างลิงก์แชร์พร้อมชื่อเล่นและเพิกถอนได้ทุกเมื่อ ส่ง PIN แยกต่างหาก — ลิงก์และ QR ไม่เคยมี PIN เพื่อนที่แชร์ดู ชำระ และรับของได้ แต่จัดการความเป็นเจ้าของไม่ได้'))),
      sec('card', L('How simulated payment works', 'การชำระเงินจำลองทำงานอย่างไร'),
        p(L('At retrieval the kiosk shows a payment QR that opens Lockly mock checkout on your phone. Confirm once — the amount and billing end freeze, and you are never charged twice. This is not PromptPay or a bank transfer.', 'ขณะรับคืน ตู้แสดง QR ชำระเงินที่เปิดหน้าชำระเงินจำลองบนโทรศัพท์ ยืนยันครั้งเดียว — จำนวนเงินและเวลาสิ้นสุดค่าบริการถูกกำหนด และไม่เรียกเก็บซ้ำ ไม่ใช่ PromptPay หรือการโอนธนาคาร'))),
      sec('life', L('If you lose access', 'หากทำสิทธิ์การเข้าถึงหาย'),
        p(L('Use Recover access: enter your recovery code, transfer from a trusted device, or request assisted recovery with independent evidence reviewed by an administrator. A storage ID or item photo alone never proves ownership.', 'ใช้ กู้คืนสิทธิ์: ใส่รหัสกู้คืน โอนจากอุปกรณ์เชื่อถือ หรือขอการกู้คืนแบบช่วยเหลือพร้อมหลักฐานอิสระที่แอดมินตรวจสอบ เลขที่การฝากหรือรูปสิ่งของอย่างเดียวไม่พิสูจน์ความเป็นเจ้าของ'))),
      sec('alert', L('If something is unavailable', 'หากอุปกรณ์ใช้ไม่ได้'),
        '<ul class="help-list">' + [
          L('Camera unavailable → retry, or ask for help; inspection cannot start without a photo.', 'กล้องใช้ไม่ได้ → ลองใหม่ หรือขอความช่วยเหลือ เริ่มตรวจสอบไม่ได้หากไม่มีรูป'),
          L('QR scanner issue → rescan, or use a fresh pickup QR from your phone.', 'สแกนเนอร์มีปัญหา → สแกนใหม่ หรือใช้ QR รับของใหม่จากโทรศัพท์'),
          L('Locker or network offline → the flow pauses safely; records are preserved; never retry by forcing the door.', 'ตู้หรือเครือข่ายออฟไลน์ → ขั้นตอนหยุดอย่างปลอดภัย บันทึกยังอยู่ อย่าฝืนประตูเพื่อลองใหม่')
        ].map(function (t) { return '<li>' + I('chevR') + ' ' + esc(t) + '</li>'; }).join('') + '</ul>'),
      sec('x', L('Prohibited items', 'สิ่งของต้องห้าม'),
        p(L('No flammables, hazardous chemicals, weapons, illegal drugs, live animals, or other illegal items. AI screening checks the captured image only — it cannot guarantee full contents.', 'ห้ามวัตถุไวไฟ สารอันตราย อาวุธ ยาเสพติด สัตว์มีชีวิต หรือสิ่งผิดกฎหมายอื่น การตรวจสอบด้วย AI ดูเฉพาะรูปที่ถ่าย — ไม่รับประกันเนื้อหาทั้งหมด'))),
      '<div class="faq"><div class="caps">' + esc(L('FAQ', 'คำถามที่พบบ่อย')) + '</div>' +
      faq.map(function (f, i) {
        return '<details class="faq-item"' + (i === 0 ? ' open' : '') + '><summary>' + esc(f[0]) + '</summary><p class="small">' + esc(f[1]) + '</p></details>';
      }).join('') + '</div>' +
      U.banner({ kind: 'info', title: L('Need help?', 'ต้องการความช่วยเหลือ?'), text: esc(L('Station attendant on duty (project fixture). No real support phone number is configured.', 'เจ้าหน้าที่สถานีประจำ (ข้อมูลจำลองโปรเจกต์) ไม่มีหมายเลขซัพพอร์ตจริงตั้งค่าไว้')) })
      ].join(''),
      U.btn({ label: L('Got it — close', 'เข้าใจแล้ว — ปิด'), act: 'modal-close', variant: 'primary', block: true }));
  };
  modals['price'] = function () {
    var c = C.cfg();
    var base = Number(c.base) || 10;
    var rate = Number(c.rate) || 5;
    var maxKg = Number(c.maxKg) || 5;
    var ex = C.feeFor(2, 3); /* prototype example: 2 kg × 3 h */
    return U.modal('m-price', L('Pricing information', 'ข้อมูลค่าบริการ'),
      '<div class="od-row price-hero">' + I('card') +
      '<div><div class="strong">' + esc(L('Simple, transparent storage pricing', 'ค่าจัดเก็บโปร่งใส เข้าใจง่าย')) + '</div>' +
      '<div class="small muted">' + esc(L('Prototype configuration — not final operational pricing', 'ค่าตั้งค่าต้นแบบ — ไม่ใช่ราคาปฏิบัติการจริง')) + '</div></div></div>' +
      '<div class="grid-3 price-stats">' +
      '<div class="kpi"><div class="kpi-label">' + esc(L('Base fee', 'ค่าฐาน')) + '</div><div class="kpi-val num">' + esc(C.fmtMoney(base)) + '</div><div class="kpi-sub">' + esc(L('per deposit', 'ต่อครั้ง')) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">' + esc(L('Storage rate', 'อัตราจัดเก็บ')) + '</div><div class="kpi-val num">' + esc(C.fmtMoney(rate)) + '</div><div class="kpi-sub">' + esc(L('per kg per hour', 'ต่อกก. ต่อชั่วโมง')) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">' + esc(L('Max weight', 'น้ำหนักสูงสุด')) + '</div><div class="kpi-val num">' + esc(C.fmtKg(maxKg)) + '</div><div class="kpi-sub">' + esc(L('per locker', 'ต่อตู้')) + '</div></div>' +
      '</div>' +
      '<div class="card card-tight price-formula">' +
      '<div class="caps">' + esc(L('Pricing formula', 'สูตรค่าบริการ')) + '</div>' +
      '<div class="formula num">' + esc(L('total = base + weight (kg) × hours × rate', 'รวม = ค่าฐาน + น้ำหนัก (กก.) × ชั่วโมง × อัตรา')) + '</div>' +
      '<div class="small num">' + esc(L('Example: 2 kg stored 3 hours → 10 + 2 × 3 × 5 = ', 'ตัวอย่าง: เก็บ 2 กก. 3 ชั่วโมง → 10 + 2 × 3 × 5 = ')) + '<strong>' + esc(C.fmtMoney(ex.total)) + '</strong></div>' +
      '</div>' +
      U.kv([
        [L('Billing starts', 'เริ่มคิดค่า'), esc(L('after the deposit is secured successfully', 'หลังฝากสำเร็จและปิดล็อกแล้ว'))],
        [L('Billing ends', 'สิ้นสุดคิดค่า'), esc(L('when simulated payment is confirmed (frozen quote)', 'เมื่อการชำระจำลองยืนยัน (ใบเสนอราคาคงที่)'))],
        [L('When you pay', 'ชำระเมื่อไหร่'), esc(L('during retrieval, at the kiosk — before unlock', 'ระหว่างรับคืน ที่ตู้ — ก่อนปลดล็อก'))],
        [L('Receipt', 'ใบเสร็จ'), esc(L('saved to your History after retrieval', 'บันทึกในประวัติหลังรับคืนแล้ว'))]
      ]) +
      U.banner({ kind: 'warn', title: L('Simulated payment — no real money', 'ชำระเงินจำลอง — ไม่มีเงินจริง'), text: esc(L('These are prototype values for demonstration only. Final pricing and hardware limits are not approved.', 'ค่าเหล่านี้เป็นค่าต้นแบบเพื่อการสาธิตเท่านั้น ราคาและขีดจำกัดฮาร์ดแวร์จริงยังไม่ผ่านการอนุมัติ')) }),
      U.btn({ label: L('Got it — close', 'เข้าใจแล้ว — ปิด'), act: 'modal-close', variant: 'primary', block: true }));
  };
  modals['dep-cancel'] = function () {
    g();
    var afterUnlock = S.dep.ack === 'ok';
    return U.modal('m-dep-cancel', L('Cancel this deposit?', 'ยกเลิกการฝากนี้หรือไม่'),
      '<p>' + esc(afterUnlock
        ? L('The locker was already opened. Cancelling sends a lock command first — close the door before you continue. If you placed your item inside, do not cancel: ask the attendant for a safe return.', 'ตู้ถูกเปิดแล้ว การยกเลิกจะส่งคำสั่งล็อกก่อน — ปิดประตูก่อนดำเนินการต่อ หากคุณวางสิ่งของไว้ด้านในแล้ว ห้ามยกเลิก: ขอความช่วยเหลือจากเจ้าหน้าที่เพื่อคืนของอย่างปลอดภัย')
        : L('Your selection and photo will be released. Nothing was stored.', 'การเลือกและรูปภาพจะถูกยกเลิก ไม่มีอะไรถูกเก็บไว้')) + '</p>',
      '<div class="btn-row" style="justify-content:flex-end">' +
      U.btn({ label: L('Keep depositing', 'ฝากต่อ'), act: 'modal-close', variant: 'outline' }) +
      U.btn({ label: afterUnlock ? L('Lock & cancel', 'ล็อกและยกเลิก') : L('Cancel', 'ยกเลิก'), act: 'dep-cancel-confirm', variant: 'danger' }) +
      '</div>');
  };

})();
