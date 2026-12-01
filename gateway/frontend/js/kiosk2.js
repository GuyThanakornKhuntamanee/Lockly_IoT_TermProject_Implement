/* Lockly kiosk — retrieval journey (13–19). */
(function () {
  'use strict';
  var C = window.LocklyCore, U = window.LocklyUI, G = window.LocklyG;
  var esc = C.esc, L = C.L, I = G.I, illo = G.illo;
  var S, screens = window.LocklyScreens = window.LocklyScreens || {};
  var modals = window.LocklyModals = window.LocklyModals || {};
  var acts = window.LocklyActs = window.LocklyActs || {};
  function g() { S = C.getState(); return S; }
  var RET_STEPS = ['13', '14', '15', '16', '17', '18', '19'];
  function retIdx(id) { return RET_STEPS.indexOf(id); }
  function retStepper(id) {
    return U.stepper([L('Scan', 'สแกน'), L('PIN', 'รหัส PIN'), L('Billing', 'ค่าบริการ'),
      L('Payment', 'ชำระเงิน'), L('Collect', 'นำของออก'), L('Return', 'คืนตู้'), L('Receipt', 'ใบเสร็จ')], retIdx(id));
  }
  function rateLimited() { return S.ret.rateUntil && C.vnow() < S.ret.rateUntil; }

  /* ============ 13 Scan pickup QR ============ */
  screens['13'] = {
    chrome: 'kiosk', title: ['Scan pickup QR', 'สแกน QR รับของ'],
    main: function () {
      g();
      var offline = S.demo.net === 'offline';
      var inv = S.ret.scanState === 'invalid';
      return '<div class="reveal split">' +
        '<div class="od-stack" style="--od-gap:16px">' + retStepper('13') +
        '<div style="max-width:300px">' + illo.phone({}) + '</div>' +
        '<h1 class="h1">' + esc(L('Show your pickup QR', 'แสดง QR รับของของคุณ')) + '</h1>' +
        '<p class="lead">' + esc(L('Open “Show pickup QR” on the Lockly mobile companion and hold it to the scanner.', 'เปิด “แสดง QR รับของ” บนแอปคู่หู Lockly แล้ววางหน้าสแกนเนอร์')) + '</p>' +
        '<div class="pill-row">' +
        '<span class="chip">' + esc(L('Camera scanner', 'สแกนเนอร์กล้อง')) + '</span>' +
        '<span class="chip">' + esc(L('Tokens are opaque & short-lived', 'โทเค็นไม่เปิดเผยและอายุสั้น')) + '</span></div>' +
        '</div>' +
        '<div class="od-stack center" style="--od-gap:16px">' +
        '<div class="cam-frame" style="max-width:520px;width:100%">' +
        ((window.LocklyLive && window.LocklyLive.scanPreview && window.LocklyLive.scanPreview()) || (offline
          ? '<div class="od-stack center" style="position:relative;color:#F8FAFC">' + I('camera') +
            '<div class="strong">' + esc(L('Camera unavailable', 'กล้องใช้งานไม่ได้')) + '</div>' +
            '<div class="small" style="color:#CBD5E1">' + esc(L('Network offline — scanner cannot validate', 'เครือข่ายออฟไลน์ — สแกนไม่สามารถตรวจสอบได้')) + '</div></div>'
          : '<div class="cam-guide"></div><div class="scanline"></div>' +
            '<span class="caption" style="position:absolute;bottom:12px;color:#CBD5E1">' + esc(L('Align the QR inside the frame', 'วาง QR ให้อยู่ในกรอบ')) + '</span>')) +
        '</div>' +
        (inv ? U.banner({ kind: 'danger', title: L('Invalid pickup code', 'โค้ดไม่ถูกต้อง'), text: esc(L('Token is invalid, expired, revoked, or already used. Rescan a fresh QR.', 'โทเค็นไม่ถูกต้อง หมดอายุ ถูกเพิกถอน หรือใช้แล้ว สแกน QR ใหม่')) }) : '') +
        U.protoBar([
          { label: L('Simulate valid scan', 'จำลองสแกนผ่าน'), act: 'ret-scan-ok', variant: 'primary', icon: 'scan' },
          { label: L('Simulate invalid code', 'จำลองโค้ดผิด'), act: 'ret-scan-bad', variant: 'outline', icon: 'x' },
          { label: L('Open pickup pass on phone', 'เปิดบัตร QR บนมือถือ'), act: 'ret-open-pickup', variant: 'outline', icon: 'phone' },
          { label: L('Rescan', 'สแกนใหม่'), act: 'ret-scan-reset', variant: 'outline', icon: 'refresh' }
        ]) +
        '</div></div>';
    },
    footer: function () {
      return '<div class="action-bar">' +
        U.btn({ label: L('Back to start', 'กลับหน้าแรก'), act: 'ret-back-idle', variant: 'ghost', icon: 'chevL' }) +
        '<span class="grow"></span></div>';
    }
  };

  /* ============ 14 Verify pickup PIN ============ */
  screens['14'] = {
    chrome: 'kiosk', title: ['Verify pickup PIN', 'ยืนยันรหัส PIN'],
    main: function () {
      g();
      var tx = C.activeTx();
      var tries = S.ret.pinTries, left = Math.max(0, C.CFG.pinAttempts - tries);
      var limited = rateLimited();
      return '<div class="reveal split split-b">' +
        '<div class="od-stack" style="--od-gap:16px">' + retStepper('14') +
        '<div class="od-row"><span class="chip chip-ok"><span class="dot"></span>' + esc(L('QR verified', 'ยืนยัน QR แล้ว')) + '</span></div>' +
        '<div style="max-width:240px">' + illo.phone({ check: true }) + '</div>' +
        '<div class="card">' + U.kv([
          [L('Scan session', 'เซสชันสแกน'), '<span class="num">' + esc(tx ? tx.id : '—') + '</span>'],
          [L('Locker', 'ตู้'), esc(tx ? tx.locker : '—')]
        ]) + '</div>' +
        '<p class="small">' + esc(L('The QR alone never unlocks. PIN verification is a separate control.', 'QR อย่างเดียวไม่ปลดล็อก การยืนยัน PIN เป็นคนละขั้นตอน')) + '</p>' +
        '</div>' +
        '<div class="card od-stack center" style="--od-gap:18px">' +
        '<div class="caps">' + esc(L('Enter pickup PIN', 'ใส่รหัส PIN รับของ')) + '</div>' +
        U.pinDots(C.CFG.pinLen, S.ret.pin.length, !!S.ret.pinErr) +
        '<div class="pin-mask num">' + (S.ret.pin.length ? '•'.repeat(S.ret.pin.length) : '······') + '</div>' +
        (limited
          ? U.banner({ kind: 'warn', title: L('Too many attempts', 'พยายามมากเกินไป'), text: esc(L('Rate limit active. Wait a moment or rescan.', 'ระบบจำกัดชั่วคราว รอสักครู่หรือสแกนใหม่')) })
          : S.ret.pinErr
            ? '<div class="err" role="alert">' + I('alert') + esc(S.ret.pinErr) + ' — ' + esc(L('attempts left', 'ครั้งที่เหลือ')) + ' <span class="num">' + left + '</span></div>'
            : '<div class="caption">' + esc(L('Attempts remaining: ', 'ครั้งที่เหลือ: ')) + '<span class="num">' + left + '</span></div>') +
        U.keypad('ret-pin-key', { del: true, clear: true }) +
        '</div></div>';
    },
    footer: function () {
      g();
      var ready = S.ret.pin.length === C.CFG.pinLen && !rateLimited();
      return '<div class="action-bar">' +
        U.btn({ label: L('Rescan', 'สแกนใหม่'), act: 'ret-rescan', variant: 'ghost', icon: 'refresh' }) +
        '<span class="grow"></span>' +
        U.btn({ label: L('Verify PIN', 'ยืนยัน PIN'), act: 'ret-pin-verify', variant: 'primary', icon: 'check',
          disabled: !ready, reason: !ready ? (rateLimited() ? L('Rate limited', 'จำกัดจำนวนครั้ง') : L('Enter six digits', 'ใส่ให้ครบ 6 หลัก')) : null }) + '</div>';
    }
  };

  /* ============ 15 Storage summary & billing ============ */
  screens['15'] = {
    chrome: 'kiosk', title: ['Storage summary & billing', 'สรุปการฝากและค่าบริการ'],
    main: function () {
      g();
      var tx = C.activeTx();
      if (!tx) return '<div class="reveal">' + U.empty({ icon: 'inbox', title: L('No storage found', 'ไม่พบการฝาก'), text: L('Scan a valid pickup QR to continue', 'สแกน QR ที่ถูกต้องเพื่อดำเนินการ') }) + '</div>';
      if (!S.ret.quoteAt) S.ret.quoteAt = C.vnow();
      var quoteHours = C.hoursBetween(tx.depositedAt, C.vnow());
      var serverFee = window.LocklyLive && window.LocklyLive.quoteFee ? window.LocklyLive.quoteFee() : null;
      var quoted = serverFee || C.feeFor(tx.weight, quoteHours);
      if (serverFee) tx = Object.assign({}, tx, { weight: serverFee.kg });
      var livePaid = window.LocklyLive && window.LocklyLive.serverPaid ? window.LocklyLive.serverPaid() : null;
      var paid = livePaid != null ? livePaid : (tx.payment === 'paid' || S.demo.pay === 'paid');
      var frozen = serverFee || (tx.billingEnd ? C.feeFor(tx.weight, C.hoursBetween(tx.depositedAt, tx.billingEnd)) : quoted);
      var expMs = S.ret.quoteAt + C.CFG.payTtl - C.vnow();
      return '<div class="reveal split">' +
        '<div class="od-stack" style="--od-gap:16px">' + retStepper('15') +
        '<h1 class="h1">' + esc(L('Your storage', 'การฝากของคุณ')) + '</h1>' +
        U.ticket({ tx: tx, fee: paid ? frozen : quoted, badge: U.st(tx.payment === 'paid' ? 'paid' : 'unpaid') }) +
        '</div>' +
        '<div class="od-stack" style="--od-gap:16px">' +
        '<div class="card od-stack" style="--od-gap:10px">' +
        '<div class="caps">' + esc(L('Invoice (server quote)', 'ใบแจ้งค่าบริการ (ใบเสนอราคาจากเซิร์ฟเวอร์)')) + '</div>' +
        U.kv([
          [L('Base fee', 'ค่าฐาน'), '<span class="num">' + esc(C.fmtMoney(quoted.base)) + '</span>'],
          [L('Duration', 'ระยะเวลา'), '<span class="num" data-live="elapsed">' + esc(C.fmtDur(tx.depositedAt ? C.vnow() - tx.depositedAt : 0)) + '</span>'],
          [L('× Recorded weight', '× น้ำหนักที่บันทึก'), '<span class="num">' + esc(C.fmtKg(tx.weight)) + '</span>'],
          [L('× Rate', '× อัตรา'), '<span class="num">' + esc(C.fmtMoney(quoted.rate) + '/kg/h') + '</span>'],
          [L('Estimated total', 'ประมาณการรวม'), '<span class="strong num" style="font-size:22px">' + esc(C.fmtMoney(paid ? frozen.total : quoted.total)) + '</span>']
        ]) +
        '<div class="small muted">' + esc(L('Rate snapshot is immutable for this storage', 'อัตราที่บันทึกไว้คงที่สำหรับการฝากนี้')) + '</div></div>' +
        (paid ? U.banner({ kind: 'ok', title: L('Already paid — no second charge', 'ชำระแล้ว — ไม่เรียกเก็บซ้ำ'), text: esc(L('Continue straight to collect.', 'ดำเนินการไปขั้นนำของออกได้เลย')) })
          : '<div class="small">' + esc(L('Quote expires in ', 'ใบเสนอราคาหมดอายุใน ')) + '<span class="clock num" data-live="quote" data-at="' + S.ret.quoteAt + '">' + esc(C.fmtCountdown(expMs)) + '</span></div>') +
        U.banner({ kind: 'info', text: esc(L('Estimates are shown until payment freezes amount and billing end.', 'แสดงค่าประมาณจนกว่าการชำระจะกำหนดจำนวนเงินและเวลาสิ้นสุดการคิดค่า')) }) +
        '</div></div>';
    },
    footer: function () {
      g();
      var tx = C.activeTx();
      var livePaid = window.LocklyLive && window.LocklyLive.serverPaid ? window.LocklyLive.serverPaid() : null;
      var paid = tx && (livePaid != null ? livePaid : (tx.payment === 'paid' || S.demo.pay === 'paid'));
      return '<div class="action-bar">' +
        U.btn({ label: L('Back', 'กลับ'), act: 'ret-back-pin', variant: 'ghost', icon: 'chevL' }) +
        '<span class="grow"></span>' +
        (paid
          ? U.btn({ label: L('Continue to collect', 'ดำเนินการนำของออก'), act: 'ret-to-collect', variant: 'primary', icon: 'arrowR' })
          : U.btn({ label: L('Pay simulated amount', 'ชำระเงินจำลอง'), act: 'ret-to-pay', variant: 'primary', icon: 'card' })) + '</div>';
    }
  };

  /* ============ 16 Simulated payment QR ============ */
  screens['16'] = {
    chrome: 'kiosk', title: ['Simulated payment QR', 'QR ชำระเงินจำลอง'],
    main: function () {
      g();
      var tx = C.activeTx();
      if (!tx) return '<div class="reveal">' + U.empty({ icon: 'inbox', title: L('Nothing to pay', 'ไม่มีรายการให้ชำระ') }) + '</div>';
      var pay = tx.payment === 'paid' ? 'paid' : S.demo.pay;
      if (!S.ret.quoteAt) S.ret.quoteAt = C.vnow();
      var hours = C.hoursBetween(tx.depositedAt, tx.billingEnd || C.vnow());
      var quoted = (window.LocklyLive && window.LocklyLive.quoteFee && window.LocklyLive.quoteFee()) ||
        (tx.payment === 'paid' && tx.fee ? tx.fee : C.feeFor(tx.weight, hours));
      // Live: the gateway's checkout URL; the prototype URL is not a real page.
      var url = (window.LocklyLive && window.LocklyLive.active && window.LocklyLive.checkoutUrl && window.LocklyLive.checkoutUrl()) ||
        'https://lockly.demo/pay/PS-' + tx.id.slice(3);
      var left = S.ret.quoteAt + C.CFG.payTtl - C.vnow();
      if (pay === 'paid' && S.ret.paidAdv !== true) {
        S.ret.paidAdv = true;
        window.setTimeout(function () { g(); if (S.screen === '16') C.go('17'); }, 1100);
      }
      return '<div class="reveal split">' +
        '<div class="od-stack" style="--od-gap:16px">' + retStepper('16') +
        '<div class="card od-stack" style="--od-gap:12px">' +
        '<div class="od-row" style="justify-content:space-between">' + illo.phone({}) +
        '<div style="text-align:right"><div class="caps">' + esc(L('Amount due', 'ยอดชำระ')) + '</div>' +
        '<div class="h1 num" style="color:var(--brand-ink)">' + esc(C.fmtMoney(quoted.total)) + '</div></div></div>' +
        U.kv([[L('Session', 'เซสชัน'), '<span class="num">PS-' + esc(tx.id.slice(3)) + '</span>'],
          [L('Expires', 'หมดอายุ'), '<span class="num" data-live="quote" data-at="' + S.ret.quoteAt + '">' + esc(C.fmtCountdown(left)) + '</span>']]) +
        '</div>' +
        U.banner({ kind: 'warn', title: L('Simulated payment — no real money', 'ชำระเงินจำลอง — ไม่มีเงินจริง'), text: esc(L('Scan with an ordinary phone camera — this is not a banking app or PromptPay.', 'สแกนด้วยกล้องโทรศัพท์ทั่วไป — ไม่ใช่แอปธนาคารหรือ PromptPay')) }) +
        (window.location.protocol === 'file:'
          ? U.banner({ kind: 'info', title: L('Opened directly from a file', 'เปิดจากไฟล์โดยตรง'), text: esc(L('Serve all three entries from one local server so the kiosk and phone share payment state — or simply use “Return to kiosk” after paying.', 'เสิร์ฟทั้งสามหน้าจากเซิร์ฟเวอร์ท้องถิ่นที่เดียวกัน เพื่อให้ตู้และโทรศัพท์แชร์สถานะชำระเงิน — หรือใช้ปุ่ม “กลับไปที่ตู้” หลังชำระเงิน')) }) : '') +
        '</div>' +
        '<div class="card od-stack center" style="--od-gap:16px">' +
        '<div class="caps">' + esc(L('Scan to open mock checkout', 'สแกนเพื่อเปิดหน้าชำระเงินจำลอง')) + '</div>' +
        (pay === 'paid'
          ? '<div class="success-check">' + I('check') + '</div>' +
            '<div class="strong">' + esc(L('Payment confirmed by backend', 'ระบบยืนยันการชำระแล้ว')) + '</div>' +
            '<div class="small">' + esc(L('Amount and billing end are now frozen.', 'จำนวนเงินและเวลาสิ้นสุดการคิดค่าถูกกำหนดแล้ว')) + '</div>'
          : pay === 'failed'
            ? U.banner({ kind: 'danger', title: L('Payment failed', 'การชำระล้มเหลว'), text: esc(L('Check the authoritative unpaid state and retry or create a new quote.', 'ตรวจสอบสถานะค้างชำระ ลองใหม่หรือขอใบเสนอราคาใหม่')) })
            : pay === 'expired'
              ? U.banner({ kind: 'warn', title: L('Quote expired', 'ใบเสนอราคาหมดอายุ'), text: esc(L('A new quote must be issued — never assume payment.', 'ต้องขอใบเสนอราคาใหม่ — ห้ามสันนิษฐานว่าชำระแล้ว')) })
              : pay === 'verifying'
                ? '<div class="od-row" style="justify-content:center">' + U.progressLine() + '<span class="small">' + esc(L('Verifying with backend…', 'กำลังตรวจสอบกับเซิร์ฟเวอร์…')) + '</span></div>'
                : '<div class="qr-frame">' + window.LocklyQR.svg(url, { label: L('Payment QR', 'QR ชำระเงิน') }) + '</div>' +
                  '<div class="small num">' + esc(C.fmtMoney(quoted.total)) + '</div>') +
        (pay === 'paid'
          ? '<div class="btn-row" style="justify-content:center">' +
            U.btn({ label: L('Continue to collect', 'ดำเนินการนำของออก'), act: 'ret-pay-done', variant: 'primary', size: 'lg', icon: 'arrowR' }) + '</div>'
          : pay === 'verifying'
            ? ''
            : pay === 'failed' || pay === 'expired'
              ? '<div class="btn-row" style="justify-content:center;flex-wrap:wrap">' +
                U.btn({ label: L('Get new quote', 'ขอใบเสนอราคาใหม่'), act: 'ret-pay-retry', variant: 'primary', icon: 'refresh' }) +
                U.btn({ label: L("I've completed payment — check status", 'ฉันชำระเงินแล้ว — ตรวจสอบสถานะ'), act: 'ret-pay-check', variant: 'outline', icon: 'check' }) + '</div>'
              : '<div class="btn-row" style="justify-content:center;flex-wrap:wrap">' +
                U.btn({ label: L("I've completed payment — check status", 'ฉันชำระเงินแล้ว — ตรวจสอบสถานะ'), act: 'ret-pay-check', variant: 'outline', icon: 'check' }) + '</div>' +
                U.protoBar([
                  { label: L('Simulate failure', 'จำลองล้มเหลว'), act: 'ret-pay-fail', variant: 'outline' },
                  { label: L('Simulate expiry', 'จำลองหมดอายุ'), act: 'ret-pay-expire', variant: 'outline' }
                ])) +
        '</div></div>';
    },
    footer: function () {
      return '<div class="action-bar">' +
        U.btn({ label: L('Back', 'กลับ'), act: 'ret-back-billing', variant: 'ghost', icon: 'chevL' }) +
        '<span class="grow"></span></div>';
    }
  };

  /* ============ 17 Unlock & collect ============ */
  screens['17'] = {
    chrome: 'kiosk', title: ['Unlock & collect', 'ปลดล็อกและนำของออก'],
    main: function () {
      g();
      var tx = C.activeTx();
      var ack = S.ret.unlock;
      var removal = S.ret.removal;
      var paidFail = S.demo.paidUnlockFail && (ack === 'fail' || ack === 'timeout');
      return '<div class="reveal split split-b">' +
        '<div class="od-stack" style="--od-gap:16px">' + retStepper('17') +
        '<div class="twin-stage"><div class="glow"></div>' + illo.hero({ door: ack === 'ok' ? 'open' : 'closed' }) + '</div>' +
        '<div class="pill-row" style="justify-content:center">' +
        '<span class="chip chip-ok"><span class="dot"></span>' + esc(L('Payment confirmed', 'ยืนยันการชำระแล้ว')) + '</span>' +
        (ack === 'ok' ? '<span class="chip chip-info"><span class="dot"></span>' + esc(L('Unlock acknowledged', 'ยืนยันปลดล็อกแล้ว')) + '</span>' : '') +
        '</div></div>' +
        '<div class="od-stack" style="--od-gap:16px">' +
        '<h1 class="h1">' + esc(L('Collect your item', 'นำสิ่งของของคุณออก')) + '</h1>' +
        '<div class="steps">' +
        '<div class="step-row is-done"><span class="st-n">✓</span><div><div class="st-title">' + esc(L('Payment verified', 'ชำระเงินแล้ว')) + '</div>' +
        '<div class="st-sub">' + esc(L('Billed time frozen at payment', 'เวลาคิดค่าคงที่ ณ ตอนชำระ')) + '</div></div></div>' +
        '<div class="step-row ' + (ack === 'ok' ? 'is-done' : ack === 'wait' ? 'is-current' : '') + '"><span class="st-n">' + (ack === 'ok' ? '✓' : '2') + '</span>' +
        '<div><div class="st-title">' + esc(L('Unlock command', 'คำสั่งปลดล็อก')) + '</div>' +
        '<div class="st-sub">' + esc(ack === 'ok' ? 'Acknowledged — ' + L('not a measured door state', 'ไม่ใช่ตำแหน่งประตูที่วัดได้')
          : ack === 'wait' ? L('Requesting…', 'กำลังขอ…') : L('Failed — reconcile before retry', 'ล้มเหลว — ตรวจสอบก่อนลองใหม่')) + '</div></div></div>' +
        '<div class="step-row ' + (removal === 'removed' ? 'is-done' : removal === 'partial' ? 'is-current' : ack === 'ok' ? 'is-current' : '') + '"><span class="st-n">' + (removal === 'removed' ? '✓' : '3') + '</span>' +
        '<div><div class="st-title">' + esc(L('Remove the item (manual)', 'นำสิ่งของออก (ด้วยตนเอง)')) + '</div>' +
        '<div class="st-sub">' + (removal === 'none' ? esc(L('Load cell at tare + internal ultrasonic empty, stable window', 'เซลล์โหลดที่ค่าเปล่า + อัลตราโซนิกภายในว่าง หน้าต่างคงที่'))
          : removal === 'partial' ? esc(L('Item partially out — keep going', 'นำออกบางส่วน — ดำเนินการต่อ'))
          : esc(L('Empty & stable — removal confirmed', 'ว่างและคงที่ — ยืนยันการนำออก'))) + '</div></div></div></div>' +
        (paidFail ? U.banner({ kind: 'warn', title: L('Payment preserved — unlock failed', 'เก็บหลักฐานชำระไว้ — ปลดล็อกไม่สำเร็จ'), text: esc(L('You will not be charged again. Retry unlock after reconciliation.', 'คุณจะไม่ถูกคิดเงินซ้ำ ลองปลดล็อกใหม่หลังตรวจสอบสถานะ')) }) : '') +
        (ack === 'fail' || ack === 'timeout' ? U.banner({ kind: 'danger', title: L('Unlock failed', 'ปลดล็อกไม่สำเร็จ'), text: esc(L('Stay paid. Safe retry only after command and device state reconcile.', 'สถานะชำระคงอยู่ ลองใหม่ได้อย่างปลอดภัยเมื่อสถานะตรงกัน')) }) : '') +
        (removal === 'partial' ? U.banner({ kind: 'info', text: esc(L('Partial removal detected — do not close the door yet.', 'ตรวจพบนำออกบางส่วน — ยังปิดประตูไม่ได้')) }) : '') +
        (window.LocklyLive && window.LocklyLive.active && ack === 'ok'
          ? U.banner({ kind: S.ret.secErr ? 'danger' : 'info',
              title: S.ret.secErr ? L('Not finished yet', 'ยังไม่เสร็จ') : L('Take your item, then close the door', 'นำของออก แล้วปิดประตู'),
              text: esc(S.ret.secErr || L('Press the button once: the scale checks the locker is empty, then it locks and shows your receipt.',
                'กดปุ่มครั้งเดียว: ระบบจะตรวจน้ำหนักว่าตู้ว่าง แล้วล็อกตู้และแสดงใบเสร็จ')) })
          : '') +
        (!(window.LocklyLive && window.LocklyLive.active) && ack === 'ok' && removal !== 'removed'
          ? U.protoBar([{ label: removal === 'none' ? L('Remove item (simulate sensors)', 'นำของออก (จำลองเซ็นเซอร์)') : L('Item fully out — stable', 'นำออกหมดแล้ว — คงที่'), act: 'ret-remove', variant: 'primary', icon: 'package' }])
          : '') +
        (ack === 'fail' || ack === 'timeout' ? U.protoBar([{ label: L('Reconcile & retry unlock', 'ตรวจสอบและลองปลดล็อกใหม่'), act: 'ret-unlock', variant: 'outline' }]) : '') +
        (ack === 'wait' ? '<div class="od-row">' + U.progressLine() + '<span class="small">' + esc(L('Sending unlock command…', 'กำลังส่งคำสั่งปลดล็อก…')) + '</span></div>' : '') +
        '</div></div>';
    },
    footer: function () {
      g();
      var ack = S.ret.unlock, removal = S.ret.removal;
      if (window.LocklyLive && window.LocklyLive.active && ack === 'ok') {
        var busy = !!S.ret.secBusy;
        return '<div class="action-bar"><span class="grow"></span>' +
          U.btn({ label: busy ? L('Checking & locking…', 'กำลังตรวจสอบและล็อก…') : L('Item out & door closed', 'นำของออกและปิดประตูแล้ว'),
            act: busy ? 'noop' : 'ret-secure', variant: 'primary', size: 'lg', icon: 'lock', loading: busy, disabled: busy }) + '</div>';
      }
      return '<div class="action-bar">' +
        U.btn({ label: L('Back', 'กลับ'), act: 'ret-back-billing', variant: 'ghost', icon: 'chevL', disabled: ack === 'ok', reason: ack === 'ok' ? L('Physical flow started', 'เริ่มขั้นตอนทางกายภาพแล้ว') : null }) +
        '<span class="grow"></span>' +
        (ack === 'wait' ? U.btn({ label: L('Unlocking…', 'กำลังปลดล็อก…'), act: 'noop', variant: 'primary', loading: true, disabled: true })
          : ack === 'ok'
            ? removal === 'removed'
              ? U.btn({ label: L('Item collected — continue', 'นำของออกแล้ว — ต่อไป'), act: 'ret-collected', variant: 'primary', icon: 'arrowR' })
              : U.btn({ label: L('Confirm item out', 'ยืนยันนำของออก'), act: 'ret-remove', variant: 'outline', icon: 'package' })
            : U.btn({ label: L('Request unlock', 'ขอปลดล็อก'), act: 'ret-unlock', variant: 'primary', icon: 'zap' })) +
        '</div>';
    }
  };

  /* ============ 18 Secure & return ============ */
  screens['18'] = {
    chrome: 'kiosk', title: ['Secure & return locker', 'ปิดล็อกคืนตู้'],
    main: function () {
      g();
      var ack = S.ret.lockAck;
      return '<div class="reveal">' +
        U.stepper([L('Payment', 'ชำระเงิน') + ' ✓', L('Collection', 'นำของออก') + ' ✓', L('Return', 'คืนตู้')], 2) +
        '<div class="split split-b" style="margin-top:20px">' +
        '<div class="od-stack" style="--od-gap:16px">' +
        '<div class="twin-stage"><div class="glow"></div>' + illo.hero({ door: 'empty' }) + '</div>' +
        '<div class="pill-row" style="justify-content:center">' +
        '<span class="chip chip-ok"><span class="dot"></span>' + esc(L('Paid', 'ชำระแล้ว')) + '</span>' +
        '<span class="chip chip-ok"><span class="dot"></span>' + esc(L('Item removed', 'นำของออกแล้ว')) + '</span></div></div>' +
        '<div class="od-stack" style="--od-gap:16px">' +
        '<h1 class="h1">' + esc(L('Close the door to finish', 'ปิดประตูเพื่อจบขั้นตอน')) + '</h1>' +
        '<div class="card od-stack" style="--od-gap:10px">' +
        '<label class="check"><input type="checkbox" checked disabled><span>' + I('check') + ' ' + esc(L('Payment recorded (simulated)', 'บันทึกการชำระแล้ว (จำลอง)')) + '</span></label>' +
        '<label class="check"><input type="checkbox" checked disabled><span>' + I('check') + ' ' + esc(L('Near-zero weight & empty ultrasonic', 'น้ำหนักใกล้ศูนย์และอัลตราโซนิกว่าง')) + '</span></label>' +
        '<label class="check"><input type="checkbox" ' + (ack === 'ok' ? 'checked' : '') + ' disabled><span>' + I('check') + ' ' + esc(L('Manual door close confirmed', 'ยืนยันปิดประตูด้วยตนเอง')) + '</span></label></div>' +
        U.banner({ kind: 'info', text: esc(L('Please close the locker door manually, then confirm. Door position is not measured.', 'กรุณาปิดประตูตู้ด้วยตนเองแล้วยืนยัน ไม่มีการวัดตำแหน่งประตู')) }) +
        (ack === 'wait' ? '<div class="od-row">' + U.progressLine() + '<span class="small">' + esc(L('Requesting lock command…', 'กำลังขอคำสั่งล็อก…')) + '</span></div>' : '') +
        (ack === 'ok' ? U.banner({ kind: 'ok', title: L('Transaction complete', 'การทำธุรกรรมเสร็จสิ้น'), text: esc(L('Locker returns to available only after the accepted command outcome. Pickup credentials are revoked.', 'ตู้จะกลับเป็นว่างหลังผลคำสั่งได้รับการยอมรับเท่านั้น เพิกถอนข้อมูลรับของแล้ว')) }) : '') +
        (ack === 'fail' || ack === 'timeout' ? U.banner({ kind: 'danger', title: L('Return not confirmed', 'ยืนยันการคืนตู้ไม่ได้'), text: esc(L('Locker stays unavailable/unknown until reconciled — never auto-available.', 'ตู้ยังใช้ไม่ได้/ไม่ทราบสถานะจนกว่าจะตรวจสอบ — ไม่ทำให้ว่างอัตโนมัติ')) }) : '') +
        (ack !== 'ok' ? U.protoBar([{ label: L('I have closed the door', 'ฉันปิดประตูแล้ว'), act: 'ret-secure', variant: 'primary' }]) : '') +
        '</div></div></div>';
    },
    footer: function () {
      g();
      var ack = S.ret.lockAck;
      if (ack === 'ok') return '<div class="action-bar"><span class="grow"></span>' +
        U.btn({ label: L('View receipt', 'ดูใบเสร็จ'), act: 'ret-finish', variant: 'primary', icon: 'arrowR' }) + '</div>';
      return '<div class="action-bar"><span class="grow"></span>' +
        U.btn({ label: ack === 'wait' ? L('Securing…', 'กำลังปิดล็อก…') : L('Confirm & lock', 'ยืนยันและล็อก'), act: ack === 'wait' ? 'noop' : 'ret-secure', variant: 'primary', icon: 'lock', loading: ack === 'wait', disabled: ack === 'wait' }) + '</div>';
    }
  };

  /* ============ 19 Retrieval successful & receipt ============ */
  screens['19'] = {
    chrome: 'kiosk', title: ['Retrieval successful — receipt', 'รับคืนสำเร็จ — ใบเสร็จ'],
    main: function () {
      g();
      var tx = S.db.tx.find(function (t) { return t.id === S.ret.doneId; }) || S.db.tx.find(function (t) { return t.storage === 'completed'; });
      if (!tx) return '<div class="reveal">' + U.empty({ icon: 'inbox', title: L('No receipt found', 'ไม่พบใบเสร็จ') }) + '</div>';
      if (!S.ret.returnAt) S.ret.returnAt = C.vnow();
      var leftS = Math.max(0, Math.ceil((15000 - (C.vnow() - S.ret.returnAt)) / 1000));
      return '<div class="reveal split">' +
        '<div class="od-stack" style="--od-gap:16px">' +
        '<div class="success-check">' + I('check') + '</div>' +
        '<h1 class="h1">' + esc(L('All done — thank you!', 'เรียบร้อย — ขอบคุณ!')) + '</h1>' +
        '<div style="max-width:280px">' + illo.receipt() + '</div>' +
        '<p class="lead">' + esc(L('Your receipt is also saved in My Storage history on your phone.', 'ใบเสร็จของคุณถูกบันทึกในประวัติรายการของฉันบนโทรศัพท์ด้วย')) + '</p>' +
        '<div class="well card-tight center">' + '<span class="small">' + esc(L('Returning to welcome in', 'กลับหน้าแรกใน')) + ' </span>' +
        '<span class="clock num strong" data-live="return15">' + esc(leftS + 's') + '</span></div>' +
        '</div>' +
        '<div class="od-stack" style="--od-gap:14px">' + U.receiptBody(tx) +
        U.banner({ kind: 'info', text: esc(L('Receipt records simulated payment — not bank transfer evidence.', 'ใบเสร็จบันทึกการชำระแบบจำลอง — ไม่ใช่หลักฐานการโอนเงินจริง')) }) +
        '</div></div>';
    },
    footer: function () {
      return '<div class="action-bar"><span class="grow"></span>' +
        U.btn({ label: L('Finish', 'เสร็จสิ้น'), act: 'ret-end', variant: 'primary', icon: 'check' }) + '</div>';
    }
  };

  /* ---------------- retrieval acts ---------------- */
  function resetRet() {
    g();
    S.ret = { step: '13', scanned: false, pin: '', pinTries: 0, pinErr: '', quoteAt: 0, unlock: 'wait', removal: 'none', doneId: null, lockAck: 'wait', paidAdv: false, scanState: null };
  }
  acts['ret-back-idle'] = function () { resetRet(); C.go('01'); };
  acts['ret-scan-ok'] = function () {
    g();
    if (S.demo.net === 'offline') { S.ret.scanState = 'invalid'; C.render(); return; }
    if (!C.activeTx() && C.locker01().status === 'available') { S.ret.scanState = 'invalid'; C.render(); return; }
    S.ret.scanState = null; S.ret.pin = ''; S.ret.pinErr = ''; S.ret.pinTries = 0;
    C.go('14');
  };
  acts['ret-scan-bad'] = function () { g(); S.ret.scanState = 'invalid'; C.render(); };
  acts['ret-scan-reset'] = function () { g(); S.ret.scanState = null; C.render(); };
  acts['ret-rescan'] = function () { resetRet(); C.go('13'); };
  acts['ret-back-pin'] = function () { g(); C.go('14'); };
  acts['ret-back-billing'] = function () { g(); C.go('15'); };

  acts['ret-pin-key'] = function (val) {
    g();
    if (rateLimited()) return;
    if (val === 'del') S.ret.pin = S.ret.pin.slice(0, -1);
    else if (val === 'clear') S.ret.pin = '';
    else if (S.ret.pin.length < C.CFG.pinLen) S.ret.pin += val;
    S.ret.pinErr = '';
    C.render();
  };
  acts['ret-pin-verify'] = function () {
    g();
    if (rateLimited()) return;
    var tx = C.activeTx();
    var expect = (tx && tx.pin) || '482915';
    if (S.ret.pin === expect) {
      S.ret.pinErr = ''; S.ret.pinTries = 0;
      S.ret.quoteAt = 0;
      C.go('15');
      return;
    }
    S.ret.pinTries++;
    if (S.ret.pinTries >= 3) {
      S.ret.rateUntil = C.vnow() + 30000;
      S.ret.pinErr = L('Rate limited for 30 seconds', 'ถูกจำกัด 30 วินาที');
    } else {
      S.ret.pinErr = L('Incorrect PIN', 'PIN ไม่ถูกต้อง');
    }
    S.ret.pin = '';
    C.render();
  };

  acts['ret-to-pay'] = function () {
    g();
    S.ret.quoteAt = C.vnow(); S.ret.paidAdv = false;
    if (S.demo.pay === 'paid') { C.go('17'); return; }
    C.go('16');
  };
  acts['ret-to-collect'] = function () { g(); S.ret.unlock = 'wait'; S.ret.unT = false; C.go('17'); };
  acts['ret-open-checkout'] = function () { window.location.href = 'mobile.html#s=28'; };
  acts['ret-open-pickup'] = function () { window.location.href = 'mobile.html#s=22'; };
  acts['ret-pay-fail'] = function () { g(); S.demo.pay = 'failed'; C.render(); };
  acts['ret-pay-expire'] = function () { g(); S.demo.pay = 'expired'; C.render(); };
  acts['ret-pay-retry'] = function () {
    g(); S.demo.pay = 'unpaid'; S.ret.quoteAt = C.vnow(); S.ret.paidAdv = false;
    var tx = C.activeTx(); if (tx && tx.payment !== 'paid') tx.payment = 'unpaid';
    C.toast(L('New quote created', 'สร้างใบเสนอราคาใหม่แล้ว')); C.render();
  };
  acts['ret-pay-done'] = function () { g(); S.ret.unlock = 'wait'; S.ret.unT = false; C.go('17'); };
  /* user pressed "I've completed payment" — re-read the shared world and advance if confirmed */
  acts['ret-pay-check'] = function (val) {
    g();
    var fresh = null;
    try { fresh = JSON.parse(window.localStorage.getItem('lockly-proto-v1')); } catch (e) { fresh = null; }
    if (fresh) {
      if (fresh.db) S.db = fresh.db;
      if (fresh.demo) S.demo = fresh.demo;
      if (fresh.ret) S.ret = fresh.ret;
      S.ret.paidAdv = false;
    }
    var tx = C.activeTx();
    var paid = (tx && tx.payment === 'paid') || S.demo.pay === 'paid';
    var verifying = S.demo.pay === 'verifying' || S.demo.pay === 'pending';
    if (paid) {
      S.demo.pay = 'paid';
      if (tx && tx.payment !== 'paid') tx.payment = 'paid';
      S.ret.paidAdv = false;
      /* toast() re-renders: paid branch + confirmation appear together and
         replace any earlier alert */
      C.toast(L('Payment confirmed — continuing to collection', 'ยืนยันการชำระแล้ว — ดำเนินการนำของออก'));
    } else if (verifying) {
      /* mobile confirm is still committing (~1.3 s) — wait, don't cry failure */
      C.toast(val === 'auto'
        ? L('Still verifying — press check again in a moment.', 'ยังตรวจสอบอยู่ — กดตรวจสอบอีกครั้งในอีกสักครู่')
        : L('Payment is still being verified on your phone — checking again in a moment…',
            'การชำระกำลังอยู่ระหว่างตรวจสอบบนโทรศัพท์ — กำลังตรวจสอบอีกครั้งในอีกสักครู่…'));
      if (val !== 'auto') {
        window.setTimeout(function () {
          var s2 = C.getState();
          if (s2.screen === '16') acts['ret-pay-check']('auto');
        }, 1800);
      }
    } else {
      C.toast(L('Payment not confirmed yet — finish on your phone, then check again. Kiosk and phone must open the same local address.',
        'ยังยืนยันการชำระไม่ได้ — ชำระบนโทรศัพท์ให้เสร็จ แล้วตรวจสอบอีกครั้ง ตู้และโทรศัพท์ต้องเปิดจากที่อยู่ท้องถิ่นเดียวกัน'), 'err');
      if (val !== 'auto') {
        /* payment may be committing right now — re-check once before giving up */
        window.setTimeout(function () {
          var s2 = C.getState();
          if (s2.screen === '16') acts['ret-pay-check']('auto');
        }, 1800);
      }
    }
  };

  acts['ret-unlock'] = function () {
    g();
    S.ret.unlock = 'wait'; S.ret.unT = true; C.render();
    window.setTimeout(function () {
      g();
      var fail = S.demo.ack !== 'ok';
      S.ret.unlock = fail ? (S.demo.ack === 'fail' ? 'fail' : 'timeout') : 'ok';
      C.render();
    }, 1200);
  };
  acts['ret-remove'] = function () {
    g();
    if (S.ret.removal === 'none') { S.ret.removal = 'partial'; C.render(); return; }
    S.ret.removal = 'removed'; C.render();
  };
  acts['ret-collected'] = function () { g(); S.ret.lockAck = 'idle'; C.go('18'); };

  acts['ret-secure'] = function () {
    g();
    S.ret.lockAck = 'wait'; C.render();
    window.setTimeout(function () {
      g();
      var ok = S.demo.ack === 'ok';
      S.ret.lockAck = ok ? 'ok' : (S.demo.ack === 'fail' ? 'fail' : 'timeout');
      if (ok) completeRetrieval();
      C.render();
    }, 1500);
  };
  function completeRetrieval() {
    g();
    var tx = C.activeTx();
    if (!tx) return;
    var now = C.vnow();
    tx.storage = 'completed';
    tx.retrievedAt = now;
    if (!tx.billingEnd) tx.billingEnd = now;
    tx.pickup = null;
    tx.access = 'closed';
    S.db.lockers['01'] = { id: '01', installed: true, status: 'available', activeTx: null };
    S.db.grants.forEach(function (gr) { if (gr.storage === tx.id && gr.status === 'active') { gr.status = 'revoked'; gr.revokedAt = now; } });
    S.db.incidents.unshift({
      id: 'INC-0016', severity: 'info', status: 'resolved',
      kind: { en: 'Pickup credentials revoked', th: 'เพิกถอนข้อมูลรับของแล้ว' },
      detail: { en: 'Auto-revoked on completion ' + tx.id, th: 'เพิกถอนอัตโนมัติเมื่อเสร็จสิ้น ' + tx.id },
      at: now, resolvedAt: now, vibration: false
    });
    S.ret.doneId = tx.id;
    S.demo.pay = 'unpaid';
  }
  acts['ret-finish'] = function () {
    g();
    S.ret.returnAt = C.vnow();
    C.go('19');
    window.setTimeout(function () {
      g();
      if (S.screen === '19') { resetRet(); C.go('01'); }
    }, 15000);
  };
  acts['ret-end'] = function () { resetRet(); C.go('01'); };

})();
