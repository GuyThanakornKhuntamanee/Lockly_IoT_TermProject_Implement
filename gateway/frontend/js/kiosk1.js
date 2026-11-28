/* Lockly kiosk â€” entry (01â€“02) and deposit journey (03â€“12). */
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
    return U.stepper([L('Locker', 'à¸•à¸¹à¹‰'), L('Guidelines', 'à¸‚à¹‰à¸­à¸à¸³à¸«à¸™à¸”'), L('Photo', 'à¸£à¸¹à¸›à¸ à¸²à¸ž'),
      L('Inspection', 'à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸š'), L('Deposit', 'à¸à¸²à¸à¸‚à¸­à¸‡'), L('Weight', 'à¸™à¹‰à¸³à¸«à¸™à¸±à¸'),
      L('Review', 'à¸—à¸§à¸™à¸£à¸²à¸¢à¸à¸²à¸£'), L('PIN', 'à¸£à¸«à¸±à¸ª PIN'), L('Secure', 'à¸›à¸´à¸”à¸¥à¹‡à¸­à¸'), L('Claim', 'à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œ')],
      depIdx(id));
  }
  function footer(back, backAct, next, nextAct, extra) {
    return '<div class="action-bar">' +
      (back ? U.btn({ label: back, act: backAct, variant: 'ghost', icon: 'chevL' }) : '<span class="grow"></span>') +
      (extra || '') +
      (next ? U.btn({ label: next.label, act: nextAct, variant: 'primary', icon: next.icon || 'arrowR', disabled: next.disabled, reason: next.reason, loading: next.loading }) : '') +
      '</div>';
  }
  function availInfo() {
    var lk = C.locker01();
    var count = lk.status === 'available' ? 1 : 0;
    return { count: count, lk: lk };
  }

  /* ============ 01 Idle / Attract ============ */
  screens['01'] = {
    chrome: 'kiosk', title: ['Idle / Attract', 'à¸«à¸™à¹‰à¸²à¹à¸£à¸ / à¸”à¸¶à¸‡à¸”à¸¹à¸”'],
    main: function () {
      g();
      var a = availInfo();
      var occupied = a.lk.status !== 'available';
      return '<div class="split split-a reveal">' +
        '<div class="k-hero">' +
        '<div class="caps" style="color:var(--brand-ink)">' + esc(L('Smart storage station', 'à¸ªà¸–à¸²à¸™à¸µà¸ˆà¸±à¸”à¹€à¸à¹‡à¸šà¸­à¸±à¸ˆà¸‰à¸£à¸´à¸¢à¸°')) + '</div>' +
        '<h1 class="h-display">' + esc(L('Smart storage, made simple.', 'à¸—à¸µà¹ˆà¹€à¸à¹‡à¸šà¸‚à¸­à¸‡à¸­à¸±à¸ˆà¸‰à¸£à¸´à¸¢à¸° à¹ƒà¸Šà¹‰à¸‡à¹ˆà¸²à¸¢à¹à¸„à¹ˆà¸ªà¸±à¸¡à¸œà¸±à¸ª')) + '</h1>' +
        '<p class="lead">' + esc(L('Deposit in a minute. Retrieve with a QR and your PIN.', 'à¸à¸²à¸à¸‚à¸­à¸‡à¹„à¸”à¹‰à¹ƒà¸™à¸«à¸™à¸¶à¹ˆà¸‡à¸™à¸²à¸—à¸µ à¸£à¸±à¸šà¸„à¸·à¸™à¸”à¹‰à¸§à¸¢ QR à¹à¸¥à¸° PIN à¸‚à¸­à¸‡à¸„à¸¸à¸“')) + '</p>' +
        '<div class="pill-row">' +
        '<span class="chip chip-lg ' + (occupied ? 'chip-brand' : 'chip-ok') + '"><span class="dot"></span>' +
        esc(occupied ? L('Locker 01 occupied â€” retrieval open', 'à¸•à¸¹à¹‰ 01 à¸¡à¸µà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡ â€” à¹€à¸›à¸´à¸”à¸£à¸±à¸šà¸„à¸·à¸™') : L('1 locker available', 'à¸§à¹ˆà¸²à¸‡ 1 à¸•à¸¹à¹‰')) + '</span>' +
        '<span class="chip chip-lg">' + esc(L('Station 01', 'à¸ªà¸–à¸²à¸™à¸µ 01')) + '</span></div>' +
        U.btn({ label: L('Tap to start', 'à¹à¸•à¸°à¹€à¸žà¸·à¹ˆà¸­à¹€à¸£à¸´à¹ˆà¸¡'), act: 'k-welcome', variant: 'primary', size: 'lg', icon: 'arrowR', cls: 'k-tap-cta' }) +
        '<p class="caption">' + esc(L('or step closer â€” presence is detected automatically (illustrative)', 'à¸«à¸£à¸·à¸­à¹€à¸‚à¹‰à¸²à¹ƒà¸à¸¥à¹‰à¸‚à¸¶à¹‰à¸™ â€” à¸£à¸°à¸šà¸šà¸ˆà¸°à¸•à¸£à¸§à¸ˆà¸ˆà¸±à¸šà¸à¸²à¸£à¹€à¸‚à¹‰à¸²à¹ƒà¸à¸¥à¹‰ (à¹€à¸žà¸·à¹ˆà¸­à¸à¸²à¸£à¸ªà¸²à¸˜à¸´à¸•)')) + '</p>' +
        '</div>' +
        '<div class="k-stage"><div class="illo" style="--od-gap:16px">' + illo.attract() + '</div></div>' +
        '</div>';
    },
    footer: function () {
      g();
      return '<div class="action-bar"><span class="grow"></span>' +
        U.btn({ label: L('Retrieve item', 'à¸£à¸±à¸šà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸„à¸·à¸™'), act: 'k-retrieve', variant: 'outline', icon: 'scan' }) +
        U.btn({ label: L('Help', 'à¸Šà¹ˆà¸§à¸¢à¹€à¸«à¸¥à¸·à¸­'), act: 'k-help', variant: 'ghost', icon: 'help' }) +
        U.btn({ label: L('Pricing', 'à¸„à¹ˆà¸²à¸šà¸£à¸´à¸à¸²à¸£'), act: 'k-price', variant: 'ghost', icon: 'card' }) + '</div>';
    }
  };

  /* ============ 02 Welcome / Main menu ============ */
  screens['02'] = {
    chrome: 'kiosk', title: ['Welcome / Main menu', 'à¸¢à¸´à¸™à¸”à¸µà¸•à¹‰à¸­à¸™à¸£à¸±à¸š / à¹€à¸¡à¸™à¸¹à¸«à¸¥à¸±à¸'],
    main: function () {
      g();
      var a = availInfo();
      var canDep = a.lk.status === 'available';
      var busy = S.dep.step !== '03' || S.ret.step !== '13';
      return '<div class="reveal od-stack" style="--od-gap:24px">' +
        '<div class="od-row" style="justify-content:space-between">' +
        '<div><h1 class="h1">' + esc(L('What would you like to do?', 'à¸„à¸¸à¸“à¸•à¹‰à¸­à¸‡à¸à¸²à¸£à¸—à¸³à¸­à¸°à¹„à¸£')) + '</h1>' +
        '<p class="lead">' + esc(L('Station 01 Â· Locker 01', 'à¸ªà¸–à¸²à¸™à¸µ 01 Â· à¸•à¸¹à¹‰ 01')) + '</p></div>' +
        '<span class="chip chip-lg ' + (canDep ? 'chip-ok' : 'chip-warn') + '"><span class="dot"></span>' +
        esc(canDep ? L('1 locker available', 'à¸§à¹ˆà¸²à¸‡ 1 à¸•à¸¹à¹‰') : L('No locker available', 'à¹„à¸¡à¹ˆà¸¡à¸µà¸•à¸¹à¹‰à¸§à¹ˆà¸²à¸‡')) + '</span></div>' +
        '<div class="action-cards">' +
        '<button type="button" class="action-card is-deposit" data-act="k-deposit" data-fk="ac-dep"' +
        (canDep ? '' : ' disabled aria-disabled="true" title="' + esc(L('No safe available locker', 'à¹„à¸¡à¹ˆà¸¡à¸µà¸•à¸¹à¹‰à¸§à¹ˆà¸²à¸‡à¸—à¸µà¹ˆà¸›à¸¥à¸­à¸”à¸ à¸±à¸¢')) + '"') + '>' +
        '<div class="ac-illo">' + illo.action({ mode: 'deposit' }) + '</div>' +
        '<div class="ac-title">' + esc(L('Deposit item', 'à¸à¸²à¸à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡')) + '</div>' +
        '<div class="ac-sub">' + esc(L('Store an item safely in a minute', 'à¹€à¸à¹‡à¸šà¸‚à¸­à¸‡à¸­à¸¢à¹ˆà¸²à¸‡à¸›à¸¥à¸­à¸”à¸ à¸±à¸¢à¹ƒà¸™à¸«à¸™à¸¶à¹ˆà¸‡à¸™à¸²à¸—à¸µ')) + '</div>' +
        (canDep ? '' : '<span class="chip chip-warn"><span class="dot"></span>' + esc(L('Unavailable now', 'à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸žà¸£à¹‰à¸­à¸¡')) + '</span>') +
        '</button>' +
        '<button type="button" class="action-card is-retrieve" data-act="k-retrieve" data-fk="ac-ret">' +
        '<div class="ac-illo">' + illo.action({ mode: 'retrieve' }) + '</div>' +
        '<div class="ac-title">' + esc(L('Retrieve item', 'à¸£à¸±à¸šà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸„à¸·à¸™')) + '</div>' +
        '<div class="ac-sub">' + esc(L('Show your pickup QR and PIN', 'à¹à¸ªà¸”à¸‡ QR à¸£à¸±à¸šà¸‚à¸­à¸‡à¹à¸¥à¸° PIN à¸‚à¸­à¸‡à¸„à¸¸à¸“')) + '</div>' +
        '</button></div>' +
        '<div class="btn-row" style="justify-content:center">' +
        U.btn({ label: L('Pricing information', 'à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸„à¹ˆà¸²à¸šà¸£à¸´à¸à¸²à¸£'), act: 'k-price', variant: 'ghost', icon: 'card' }) +
        U.btn({ label: L('Help', 'à¸Šà¹ˆà¸§à¸¢à¹€à¸«à¸¥à¸·à¸­'), act: 'k-help', variant: 'ghost', icon: 'help' }) +
        '</div></div>';
    },
    footer: function () {
      g();
      var busy = S.dep.step !== '03' || S.ret.step !== '13';
      return '<div class="action-bar">' +
        (busy ? U.btn({ label: L('Back to start', 'à¸à¸¥à¸±à¸šà¸«à¸™à¹‰à¸²à¹à¸£à¸'), act: 'k-reset-flows', variant: 'ghost', icon: 'chevL' })
          : U.btn({ label: L('Back to start', 'à¸à¸¥à¸±à¸šà¸«à¸™à¹‰à¸²à¹à¸£à¸'), act: 'k-idle', variant: 'ghost', icon: 'chevL' })) +
        '<span class="grow"></span></div>';
    }
  };

  /* ============ 03 Select locker ============ */
  screens['03'] = {
    chrome: 'kiosk', title: ['Select locker', 'à¹€à¸¥à¸·à¸­à¸à¸•à¸¹à¹‰'],
    main: function () {
      g();
      var lk = C.locker01();
      var race = S.dep.race;
      function slot(id, state) {
        var disabled = state !== 'available';
        var label = state === 'available' ? L('Available', 'à¸žà¸£à¹‰à¸­à¸¡à¹ƒà¸Šà¹‰à¸‡à¸²à¸™')
          : state === 'occupied' ? L('Occupied', 'à¸¡à¸µà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡')
          : state === 'maintenance' ? L('Maintenance', 'à¸›à¸´à¸”à¸›à¸£à¸±à¸šà¸›à¸£à¸¸à¸‡')
          : state === 'unavailable' ? L('Unavailable', 'à¹ƒà¸Šà¹‰à¸‡à¸²à¸™à¹„à¸¡à¹ˆà¹„à¸”à¹‰') : L('Coming soon', 'à¹€à¸£à¹‡à¸§ à¹† à¸™à¸µà¹‰');
        var chipCls = state === 'available' ? 'chip-ok' : state === 'occupied' ? 'chip-brand' : 'chip-warn';
        var sel = S.dep.sel === id;
        return '<button type="button" class="action-card" data-act="dep-sel" data-val="' + id + '" data-fk="slot' + id + '"' +
          (disabled ? ' disabled aria-disabled="true"' : '') +
          ' style="text-align:center;' + (sel ? 'border-color:var(--brand-ink);box-shadow:0 0 0 3px var(--soft-2)' : '') + '">' +
          '<div class="ac-illo" style="height:110px">' + illo.locker({ door: state === 'available' ? 'closed' : 'closed' }) + '</div>' +
          '<div class="strong" style="font-size:24px">' + esc(L('Locker', 'à¸•à¸¹à¹‰') + ' ' + id) + '</div>' +
          '<span class="chip ' + chipCls + '" style="justify-self:center"><span class="dot"></span>' + esc(label) + '</span>' +
          '</button>';
      }
      var placeholder = function (id) {
        return '<div class="action-card" style="opacity:.55;pointer-events:none;text-align:center">' +
          '<div class="ac-illo" style="height:110px">' + illo.locker({ door: 'closed' }) + '</div>' +
          '<div class="strong" style="font-size:24px">' + esc(L('Locker', 'à¸•à¸¹à¹‰') + ' ' + id) + '</div>' +
          '<span class="chip"><span class="dot"></span>' + esc(L('Not installed Â· coming soon', 'à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸•à¸´à¸”à¸•à¸±à¹‰à¸‡ Â· à¹€à¸£à¹‡à¸§ à¹† à¸™à¸µà¹‰')) + '</span></div>';
      };
      return '<div class="reveal od-stack" style="--od-gap:24px">' +
        depStepper('03') +
        '<div><h1 class="h1">' + esc(L('Choose your locker', 'à¹€à¸¥à¸·à¸­à¸à¸•à¸¹à¹‰à¸‚à¸­à¸‡à¸„à¸¸à¸“')) + '</h1>' +
        '<p class="lead">' + esc(L('Only installed lockers can be selected.', 'à¹€à¸¥à¸·à¸­à¸à¹„à¸”à¹‰à¹€à¸‰à¸žà¸²à¸°à¸•à¸¹à¹‰à¸—à¸µà¹ˆà¸•à¸´à¸”à¸•à¸±à¹‰à¸‡à¹à¸¥à¹‰à¸§à¹€à¸—à¹ˆà¸²à¸™à¸±à¹‰à¸™')) + '</p></div>' +
        (race ? U.banner({ kind: 'danger', title: L('Locker just became unavailable', 'à¸•à¸¹à¹‰à¹€à¸žà¸´à¹ˆà¸‡à¸–à¸¹à¸à¹ƒà¸Šà¹‰à¸‡à¸²à¸™à¹„à¸›'), text: esc(L('Your selection was not reserved. Choose again or retrieve instead.', 'à¸à¸²à¸£à¹€à¸¥à¸·à¸­à¸à¸‚à¸­à¸‡à¸„à¸¸à¸“à¸–à¸¹à¸à¸¢à¸à¹€à¸¥à¸´à¸ à¸à¸£à¸¸à¸“à¸²à¹€à¸¥à¸·à¸­à¸à¹ƒà¸«à¸¡à¹ˆ à¸«à¸£à¸·à¸­à¹€à¸¥à¸·à¸­à¸à¸£à¸±à¸šà¸„à¸·à¸™')) }) : '') +
        '<div class="grid-3">' + slot('01', lk.status) + placeholder('02') + placeholder('03') + '</div>' +
        (S.dep.sel ? '<div class="card"><div class="od-row" style="justify-content:space-between">' +
          '<div><div class="caps">' + esc(L('Selected', 'à¸—à¸µà¹ˆà¹€à¸¥à¸·à¸­à¸')) + '</div><div class="h3">' + esc(L('Locker 01', 'à¸•à¸¹à¹‰ 01')) + '</div>' +
          '<div class="small">' + esc(L('Max 5 kg Â· base fee applies after secure deposit', 'à¸ªà¸¹à¸‡à¸ªà¸¸à¸” 5 à¸à¸. Â· à¸„à¸´à¸”à¸„à¹ˆà¸²à¸à¸²à¸™à¸«à¸¥à¸±à¸‡à¸à¸²à¸à¸ªà¸³à¹€à¸£à¹‡à¸ˆ')) + '</div></div>' +
          U.btn({ label: L('Change', 'à¹€à¸›à¸¥à¸µà¹ˆà¸¢à¸™'), act: 'dep-sel-clear', variant: 'ghost' }) + '</div></div>' : '') +
        '</div>';
    },
    footer: function () {
      g();
      return footer(L('Back', 'à¸à¸¥à¸±à¸š'), 'dep-back-welcome',
        { label: L('Confirm selection', 'à¸¢à¸·à¸™à¸¢à¸±à¸™à¸à¸²à¸£à¹€à¸¥à¸·à¸­à¸'), disabled: !S.dep.sel, reason: !S.dep.sel ? L('Select a locker first', 'à¹€à¸¥à¸·à¸­à¸à¸•à¸¹à¹‰à¸à¹ˆà¸­à¸™') : null }, 'dep-sel-confirm');
    }
  };

  /* ============ 04 Item guidelines ============ */
  screens['04'] = {
    chrome: 'kiosk', title: ['Item guidelines', 'à¸‚à¹‰à¸­à¸à¸³à¸«à¸™à¸”à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡'],
    main: function () {
      g();
      var banned = [
        ['flame', 'Flammables', 'à¸§à¸±à¸•à¸–à¸¸à¹„à¸§à¹„à¸Ÿ'], ['flask', 'Hazardous chemicals', 'à¸ªà¸²à¸£à¸­à¸±à¸™à¸•à¸£à¸²à¸¢'],
        ['sword', 'Weapons', 'à¸­à¸²à¸§à¸¸à¸˜'], ['pill', 'Illegal drugs', 'à¸¢à¸²à¹€à¸ªà¸žà¸•à¸´à¸”'],
        ['paw', 'Live animals', 'à¸ªà¸±à¸•à¸§à¹Œà¸¡à¸µà¸Šà¸µà¸§à¸´à¸•'], ['ban', 'Other illegal items', 'à¸ªà¸´à¹ˆà¸‡à¸œà¸´à¸”à¸à¸Žà¸«à¸¡à¸²à¸¢à¸­à¸·à¹ˆà¸™']
      ];
      return '<div class="reveal od-stack" style="--od-gap:20px">' + depStepper('04') +
        '<div class="od-row" style="gap:20px;align-items:flex-start">' +
        '<div style="width:120px;flex:none">' + illo.shield({}) + '</div>' +
        '<div><h1 class="h1">' + esc(L('Before you deposit', 'à¸à¹ˆà¸­à¸™à¸à¸²à¸à¸‚à¸­à¸‡')) + '</h1>' +
        '<p class="lead">' + esc(L('The locker must never hold these categories.', 'à¸•à¸¹à¹‰à¸«à¹‰à¸²à¸¡à¹€à¸à¹‡à¸šà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¹€à¸«à¸¥à¹ˆà¸²à¸™à¸µà¹‰à¹‚à¸”à¸¢à¹€à¸”à¹‡à¸”à¸‚à¸²à¸”')) + '</p></div></div>' +
        '<div class="do-dont">' + banned.map(function (b) {
          return '<div class="guideline is-no">' + I(b[0]) + '<span class="g-label">' + esc(L(b[1], b[2])) + '</span></div>';
        }).join('') + '</div>' +
        U.banner({ kind: 'info', text: esc(L('AI screening checks the captured image only â€” it cannot guarantee full contents or safety.', 'à¸à¸²à¸£à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸”à¹‰à¸§à¸¢ AI à¸”à¸¹à¹€à¸‰à¸žà¸²à¸°à¸£à¸¹à¸›à¸ à¸²à¸žà¸—à¸µà¹ˆà¸–à¹ˆà¸²à¸¢ â€” à¹„à¸¡à¹ˆà¸ªà¸²à¸¡à¸²à¸£à¸–à¸£à¸±à¸šà¸›à¸£à¸°à¸à¸±à¸™à¹€à¸™à¸·à¹‰à¸­à¸«à¸²à¸«à¸£à¸·à¸­à¸„à¸§à¸²à¸¡à¸›à¸¥à¸­à¸”à¸ à¸±à¸¢à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸”à¹„à¸”à¹‰')) }) +
        '<label class="check card card-tight"><input type="checkbox" data-bind="dep.guideAck" data-fk="guideAck"' + (S.dep.guideAck ? ' checked' : '') + '>' +
        '<span>' + esc(L('I have read and understand the item guidelines.', 'à¸‰à¸±à¸™à¹„à¸”à¹‰à¸­à¹ˆà¸²à¸™à¹à¸¥à¸°à¹€à¸‚à¹‰à¸²à¹ƒà¸ˆà¸‚à¹‰à¸­à¸à¸³à¸«à¸™à¸”à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¹à¸¥à¹‰à¸§')) + '</span></label>' +
        '</div>';
    },
    footer: function () {
      g();
      return footer(L('Back', 'à¸à¸¥à¸±à¸š'), 'dep-back-select',
        { label: L('Continue', 'à¸•à¹ˆà¸­à¹„à¸›'), disabled: !S.dep.guideAck, reason: !S.dep.guideAck ? L('Please acknowledge the guidelines', 'à¸à¸£à¸¸à¸“à¸²à¸¢à¸·à¸™à¸¢à¸±à¸™à¸à¸²à¸£à¸­à¹ˆà¸²à¸™à¸‚à¹‰à¸­à¸à¸³à¸«à¸™à¸”') : null }, 'dep-guide-next');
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
        I('camera') + '<div class="strong">' + esc(L('Camera unavailable', 'à¸à¸¥à¹‰à¸­à¸‡à¹ƒà¸Šà¹‰à¸‡à¸²à¸™à¹„à¸¡à¹ˆà¹„à¸”à¹‰')) + '</div>' +
        '<div class="small" style="color:#CBD5E1">' + esc(L('Check camera permission and retry', 'à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œà¸à¸¥à¹‰à¸­à¸‡à¹à¸¥à¹‰à¸§à¸¥à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆ')) + '</div></div></div>';
    }
    if (stt === 'captured') {
      return '<div class="cam-frame"><div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 40%, #24443F, #0F172A)"></div>' +
        '<div style="position:relative;width:60%">' + illo.package({}) + '</div>' +
        '<span class="chip chip-ok" style="position:absolute;left:14px;top:14px"><span class="dot"></span>' + esc(L('Photo captured', 'à¸–à¹ˆà¸²à¸¢à¸ à¸²à¸žà¹à¸¥à¹‰à¸§')) + '</span></div>';
    }
    if (stt === 'counting') {
      return '<div class="cam-frame"><div class="cam-guide"></div>' +
        '<div style="position:absolute;width:55%">' + illo.package({}) + '</div>' +
        '<div class="cam-count">' + S.dep.capN + '</div>' +
        (S.dep.capN === 1 ? '<div class="cam-flash"></div>' : '') + '</div>';
    }
    return '<div class="cam-frame"><div class="cam-guide"></div>' +
      '<div style="position:absolute;width:55%;opacity:.85">' + illo.package({}) + '</div>' +
      '<span class="chip" style="position:absolute;left:14px;top:14px;background:rgba(255,255,255,.9)">' + I('camera') + esc(L('Live preview', 'à¸•à¸±à¸§à¸­à¸¢à¹ˆà¸²à¸‡à¸ªà¸”')) + '</span>' +
      '<span class="caption" style="position:absolute;bottom:12px;color:#CBD5E1">' + esc(L('Center the item Â· avoid faces and personal info', 'à¸§à¸²à¸‡à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸à¸¥à¸²à¸‡à¹€à¸Ÿà¸£à¸¡ Â· à¸«à¸¥à¸µà¸à¹€à¸¥à¸µà¹ˆà¸¢à¸‡à¹ƒà¸šà¸«à¸™à¹‰à¸²à¹à¸¥à¸°à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸ªà¹ˆà¸§à¸™à¸•à¸±à¸§')) + '</span></div>';
  }
  screens['05'] = {
    chrome: 'kiosk', title: ['Camera capture', 'à¸–à¹ˆà¸²à¸¢à¸ à¸²à¸žà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡'],
    main: function () {
      g();
      var cam = S.dep.cam, unavailable = S.demo.cam === 'unavailable';
      var lightOk = S.demo.fresh !== 'stale';
      return '<div class="reveal od-stack" style="--od-gap:24px">' +
        depStepper('05') +
        '<div style="display:grid;gap:24px;grid-template-columns:.9fr 1.1fr;align-items:start" data-k="cam">' +
        '<div class="od-stack" style="--od-gap:16px">' +
        '<h1 class="h1">' + esc(L('Take a photo of your item', 'à¸–à¹ˆà¸²à¸¢à¸ à¸²à¸žà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸‚à¸­à¸‡à¸„à¸¸à¸“')) + '</h1>' +
        '<div class="steps">' +
        '<div class="step-row is-done"><span class="st-n">1</span><div><div class="st-title">' + esc(L('Camera ready', 'à¸à¸¥à¹‰à¸­à¸‡à¸žà¸£à¹‰à¸­à¸¡')) + '</div>' +
        '<div class="st-sub">' + esc(unavailable ? L('Camera unavailable â€” retry required', 'à¸à¸¥à¹‰à¸­à¸‡à¹ƒà¸Šà¹‰à¹„à¸¡à¹ˆà¹„à¸”à¹‰ â€” à¸•à¹‰à¸­à¸‡à¸¥à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆ') : L('Gateway camera connected', 'à¸à¸¥à¹‰à¸­à¸‡à¸‚à¸­à¸‡à¹€à¸à¸•à¹€à¸§à¸¢à¹Œà¹€à¸Šà¸·à¹ˆà¸­à¸¡à¸•à¹ˆà¸­à¹à¸¥à¹‰à¸§')) + '</div></div></div>' +
        '<div class="step-row ' + (lightOk ? 'is-done' : 'is-current') + '"><span class="st-n">2</span><div><div class="st-title">' + esc(L('Lighting', 'à¹à¸ªà¸‡à¸ªà¸§à¹ˆà¸²à¸‡')) + '</div>' +
        '<div class="st-sub">' + esc(lightOk ? L('Light OK â€” single screen flash if needed', 'à¹à¸ªà¸‡à¹€à¸žà¸µà¸¢à¸‡à¸žà¸­ â€” à¸ˆà¸°à¸à¸°à¸žà¸£à¸´à¸šà¸«à¸™à¹‰à¸²à¸ˆà¸­à¸„à¸£à¸±à¹‰à¸‡à¹€à¸”à¸µà¸¢à¸§à¸«à¸²à¸à¸ˆà¸³à¹€à¸›à¹‡à¸™') : L('Low light â€” brief illumination will be used', 'à¹à¸ªà¸‡à¸™à¹‰à¸­à¸¢ â€” à¸ˆà¸°à¹ƒà¸Šà¹‰à¹„à¸Ÿà¸ˆà¸²à¸à¸«à¸™à¹‰à¸²à¸ˆà¸­à¸Šà¸±à¹ˆà¸§à¸„à¸£à¸²à¸§')) + '</div></div></div>' +
        '<div class="step-row"><span class="st-n">3</span><div><div class="st-title">' + esc(L('AI service', 'à¸šà¸£à¸´à¸à¸²à¸£ AI')) + '</div>' +
        '<div class="st-sub">' + esc(L('Ready for inspection after capture', 'à¸žà¸£à¹‰à¸­à¸¡à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸«à¸¥à¸±à¸‡à¸–à¹ˆà¸²à¸¢à¸ à¸²à¸ž')) + '</div></div></div></div>' +
        (cam === 'captured'
          ? '<div class="btn-row">' + U.btn({ label: L('Retake', 'à¸–à¹ˆà¸²à¸¢à¹ƒà¸«à¸¡à¹ˆ'), act: 'cam-retake', variant: 'outline', icon: 'refresh' }) + '</div>'
          : U.btn({ label: unavailable ? L('Retry camera', 'à¸¥à¸­à¸‡à¸à¸¥à¹‰à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆ') : L('Capture photo', 'à¸–à¹ˆà¸²à¸¢à¸ à¸²à¸ž'), act: 'cam-capture', variant: 'primary', size: 'lg', icon: 'camera', disabled: cam === 'counting' || unavailable, reason: unavailable ? L('Camera unavailable', 'à¸à¸¥à¹‰à¸­à¸‡à¹ƒà¸Šà¹‰à¸‡à¸²à¸™à¹„à¸¡à¹ˆà¹„à¸”à¹‰') : null })) +
        (cam === 'captured' ? '<p class="small">' + esc(L('Review the photo. Retake if the item is not clear.', 'à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸£à¸¹à¸›à¸ à¸²à¸ž à¸«à¸²à¸à¹„à¸¡à¹ˆà¸Šà¸±à¸”à¹€à¸ˆà¸™à¸ªà¸²à¸¡à¸²à¸£à¸–à¸–à¹ˆà¸²à¸¢à¹ƒà¸«à¸¡à¹ˆ')) + '</p>' : '') +
        '</div>' +
        '<div class="od-stack" style="--od-gap:12px">' + camPreview() +
        (cam === 'captured'
          ? '<div class="btn-row">' + U.btn({ label: L('Use this photo', 'à¹ƒà¸Šà¹‰à¸£à¸¹à¸›à¸™à¸µà¹‰'), act: 'cam-use', variant: 'primary', size: 'lg', icon: 'check' }) + '</div>'
          : '<div class="caption center">' + esc(L('3-second countdown Â· illumination fires while capturing', 'à¸™à¸±à¸šà¸–à¸­à¸¢à¸«à¸¥à¸±à¸‡ 3 à¸§à¸´à¸™à¸²à¸—à¸µ Â· à¹€à¸›à¸´à¸”à¹„à¸Ÿà¸£à¸°à¸«à¸§à¹ˆà¸²à¸‡à¸–à¹ˆà¸²à¸¢')) + '</div>') +
        '</div></div></div>';
    },
    footer: function () {
      g();
      return footer(L('Back', 'à¸à¸¥à¸±à¸š'), 'dep-back-guide', null, null,
        U.btn({ label: L('Cancel deposit', 'à¸¢à¸à¹€à¸¥à¸´à¸à¸à¸²à¸£à¸à¸²à¸'), act: 'dep-cancel', variant: 'ghost' }));
    }
  };

  /* ============ 06 AI inspection ============ */
  screens['06'] = {
    chrome: 'kiosk', title: ['AI inspection', 'à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸”à¹‰à¸§à¸¢ AI'],
    main: function () {
      g();
      var ai = S.dep.ai, outcome = S.demo.ai;
      var pending = ai === 'pending';
      var chip = pending ? '<span class="chip chip-info"><span class="dot"></span>' + esc(L('Analyzing', 'à¸à¸³à¸¥à¸±à¸‡à¸§à¸´à¹€à¸„à¸£à¸²à¸°à¸«à¹Œ')) + '</span>'
        : outcome === 'approved' ? U.st('approved')
        : outcome === 'rejected' ? U.st('rejected')
        : outcome === 'inconclusive' ? U.st('inconclusive') : U.st('error');
      var steps = [
        [L('Upload captured image', 'à¸­à¸±à¸›à¹‚à¸«à¸¥à¸”à¸£à¸¹à¸›à¸—à¸µà¹ˆà¸–à¹ˆà¸²à¸¢'), pending ? 'is-current' : 'is-done'],
        [L('Visual model pass', 'à¹‚à¸¡à¹€à¸”à¸¥à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸ à¸²à¸ž'), ai === 'result' || ai === 'error' ? 'is-done' : pending ? 'is-current' : ''],
        [L('Decision for this session', 'à¸œà¸¥à¸à¸²à¸£à¸•à¸±à¸”à¸ªà¸´à¸™à¹ƒà¸ˆ'), ai === 'result' ? (outcome === 'approved' ? 'is-done' : 'is-current') : '']
      ];
      return '<div class="reveal od-stack" style="--od-gap:24px">' +
        depStepper('06') +
        '<div style="display:grid;gap:24px;grid-template-columns:1.05fr .95fr;align-items:start">' +
        '<div class="inspect-stage" style="aspect-ratio:4/3">' +
        '<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 45%, #24443F, #0F172A)"></div>' +
        '<div style="position:absolute;width:52%;left:24%;top:22%">' + illo.package({}) + '</div>' +
        (pending ? '<div class="scanline"></div><div class="ring-pulse"></div>' : '') +
        (ai === 'result' && outcome === 'rejected' ? '<span class="chip chip-danger" style="position:absolute;left:14px;top:14px">' + I('x') + esc(L('Blocked', 'à¸–à¸¹à¸à¸šà¸¥à¹‡à¸­à¸')) + '</span>' : '') +
        (ai === 'result' && outcome === 'approved' ? '<span class="chip chip-ok" style="position:absolute;left:14px;top:14px">' + I('check') + esc(L('Cleared', 'à¸œà¹ˆà¸²à¸™')) + '</span>' : '') +
        '</div>' +
        '<div class="od-stack" style="--od-gap:16px">' +
        '<div class="od-row" style="justify-content:space-between"><h1 class="h1">' + esc(L('Inspecting your item', 'à¸à¸³à¸¥à¸±à¸‡à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡')) + '</h1>' + chip + '</div>' +
        '<div class="steps">' + steps.map(function (s, i) {
          return '<div class="step-row ' + s[1] + '"><span class="st-n">' + (s[1] === 'is-done' ? 'âœ“' : (i + 1)) + '</span>' +
            '<div><div class="st-title">' + esc(s[0]) + '</div></div></div>';
        }).join('') + '</div>' +
        (pending ? '<div class="od-row">' + U.progressLine() + '<span class="small">' + esc(L('This usually takes a few secondsâ€¦', 'à¸¡à¸±à¸à¹ƒà¸Šà¹‰à¹€à¸§à¸¥à¸²à¸ªà¸±à¸à¸„à¸£à¸¹à¹ˆâ€¦')) + '</span></div>' +
          '<div class="caption">' + esc(L('Progress is not a fabricated percentage', 'à¹„à¸¡à¹ˆà¹à¸ªà¸”à¸‡à¸„à¸§à¸²à¸¡à¸„à¸·à¸šà¸«à¸™à¹‰à¸²à¸—à¸µà¹ˆà¹à¸•à¹ˆà¸‡à¸‚à¸¶à¹‰à¸™')) + '</div>' : '') +
        (ai === 'result' && outcome === 'approved' ?
          U.banner({ kind: 'ok', title: L('No prohibited item detected in the captured image', 'à¹„à¸¡à¹ˆà¸žà¸šà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸•à¹‰à¸­à¸‡à¸«à¹‰à¸²à¸¡à¹ƒà¸™à¸£à¸¹à¸›à¸ à¸²à¸ž'), text: esc(L('Continue to open the locker and place your item.', 'à¸”à¸³à¹€à¸™à¸´à¸™à¸à¸²à¸£à¹€à¸žà¸·à¹ˆà¸­à¹€à¸›à¸´à¸”à¸•à¸¹à¹‰à¹à¸¥à¸°à¸§à¸²à¸‡à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸‚à¸­à¸‡à¸„à¸¸à¸“')) }) : '') +
        (ai === 'result' && outcome === 'rejected' ?
          U.banner({ kind: 'danger', title: L('Deposit blocked', 'à¹„à¸¡à¹ˆà¸­à¸™à¸¸à¸à¸²à¸•à¹ƒà¸«à¹‰à¸à¸²à¸'), text: esc(L('A prohibited category may be present. Cancel safely or inspect a different item.', 'à¸­à¸²à¸ˆà¹€à¸›à¹‡à¸™à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸•à¹‰à¸­à¸‡à¸«à¹‰à¸²à¸¡ à¸¢à¸à¹€à¸¥à¸´à¸à¸­à¸¢à¹ˆà¸²à¸‡à¸›à¸¥à¸­à¸”à¸ à¸±à¸¢ à¸«à¸£à¸·à¸­à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸­à¸·à¹ˆà¸™')) }) : '') +
        (ai === 'result' && outcome === 'inconclusive' ?
          U.banner({ kind: 'warn', title: L('Inspection inconclusive', 'à¸œà¸¥à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¹„à¸¡à¹ˆà¹à¸™à¹ˆà¸Šà¸±à¸”'), text: esc(L('Retake the photo so the item is clearer.', 'à¸–à¹ˆà¸²à¸¢à¸ à¸²à¸žà¹ƒà¸«à¸¡à¹ˆà¹ƒà¸«à¹‰à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸Šà¸±à¸”à¹€à¸ˆà¸™à¸‚à¸¶à¹‰à¸™')) }) : '') +
        (ai === 'error' ? U.banner({ kind: 'danger', title: L('Inspection timed out', 'à¸à¸²à¸£à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸«à¸¡à¸”à¹€à¸§à¸¥à¸²'), text: esc(L('Deposit stays blocked. Retry safely â€” nothing unlocks.', 'à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸ªà¸²à¸¡à¸²à¸£à¸–à¸à¸²à¸à¹„à¸”à¹‰ à¸¥à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆà¹„à¸”à¹‰à¸­à¸¢à¹ˆà¸²à¸‡à¸›à¸¥à¸­à¸”à¸ à¸±à¸¢ â€” à¹„à¸¡à¹ˆà¸¡à¸µà¸à¸²à¸£à¸›à¸¥à¸”à¸¥à¹‡à¸­à¸')) }) : '') +
        '</div></div></div>';
    },
    footer: function () {
      g();
      var ai = S.dep.ai, out = S.demo.ai;
      var next = null;
      if (ai === 'result' && out === 'approved') next = { label: L('Continue', 'à¸•à¹ˆà¸­à¹„à¸›'), disabled: false };
      return '<div class="action-bar">' +
        U.btn({ label: L('Back', 'à¸à¸¥à¸±à¸š'), act: 'dep-back-cam', variant: 'ghost', icon: 'chevL' }) +
        '<span class="grow"></span>' +
        (ai === 'result' && out === 'rejected' ? U.btn({ label: L('Cancel safely', 'à¸¢à¸à¹€à¸¥à¸´à¸à¸­à¸¢à¹ˆà¸²à¸‡à¸›à¸¥à¸­à¸”à¸ à¸±à¸¢'), act: 'dep-cancel', variant: 'danger' }) : '') +
        (ai === 'result' && out === 'inconclusive' ? U.btn({ label: L('Retake photo', 'à¸–à¹ˆà¸²à¸¢à¹ƒà¸«à¸¡à¹ˆ'), act: 'ai-retake', variant: 'outline', icon: 'camera' }) : '') +
        (ai === 'error' ? U.btn({ label: L('Retry safely', 'à¸¥à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆ'), act: 'ai-retry', variant: 'primary', icon: 'refresh' }) : '') +
        (next ? U.btn({ label: next.label, act: 'ai-continue', variant: 'primary', icon: 'arrowR' }) : '') +
        '</div>';
    }
  };

  /* ============ 07 Unlock & deposit ============ */
  screens['07'] = {
    chrome: 'kiosk', title: ['Unlock & deposit', 'à¸›à¸¥à¸”à¸¥à¹‡à¸­à¸à¹à¸¥à¸°à¸à¸²à¸à¸‚à¸­à¸‡'],
    main: function () {
      g();
      var ack = S.dep.ack, ok = ack === 'ok';
      var twinState = ok ? 'open' : 'closed';
      return '<div class="reveal split split-b">' +
        '<div>' + depStepper('07') + '</div><div></div>' +
        '<div class="twin-stage"><div class="glow"></div>' + illo.hero({ door: twinState }) + '</div>' +
        '<div class="od-stack" style="--od-gap:16px">' +
        '<h1 class="h1">' + esc(L('Open the locker & place your item', 'à¹€à¸›à¸´à¸”à¸•à¸¹à¹‰à¹à¸¥à¸°à¸§à¸²à¸‡à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡')) + '</h1>' +
        '<div class="steps">' +
        '<div class="step-row ' + (ack === 'wait' ? 'is-current' : ok ? 'is-done' : '') + '"><span class="st-n">' + (ok ? 'âœ“' : '1') + '</span>' +
        '<div><div class="st-title">' + esc(L('Gateway sends unlock command', 'à¹€à¸à¸•à¹€à¸§à¸¢à¹Œà¸ªà¹ˆà¸‡à¸„à¸³à¸ªà¸±à¹ˆà¸‡à¸›à¸¥à¸”à¸¥à¹‡à¸­à¸')) + '</div>' +
        '<div class="st-sub">' + esc(L('Authorized server-side only â€” UI never commands hardware', 'à¸­à¸™à¸¸à¸¡à¸±à¸•à¸´à¸ˆà¸²à¸à¹€à¸‹à¸´à¸£à¹Œà¸Ÿà¹€à¸§à¸­à¸£à¹Œà¹€à¸—à¹ˆà¸²à¸™à¸±à¹‰à¸™ â€” à¸«à¸™à¹‰à¸²à¹„à¸¡à¹ˆà¸ªà¸±à¹ˆà¸‡à¸‡à¸²à¸™à¸®à¸²à¸£à¹Œà¸”à¹à¸§à¸£à¹Œà¹‚à¸”à¸¢à¸•à¸£à¸‡')) + '</div></div></div>' +
        '<div class="step-row ' + (ok ? 'is-current' : ack === 'fail' || ack === 'timeout' ? 'is-current' : '') + '"><span class="st-n">' + (ok ? 'âœ“' : '2') + '</span>' +
        '<div><div class="st-title">' + esc(L('Command acknowledgement', 'à¸œà¸¥à¸¢à¸·à¸™à¸¢à¸±à¸™à¸„à¸³à¸ªà¸±à¹ˆà¸‡')) + '</div>' +
        '<div class="st-sub">' + (ack === 'wait' ? esc(L('Waiting for acknowledgementâ€¦', 'à¸£à¸­à¸œà¸¥à¸¢à¸·à¸™à¸¢à¸±à¸™â€¦'))
          : ok ? esc(L('Acknowledged â€” receipt of command, not door position', 'à¸¢à¸·à¸™à¸¢à¸±à¸™à¸£à¸±à¸šà¸„à¸³à¸ªà¸±à¹ˆà¸‡à¹à¸¥à¹‰à¸§ â€” à¹„à¸¡à¹ˆà¹ƒà¸Šà¹ˆà¸•à¸³à¹à¸«à¸™à¹ˆà¸‡à¸›à¸£à¸°à¸•à¸¹à¸ˆà¸£à¸´à¸‡'))
          : esc(L('Command failed or timed out â€” reconciliation required', 'à¸„à¸³à¸ªà¸±à¹ˆà¸‡à¸¥à¹‰à¸¡à¹€à¸«à¸¥à¸§/à¸«à¸¡à¸”à¹€à¸§à¸¥à¸² â€” à¸•à¹‰à¸­à¸‡à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸ªà¸–à¸²à¸™à¸°à¸à¹ˆà¸­à¸™'))) + '</div></div></div>' +
        (ok ? '<div class="step-row is-current"><span class="st-n">3</span><div><div class="st-title">' + esc(L('Open manually & place the item', 'à¹€à¸›à¸´à¸”à¹€à¸­à¸‡à¹à¸¥à¸°à¸§à¸²à¸‡à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡')) + '</div>' +
          '<div class="st-sub">' + esc(L('Please open the door by hand. Short buzzer if supported.', 'à¸à¸£à¸¸à¸“à¸²à¹€à¸›à¸´à¸”à¸›à¸£à¸°à¸•à¸¹à¸”à¹‰à¸§à¸¢à¸•à¸™à¹€à¸­à¸‡ à¸ªà¹ˆà¸‡à¹€à¸ªà¸µà¸¢à¸‡à¹€à¸•à¸·à¸­à¸™à¸ªà¸±à¹‰à¸™à¸«à¸²à¸à¸£à¸­à¸‡à¸£à¸±à¸š')) + '</div></div></div>' : '') +
        '</div>' +
        (ok ? U.banner({ kind: 'info', text: esc(L('Door position is not measured â€” confirm you have placed the item inside.', 'à¹„à¸¡à¹ˆà¸¡à¸µà¹€à¸‹à¹‡à¸™à¹€à¸‹à¸­à¸£à¹Œà¸•à¸³à¹à¸«à¸™à¹ˆà¸‡à¸›à¸£à¸°à¸•à¸¹ â€” à¸¢à¸·à¸™à¸¢à¸±à¸™à¸§à¹ˆà¸²à¸„à¸¸à¸“à¸§à¸²à¸‡à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹à¸¥à¹‰à¸§')) }) : '') +
        (ack === 'fail' || ack === 'timeout' ? U.banner({ kind: 'danger', title: L('Unlock not confirmed', 'à¸¢à¸·à¸™à¸¢à¸±à¸™à¸à¸²à¸£à¸›à¸¥à¸”à¸¥à¹‡à¸­à¸à¹„à¸¡à¹ˆà¹„à¸”à¹‰'), text: esc(L('Deposit is blocked until command and device state reconcile. No repeated unsafe commands.', 'à¸à¸²à¸£à¸à¸²à¸à¸–à¸¹à¸à¸šà¸¥à¹‡à¸­à¸à¸ˆà¸™à¸à¸§à¹ˆà¸²à¸ªà¸–à¸²à¸™à¸°à¸ˆà¸°à¸•à¸£à¸‡à¸à¸±à¸™ à¹„à¸¡à¹ˆà¸ªà¹ˆà¸‡à¸„à¸³à¸ªà¸±à¹ˆà¸‡à¸‹à¹‰à¸³à¸—à¸µà¹ˆà¹„à¸¡à¹ˆà¸›à¸¥à¸­à¸”à¸ à¸±à¸¢')) }) : '') +
        (S.dep.afterUnlockCancel ? U.banner({ kind: 'warn', title: L('Item may be inside', 'à¸­à¸²à¸ˆà¸¡à¸µà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸­à¸¢à¸¹à¹ˆà¸”à¹‰à¸²à¸™à¹ƒà¸™'), text: esc(L('Cancelling after unlock requires a safe return flow â€” follow on-screen guidance or request assistance.', 'à¸à¸²à¸£à¸¢à¸à¹€à¸¥à¸´à¸à¸«à¸¥à¸±à¸‡à¸›à¸¥à¸”à¸¥à¹‡à¸­à¸à¸•à¹‰à¸­à¸‡à¸œà¹ˆà¸²à¸™à¸‚à¸±à¹‰à¸™à¸•à¸­à¸™à¸„à¸·à¸™à¸‚à¸­à¸‡à¸—à¸µà¹ˆà¸›à¸¥à¸­à¸”à¸ à¸±à¸¢ â€” à¸—à¸³à¸•à¸²à¸¡à¸«à¸™à¹‰à¸²à¸ˆà¸­à¸«à¸£à¸·à¸­à¸‚à¸­à¸„à¸§à¸²à¸¡à¸Šà¹ˆà¸§à¸¢à¹€à¸«à¸¥à¸·à¸­')) }) : '') +
        (ack === 'wait' ? '<div class="od-row">' + U.progressLine() + '<span class="small">' + esc(L('Sending commandâ€¦', 'à¸à¸³à¸¥à¸±à¸‡à¸ªà¹ˆà¸‡à¸„à¸³à¸ªà¸±à¹ˆà¸‡â€¦')) + '</span></div>' : '') +
        (ack === 'fail' || ack === 'timeout' ? U.protoBar([{ label: L('Reconcile & retry', 'à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¹à¸¥à¸°à¸¥à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆ'), act: 'unlock-send', variant: 'outline' }]) : '') +
        '</div></div>';
    },
    footer: function () {
      g();
      var ack = S.dep.ack;
      return '<div class="action-bar">' +
        U.btn({ label: L('Back', 'à¸à¸¥à¸±à¸š'), act: 'dep-back-inspect', variant: 'ghost', icon: 'chevL', disabled: ack === 'ok', reason: ack === 'ok' ? L('Door may be open â€” use safe return', 'à¸›à¸£à¸°à¸•à¸¹à¸­à¸²à¸ˆà¹€à¸›à¸´à¸”à¸­à¸¢à¸¹à¹ˆ â€” à¹ƒà¸Šà¹‰à¸‚à¸±à¹‰à¸™à¸•à¸­à¸™à¸„à¸·à¸™à¸‚à¸­à¸‡') : null }) +
        '<span class="grow"></span>' +
        (ack === 'wait' ? U.btn({ label: L('Sendingâ€¦', 'à¸à¸³à¸¥à¸±à¸‡à¸ªà¹ˆà¸‡â€¦'), act: 'noop', variant: 'primary', loading: true })
          : ack === 'ok'
            ? U.btn({ label: L('I have placed the item', 'à¸‰à¸±à¸™à¸§à¸²à¸‡à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¹à¸¥à¹‰à¸§'), act: 'unlock-placed', variant: 'primary', icon: 'arrowR' })
            : U.btn({ label: L('Request unlock', 'à¸‚à¸­à¸›à¸¥à¸”à¸¥à¹‡à¸­à¸'), act: 'unlock-send', variant: 'primary', icon: 'zap' })) +
        '</div>';
    }
  };

  /* ============ 08 Weight measurement ============ */
  function weightInfo() {
    if (window.LocklyLive && window.LocklyLive.active) return window.LocklyLive.weightInfo();
    g();
    var mode = S.demo.weight, fresh = S.demo.fresh;
    if (fresh === 'offline' || fresh === 'stale')
      return { state: 'stale', val: null, ok: false, note: fresh === 'offline' ? L('Sensor offline â€” no reading', 'à¹€à¸‹à¹‡à¸™à¹€à¸‹à¸­à¸£à¹Œà¸­à¸­à¸Ÿà¹„à¸¥à¸™à¹Œ â€” à¹„à¸¡à¹ˆà¸¡à¸µà¸„à¹ˆà¸²') : L('Reading stale â€” last update ' + C.fmtTime(C.vnow() - 94000), 'à¸„à¹ˆà¸²à¹€à¸à¹ˆà¸² â€” à¸­à¸±à¸›à¹€à¸”à¸•à¸¥à¹ˆà¸²à¸ªà¸¸à¸” ' + C.fmtTime(C.vnow() - 94000)) };
    if (mode === 'none') return { state: 'none', val: 0, ok: false, note: L('No item detected â€” place your item on the scale', 'à¹„à¸¡à¹ˆà¸•à¸£à¸§à¸ˆà¸žà¸šà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡ â€” à¸§à¸²à¸‡à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸šà¸™à¸•à¸²à¸Šà¸±à¹ˆà¸‡') };
    if (mode === 'overload') return { state: 'overload', val: 6.2, ok: false, note: L('Over the 5 kg limit â€” remove the item', 'à¹€à¸à¸´à¸™à¸‚à¸µà¸”à¸ˆà¸³à¸à¸±à¸” 5 à¸à¸. â€” à¸™à¸³à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸­à¸­à¸') };
    if (mode === 'unstable') return { state: 'unstable', val: 4.12, ok: false, note: L('Waiting for a stable readingâ€¦', 'à¸£à¸­à¸„à¹ˆà¸²à¸„à¸‡à¸—à¸µà¹ˆâ€¦') };
    return { state: 'stable', val: 4.0, ok: true, note: L('Stable Â· item present', 'à¸„à¸‡à¸—à¸µà¹ˆ Â· à¸¡à¸µà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸­à¸¢à¸¹à¹ˆ') };
  }
  screens['08'] = {
    chrome: 'kiosk', title: ['Weight measurement', 'à¸Šà¸±à¹ˆà¸‡à¸™à¹‰à¸³à¸«à¸™à¸±à¸'],
    main: function () {
      g();
      var w = weightInfo();
      var ex = C.feeFor(4, 3.5);
      return '<div class="reveal split split-b">' +
        '<div>' + depStepper('08') + '</div><div></div>' +
        '<div class="k-stage od-stack" style="--od-gap:16px">' + illo.scale() +
        '<div class="readout"><div class="r-val">' + (w.val == null ? 'â€”' : w.val.toFixed(2)) + '</div>' +
        '<div class="r-unit">' + esc(L('kilograms', 'à¸à¸´à¹‚à¸¥à¸à¸£à¸±à¸¡')) + '</div>' +
        '<span class="chip ' + (w.ok ? 'chip-ok' : w.state === 'overload' ? 'chip-danger' : 'chip-warn') + '" style="justify-self:center"><span class="dot"></span>' + esc(w.note) + '</span></div></div>' +
        '<div class="od-stack" style="--od-gap:16px">' +
        '<h1 class="h1">' + esc(L('Check the weight', 'à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸™à¹‰à¸³à¸«à¸™à¸±à¸')) + '</h1>' +
        U.kv([
          [L('Maximum allowed', 'à¸ªà¸¹à¸‡à¸ªà¸¸à¸”à¸—à¸µà¹ˆà¸­à¸™à¸¸à¸à¸²à¸•'), '<span class="num">' + esc(C.fmtKg(Number(C.cfg().maxKg) || C.CFG.maxKg)) + '</span>'],
          [L('Sensor', 'à¹€à¸‹à¹‡à¸™à¹€à¸‹à¸­à¸£à¹Œ'), esc(L('Load cell (stable window 2 s)', 'à¹€à¸‹à¸¥à¸¥à¹Œà¹‚à¸«à¸¥à¸” (à¸«à¸™à¹‰à¸²à¸•à¹ˆà¸²à¸‡à¸„à¸‡à¸—à¸µà¹ˆ 2 à¸§à¸´à¸™à¸²à¸—à¸µ)'))],
          [L('Recorded by', 'à¸šà¸±à¸™à¸—à¸¶à¸à¹‚à¸”à¸¢'), esc(L('Gateway â€” not editable by user', 'à¹€à¸à¸•à¹€à¸§à¸¢à¹Œ â€” à¸œà¸¹à¹‰à¹ƒà¸Šà¹‰à¹à¸à¹‰à¹„à¸‚à¹„à¸¡à¹ˆà¹„à¸”à¹‰'))]
        ]) +
        U.banner({ kind: 'info', title: L('Pricing example', 'à¸•à¸±à¸§à¸­à¸¢à¹ˆà¸²à¸‡à¸„à¹ˆà¸²à¸šà¸£à¸´à¸à¸²à¸£'), text: esc(L('Base ' + C.fmtMoney(ex.base) + ' + ' + ex.kg + ' kg Ã— ' + ex.hours + ' h Ã— ' + C.fmtMoney(ex.rate) + '/kg/h â‰ˆ ' + C.fmtMoney(ex.total) + ' (illustrative, not final)', 'à¸„à¹ˆà¸²à¸à¸²à¸™ ' + C.fmtMoney(ex.base) + ' + ' + ex.kg + ' à¸à¸. Ã— ' + ex.hours + ' à¸Šà¸¡. Ã— ' + C.fmtMoney(ex.rate) + '/à¸à¸./à¸Šà¸¡. â‰ˆ ' + C.fmtMoney(ex.total) + ' (à¹‚à¸”à¸¢à¸›à¸£à¸°à¸¡à¸²à¸“ à¹„à¸¡à¹ˆà¹ƒà¸Šà¹ˆà¸£à¸²à¸„à¸²à¸ˆà¸£à¸´à¸‡)')) }) +
        (w.state !== 'stable' ? U.banner({ kind: 'warn', text: esc(L('Confirmation is disabled until a fresh, stable, in-limit reading exists.', 'à¸›à¸¸à¹ˆà¸¡à¸¢à¸·à¸™à¸¢à¸±à¸™à¸ˆà¸°à¸–à¸¹à¸à¸›à¸´à¸”à¸ˆà¸™à¸à¸§à¹ˆà¸²à¸ˆà¸°à¹„à¸”à¹‰à¸„à¹ˆà¸²à¹ƒà¸«à¸¡à¹ˆ à¸„à¸‡à¸—à¸µà¹ˆ à¹à¸¥à¸°à¹„à¸¡à¹ˆà¹€à¸à¸´à¸™à¸‚à¸µà¸”à¸ˆà¸³à¸à¸±à¸”')) }) : '') +
        '</div></div>';
    },
    footer: function () {
      g();
      var w = weightInfo();
      return '<div class="action-bar">' +
        U.btn({ label: L('Re-measure', 'à¸Šà¸±à¹ˆà¸‡à¹ƒà¸«à¸¡à¹ˆ'), act: 'w-remeasure', variant: 'ghost', icon: 'refresh' }) +
        '<span class="grow"></span>' +
        U.btn({ label: L('Confirm weight', 'à¸¢à¸·à¸™à¸¢à¸±à¸™à¸™à¹‰à¸³à¸«à¸™à¸±à¸'), act: 'w-confirm', variant: 'primary', icon: 'check',
          disabled: !w.ok, reason: !w.ok ? w.note : null }) + '</div>';
    }
  };

  /* ============ 09 Review & confirm ============ */
  screens['09'] = {
    chrome: 'kiosk', title: ['Review & confirm', 'à¸—à¸§à¸™à¹à¸¥à¸°à¸¢à¸·à¸™à¸¢à¸±à¸™'],
    main: function () {
      g();
      var w = weightInfo();
      var ex = C.feeFor(w.val || 4, 3.5);
      return '<div class="reveal split">' +
        '<div class="od-stack" style="--od-gap:16px">' + depStepper('09') +
        '<h1 class="h1">' + esc(L('Review your deposit', 'à¸—à¸§à¸™à¸£à¸²à¸¢à¸à¸²à¸£à¸à¸²à¸à¸‚à¸­à¸‡')) + '</h1>' +
        '<div class="card od-stack" style="--od-gap:12px">' +
        '<div class="record-top"><div class="record-thumb">' + I('package') + '</div>' +
        '<div><div class="strong">' + esc(L('Backpack (captured)', 'à¹€à¸›à¹‰ (à¸•à¸²à¸¡à¸—à¸µà¹ˆà¸–à¹ˆà¸²à¸¢)')) + '</div>' +
        '<div class="small">' + esc(L('AI result: no prohibited item detected in image', 'à¸œà¸¥ AI: à¹„à¸¡à¹ˆà¸žà¸šà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸•à¹‰à¸­à¸‡à¸«à¹‰à¸²à¸¡à¹ƒà¸™à¸£à¸¹à¸›à¸ à¸²à¸ž')) + '</div></div></div>' +
        U.kv([
          [L('Recorded weight', 'à¸™à¹‰à¸³à¸«à¸™à¸±à¸à¸—à¸µà¹ˆà¸šà¸±à¸™à¸—à¸¶à¸'), '<span class="num">' + esc(C.fmtKg(w.val || 4)) + '</span>'],
          [L('Locker', 'à¸•à¸¹à¹‰'), '01'],
          [L('Inspection', 'à¸à¸²à¸£à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸š'), U.st('approved')]
        ]) + '</div>' +
        U.banner({ kind: 'info', text: esc(L('If the item changes after inspection, inspection must repeat. Sensor presence cannot prove the item matches the photo.', 'à¸«à¸²à¸à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¹€à¸›à¸¥à¸µà¹ˆà¸¢à¸™à¸«à¸¥à¸±à¸‡à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸š à¸•à¹‰à¸­à¸‡à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¹ƒà¸«à¸¡à¹ˆ à¸à¸²à¸£à¸•à¸£à¸§à¸ˆà¸ˆà¸±à¸šà¸”à¹‰à¸§à¸¢à¹€à¸‹à¹‡à¸™à¹€à¸‹à¸­à¸£à¹Œà¹„à¸¡à¹ˆà¸žà¸´à¸ªà¸¹à¸ˆà¸™à¹Œà¸§à¹ˆà¸²à¸•à¸£à¸‡à¸à¸±à¸šà¸£à¸¹à¸›à¸ à¸²à¸ž')) }) +
        '</div>' +
        '<div class="od-stack" style="--od-gap:16px">' +
        U.ticket({ tx: { id: L('New deposit', 'à¸à¸²à¸£à¸à¸²à¸à¹ƒà¸«à¸¡à¹ˆ'), locker: '01', weight: w.val || 4, depositedAt: C.vnow(), item: 'backpack' }, fee: ex }) +
        U.banner({ kind: 'info', text: esc(L('Billing starts only after the deposit is secured successfully.', 'à¸„à¸´à¸”à¸„à¹ˆà¸²à¸šà¸£à¸´à¸à¸²à¸£à¹€à¸¡à¸·à¹ˆà¸­à¸à¸²à¸£à¸à¸²à¸à¸ªà¸³à¹€à¸£à¹‡à¸ˆà¹à¸¥à¸°à¸›à¸´à¸”à¸¥à¹‡à¸­à¸à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹€à¸—à¹ˆà¸²à¸™à¸±à¹‰à¸™')) }) +
        U.banner({ kind: 'warn', text: esc(L('AI screening is guidance â€” it does not guarantee contents are safe.', 'à¸à¸²à¸£à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸”à¹‰à¸§à¸¢ AI à¹€à¸›à¹‡à¸™à¸„à¸³à¹à¸™à¸°à¸™à¸³ â€” à¹„à¸¡à¹ˆà¸£à¸±à¸šà¸›à¸£à¸°à¸à¸±à¸™à¸§à¹ˆà¸²à¹€à¸™à¸·à¹‰à¸­à¸«à¸²à¸›à¸¥à¸­à¸”à¸ à¸±à¸¢')) }) +
        '</div></div>';
    },
    footer: function () {
      return footer(L('Re-measure', 'à¸Šà¸±à¹ˆà¸‡à¹ƒà¸«à¸¡à¹ˆ'), 'review-remeasure',
        { label: L('Confirm & set PIN', 'à¸¢à¸·à¸™à¸¢à¸±à¸™à¹à¸¥à¸°à¸•à¸±à¹‰à¸‡ PIN') }, 'review-next');
    }
  };

  /* ============ 10 Create pickup PIN ============ */
  screens['10'] = {
    chrome: 'kiosk', title: ['Create pickup PIN', 'à¸•à¸±à¹‰à¸‡à¸£à¸«à¸±à¸ª PIN à¸£à¸±à¸šà¸‚à¸­à¸‡'],
    main: function () {
      g();
      var d = S.dep, len = C.CFG.pinLen;
      var entry = d.pinStage === 2 ? d.pin2 : d.pin;
      return '<div class="reveal split split-b">' +
        '<div class="od-stack" style="--od-gap:16px">' + depStepper('10') +
        '<div style="max-width:260px">' + illo.phone({ check: false }) + '</div>' +
        '<h1 class="h2">' + esc(L('Create your pickup PIN', 'à¸•à¸±à¹‰à¸‡à¸£à¸«à¸±à¸ª PIN à¸£à¸±à¸šà¸‚à¸­à¸‡')) + '</h1>' +
        '<p class="lead">' + esc(L('You will scan your pickup QR and enter this PIN to retrieve. Six digits.', 'à¸„à¸¸à¸“à¸ˆà¸°à¸ªà¹à¸à¸™ QR à¸£à¸±à¸šà¸‚à¸­à¸‡à¹à¸¥à¹‰à¸§à¹ƒà¸ªà¹ˆ PIN à¸™à¸µà¹‰à¹€à¸žà¸·à¹ˆà¸­à¸£à¸±à¸šà¸„à¸·à¸™ à¸«à¸à¸«à¸¥à¸±à¸')) + '</p>' +
        U.banner({ kind: 'info', text: esc(L('The PIN never appears in QR codes, links, logs, or receipts. Only a protected verifier is stored.', 'PIN à¹„à¸¡à¹ˆà¸›à¸£à¸²à¸à¸à¹ƒà¸™ QR à¸¥à¸´à¸‡à¸à¹Œ à¸šà¸±à¸™à¸—à¸¶à¸ à¸«à¸£à¸·à¸­à¹ƒà¸šà¹€à¸ªà¸£à¹‡à¸ˆ à¹€à¸à¹‡à¸šà¹€à¸‰à¸žà¸²à¸°à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸—à¸µà¹ˆà¸›à¹‰à¸­à¸‡à¸à¸±à¸™à¹à¸¥à¹‰à¸§')) }) +
        '</div>' +
        '<div class="card od-stack center" style="--od-gap:20px">' +
        '<div class="caps">' + esc(d.pinStage === 2 ? L('Confirm PIN', 'à¸¢à¸·à¸™à¸¢à¸±à¸™ PIN') : L('Enter a new PIN', 'à¹ƒà¸ªà¹ˆ PIN à¹ƒà¸«à¸¡à¹ˆ')) + '</div>' +
        U.pinDots(len, entry.length, !!d.pinErr) +
        '<div class="pin-mask num" aria-live="polite" aria-label="' + esc(L('PIN entry', 'à¸à¸²à¸£à¹ƒà¸ªà¹ˆ PIN')) + '">' +
        (entry.length ? 'â€¢'.repeat(entry.length) : 'Â·Â·Â·Â·Â·Â·') + '</div>' +
        (d.pinErr ? '<div class="err" role="alert">' + I('alert') + esc(d.pinErr) + '</div>' : '<div class="caption">' + esc(L('Digits are masked as you type', 'à¸‹à¹ˆà¸­à¸™à¸•à¸±à¸§à¹€à¸¥à¸‚à¸‚à¸“à¸°à¸žà¸´à¸¡à¸žà¹Œ')) + '</div>') +
        U.keypad('pin-key', { del: true, clear: true }) +
        '</div></div>';
    },
    footer: function () {
      g();
      var need = C.CFG.pinLen;
      var ready = (S.dep.pinStage === 2 ? S.dep.pin2 : S.dep.pin).length === need;
      return '<div class="action-bar">' +
        U.btn({ label: L('Back', 'à¸à¸¥à¸±à¸š'), act: 'dep-back-review', variant: 'ghost', icon: 'chevL' }) +
        '<span class="grow"></span>' +
        U.btn({ label: S.dep.pinStage === 2 ? L('Confirm PIN', 'à¸¢à¸·à¸™à¸¢à¸±à¸™ PIN') : L('Continue', 'à¸•à¹ˆà¸­à¹„à¸›'), act: 'pin-next', variant: 'primary', icon: 'arrowR',
          disabled: !ready, reason: !ready ? L('Enter all six digits', 'à¹ƒà¸ªà¹ˆà¹ƒà¸«à¹‰à¸„à¸£à¸š 6 à¸«à¸¥à¸±à¸') : null }) + '</div>';
    }
  };

  /* ============ 11 Secure locker ============ */
  screens['11'] = {
    chrome: 'kiosk', title: ['Secure locker', 'à¸›à¸´à¸”à¸¥à¹‡à¸­à¸à¸•à¸¹à¹‰'],
    main: function () {
      g();
      var ack = S.dep.lockAck;
      return '<div class="reveal split split-b">' +
        '<div class="od-stack" style="--od-gap:16px">' + depStepper('11') +
        '<div class="twin-stage"><div class="glow"></div>' + illo.hero({ door: ack === 'ok' ? 'closed' : 'open' }) + '</div>' +
        '<div class="od-row" style="justify-content:center;gap:8px">' +
        '<span class="chip"><span class="dot"></span>' + esc(L('Manual door close required', 'à¸›à¸´à¸”à¸›à¸£à¸°à¸•à¸¹à¸”à¹‰à¸§à¸¢à¸•à¸™à¹€à¸­à¸‡')) + '</span></div></div>' +
        '<div class="od-stack" style="--od-gap:16px">' +
        '<h1 class="h1">' + esc(L('Secure your locker', 'à¸›à¸´à¸”à¸¥à¹‡à¸­à¸à¸•à¸¹à¹‰à¸‚à¸­à¸‡à¸„à¸¸à¸“')) + '</h1>' +
        '<div class="card od-stack" style="--od-gap:10px">' +
        '<label class="check"><input type="checkbox" checked disabled><span>' + I('check') + ' ' + esc(L('Item placed and reviewed', 'à¸§à¸²à¸‡à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¹à¸¥à¸°à¸—à¸§à¸™à¹à¸¥à¹‰à¸§')) + '</span></label>' +
        '<label class="check"><input type="checkbox" checked disabled><span>' + I('check') + ' ' + esc(L('Weight recorded', 'à¸šà¸±à¸™à¸—à¸¶à¸à¸™à¹‰à¸³à¸«à¸™à¸±à¸à¹à¸¥à¹‰à¸§')) + '</span></label>' +
        '<label class="check"><input type="checkbox" checked disabled><span>' + I('check') + ' ' + esc(L('Pickup PIN configured', 'à¸•à¸±à¹‰à¸‡à¸„à¹ˆà¸² PIN à¸£à¸±à¸šà¸‚à¸­à¸‡à¹à¸¥à¹‰à¸§')) + '</span></label></div>' +
        U.banner({ kind: 'info', title: L('Please close the locker door manually', 'à¸à¸£à¸¸à¸“à¸²à¸›à¸´à¸”à¸›à¸£à¸°à¸•à¸¹à¸•à¸¹à¹‰à¸”à¹‰à¸§à¸¢à¸•à¸™à¹€à¸­à¸‡'), text: esc(L('Then confirm. The gateway revalidates state before requesting the lock command.', 'à¹€à¸¡à¸·à¹ˆà¸­à¸›à¸´à¸”à¹à¸¥à¹‰à¸§à¸¢à¸·à¸™à¸¢à¸±à¸™ à¹€à¸à¸•à¹€à¸§à¸¢à¹Œà¸ˆà¸°à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸ªà¸–à¸²à¸™à¸°à¸à¹ˆà¸­à¸™à¸ªà¹ˆà¸‡à¸„à¸³à¸ªà¸±à¹ˆà¸‡à¸¥à¹‡à¸­à¸')) }) +
        (ack === 'wait' ? '<div class="od-row">' + U.progressLine() + '<span class="small">' + esc(L('Requesting lock commandâ€¦', 'à¸à¸³à¸¥à¸±à¸‡à¸‚à¸­à¸„à¸³à¸ªà¸±à¹ˆà¸‡à¸¥à¹‡à¸­à¸â€¦')) + '</span></div>' : '') +
        (ack === 'ok' ? U.banner({ kind: 'ok', title: L('Storage activated', 'à¹€à¸›à¸´à¸”à¹ƒà¸Šà¹‰à¸‡à¸²à¸™à¸à¸²à¸£à¸à¸²à¸à¹à¸¥à¹‰à¸§'), text: esc(L('Lock command acknowledged. Physical door status is not measured. Billing and storage are now active.', 'à¸¢à¸·à¸™à¸¢à¸±à¸™à¸£à¸±à¸šà¸„à¸³à¸ªà¸±à¹ˆà¸‡à¸¥à¹‡à¸­à¸à¹à¸¥à¹‰à¸§ à¹„à¸¡à¹ˆà¸¡à¸µà¸à¸²à¸£à¸§à¸±à¸”à¸•à¸³à¹à¸«à¸™à¹ˆà¸‡à¸›à¸£à¸°à¸•à¸¹à¸ˆà¸£à¸´à¸‡ à¹€à¸£à¸´à¹ˆà¸¡à¸„à¸´à¸”à¸„à¹ˆà¸²à¸šà¸£à¸´à¸à¸²à¸£à¹à¸¥à¸°à¹€à¸›à¸´à¸”à¹ƒà¸Šà¹‰à¸‡à¸²à¸™à¸à¸²à¸£à¸à¸²à¸à¹à¸¥à¹‰à¸§')) }) : '') +
        (ack === 'fail' || ack === 'timeout' ? U.banner({ kind: 'danger', title: L('Lock not confirmed', 'à¸¢à¸·à¸™à¸¢à¸±à¸™à¸à¸²à¸£à¸¥à¹‡à¸­à¸à¹„à¸¡à¹ˆà¹„à¸”à¹‰'), text: esc(L('Reservation stays in recovery â€” never marked available automatically. Reconcile before any retry.', 'à¸à¸²à¸£à¸ˆà¸­à¸‡à¸¢à¸±à¸‡à¸„à¸‡à¸ªà¸–à¸²à¸™à¸°à¸à¸¹à¹‰à¸„à¸·à¸™ â€” à¹„à¸¡à¹ˆà¸–à¸¹à¸à¸—à¸³à¹ƒà¸«à¹‰à¸§à¹ˆà¸²à¸‡à¸­à¸±à¸•à¹‚à¸™à¸¡à¸±à¸•à¸´ à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸à¹ˆà¸­à¸™à¸¥à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆ')) }) : '') +
        (ack !== 'ok' ? U.protoBar([{ label: L('I have closed the door', 'à¸‰à¸±à¸™à¸›à¸´à¸”à¸›à¸£à¸°à¸•à¸¹à¹à¸¥à¹‰à¸§'), act: 'secure-confirm', variant: 'primary' }]) : '') +
        (ack === 'fail' || ack === 'timeout' ? U.protoBar([{ label: L('Reconcile & retry lock', 'à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¹à¸¥à¸°à¸¥à¸­à¸‡à¸¥à¹‡à¸­à¸à¹ƒà¸«à¸¡à¹ˆ'), act: 'secure-confirm', variant: 'outline' }],
          L('Command/device state must reconcile first', 'à¸•à¹‰à¸­à¸‡à¹ƒà¸«à¹‰à¸ªà¸–à¸²à¸™à¸°à¸•à¸£à¸‡à¸à¸±à¸™à¸à¹ˆà¸­à¸™')) : '') +
        '</div></div>';
    },
    footer: function () {
      g();
      var ack = S.dep.lockAck;
      if (ack === 'ok') return '<div class="action-bar"><span class="grow"></span>' +
        U.btn({ label: L('Continue', 'à¸•à¹ˆà¸­à¹„à¸›'), act: 'secure-next', variant: 'primary', icon: 'arrowR' }) + '</div>';
      return '<div class="action-bar">' +
        U.btn({ label: L('Back', 'à¸à¸¥à¸±à¸š'), act: 'dep-back-pin', variant: 'ghost', icon: 'chevL', disabled: ack === 'wait', reason: ack === 'wait' ? L('Command in flight', 'à¸¡à¸µà¸„à¸³à¸ªà¸±à¹ˆà¸‡à¸à¸³à¸¥à¸±à¸‡à¸”à¸³à¹€à¸™à¸´à¸™à¸à¸²à¸£') : null }) +
        '<span class="grow"></span>' +
        U.btn({ label: ack === 'wait' ? L('Securingâ€¦', 'à¸à¸³à¸¥à¸±à¸‡à¸¥à¹‡à¸­à¸â€¦') : L('Confirm & lock', 'à¸¢à¸·à¸™à¸¢à¸±à¸™à¹à¸¥à¸°à¸¥à¹‡à¸­à¸'), act: ack === 'wait' ? 'noop' : 'secure-confirm', variant: 'primary', icon: 'lock', loading: ack === 'wait', disabled: ack === 'wait' }) + '</div>';
    }
  };

  /* ============ 12 Deposit successful & claim ============ */
  screens['12'] = {
    chrome: 'kiosk', title: ['Deposit successful â€” claim', 'à¸à¸²à¸à¸ªà¸³à¹€à¸£à¹‡à¸ˆ â€” à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œ'],
    main: function () {
      g();
      var claim = S.demo.claim;
      var tx = C.activeTx();
      var url = (window.LocklyLive && window.LocklyLive.active ? window.LocklyLive.claimUrl(tx) : null) || ('https://lockly.demo/c/' + (tx ? tx.claimTok : 'CL-new'));
      return '<div class="reveal split">' +
        '<div class="od-stack" style="--od-gap:16px">' + depStepper('12') +
        '<div class="success-check">' + I('check') + '</div>' +
        '<h1 class="h1">' + esc(L('Deposit complete!', 'à¸à¸²à¸à¸ªà¸³à¹€à¸£à¹‡à¸ˆ!')) + '</h1>' +
        '<div style="max-width:280px;justify-self:center">' + illo.handoff() + '</div>' +
        (tx ? U.kv([
          [L('Storage ID', 'à¹€à¸¥à¸‚à¸—à¸µà¹ˆà¸à¸²à¸£à¸à¸²à¸'), '<span class="num">' + esc(tx.id) + '</span>'],
          [L('Locker', 'à¸•à¸¹à¹‰'), esc(tx.locker)],
          [L('Weight', 'à¸™à¹‰à¸³à¸«à¸™à¸±à¸'), '<span class="num">' + esc(C.fmtKg(tx.weight)) + '</span>']
        ]) : '') +
        U.banner({ kind: 'info', text: esc(L('Scan this code on your phone to claim ownership â€” no account needed.', 'à¸ªà¹à¸à¸™à¸£à¸«à¸±à¸ªà¸™à¸µà¹‰à¸šà¸™à¹‚à¸—à¸£à¸¨à¸±à¸žà¸—à¹Œà¹€à¸žà¸·à¹ˆà¸­à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œà¸„à¸§à¸²à¸¡à¹€à¸›à¹‡à¸™à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡ â€” à¹„à¸¡à¹ˆà¸•à¹‰à¸­à¸‡à¸ªà¸¡à¸±à¸„à¸£à¸šà¸±à¸à¸Šà¸µ')) }) +
        '</div>' +
        '<div class="card od-stack center" style="--od-gap:16px">' +
        '<div class="caps">' + esc(L('One-time claim QR', 'QR à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œà¸„à¸£à¸±à¹‰à¸‡à¹€à¸”à¸µà¸¢à¸§')) + '</div>' +
        (claim === 'claimed'
          ? '<div class="success-check">' + I('shield') + '</div><div class="strong">' + esc(L('Ownership claimed on phone', 'à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œà¸„à¸§à¸²à¸¡à¹€à¸›à¹‡à¸™à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡à¸šà¸™à¹‚à¸—à¸£à¸¨à¸±à¸žà¸—à¹Œà¹à¸¥à¹‰à¸§')) + '</div>' +
            '<div class="small">' + esc(L('Your private recovery code is on your phone only.', 'à¸£à¸«à¸±à¸ªà¸à¸¹à¹‰à¸„à¸·à¸™à¸ªà¹ˆà¸§à¸™à¸•à¸±à¸§à¸­à¸¢à¸¹à¹ˆà¸šà¸™à¹‚à¸—à¸£à¸¨à¸±à¸žà¸—à¹Œà¸‚à¸­à¸‡à¸„à¸¸à¸“à¹€à¸—à¹ˆà¸²à¸™à¸±à¹‰à¸™')) + '</div>'
          : claim === 'expired'
            ? U.banner({ kind: 'warn', title: L('Claim link expired', 'à¸¥à¸´à¸‡à¸à¹Œà¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œà¸«à¸¡à¸”à¸­à¸²à¸¢à¸¸'), text: esc(L('Reissue requires a verified recovery path â€” storage stays active and safe.', 'à¸à¸²à¸£à¸­à¸­à¸à¹ƒà¸«à¸¡à¹ˆà¸•à¹‰à¸­à¸‡à¸œà¹ˆà¸²à¸™à¸Šà¹ˆà¸­à¸‡à¸—à¸²à¸‡à¸à¸¹à¹‰à¸„à¸·à¸™à¸—à¸µà¹ˆà¸¢à¸·à¸™à¸¢à¸±à¸™à¹à¸¥à¹‰à¸§ â€” à¸à¸²à¸£à¸à¸²à¸à¸¢à¸±à¸‡à¸­à¸¢à¸¹à¹ˆà¸­à¸¢à¹ˆà¸²à¸‡à¸›à¸¥à¸­à¸”à¸ à¸±à¸¢')) })
            : claim === 'error'
              ? U.banner({ kind: 'danger', title: L('Network error', 'à¹€à¸„à¸£à¸·à¸­à¸‚à¹ˆà¸²à¸¢à¸‚à¸±à¸”à¸‚à¹‰à¸­à¸‡'), text: esc(L('The kiosk will update only after the backend confirms. Retry when reconnected.', 'à¸•à¸¹à¹‰à¸ˆà¸°à¸­à¸±à¸›à¹€à¸”à¸•à¹€à¸¡à¸·à¹ˆà¸­à¸£à¸°à¸šà¸šà¸¢à¸·à¸™à¸¢à¸±à¸™à¹€à¸—à¹ˆà¸²à¸™à¸±à¹‰à¸™ à¸¥à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆà¹€à¸¡à¸·à¹ˆà¸­à¹€à¸Šà¸·à¹ˆà¸­à¸¡à¸•à¹ˆà¸­à¸­à¸µà¸à¸„à¸£à¸±à¹‰à¸‡')) })
              : '<div class="qr-frame">' + window.LocklyQR.svg(url, { label: L('Claim QR', 'QR à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œ') }) + '</div>' +
                '<div class="small">' + esc(L('Open with any phone camera', 'à¹€à¸›à¸´à¸”à¸”à¹‰à¸§à¸¢à¸à¸¥à¹‰à¸­à¸‡à¹‚à¸—à¸£à¸¨à¸±à¸žà¸—à¹Œà¸—à¸±à¹ˆà¸§à¹„à¸›')) + '</div>' +
                '<div class="od-row" style="justify-content:center">' + U.progressLine() + '<span class="small">' + esc(L('Waiting for claimâ€¦', 'à¸£à¸­à¸à¸²à¸£à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œâ€¦')) + '</span></div>') +
        U.protoBar([
          { label: L('Open claim on phone', 'à¹€à¸›à¸´à¸”à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œà¸šà¸™à¸¡à¸·à¸­à¸–à¸·à¸­'), act: 'claim-open', variant: 'primary', icon: 'phone' },
          { label: L('Simulate expiry', 'à¸ˆà¸³à¸¥à¸­à¸‡à¸«à¸¡à¸”à¸­à¸²à¸¢à¸¸'), act: 'claim-expire', variant: 'outline' }
        ], L('Claim QR â‰  pickup QR â€” different tokens', 'QR à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œ â‰  QR à¸£à¸±à¸šà¸‚à¸­à¸‡ â€” à¸•à¹ˆà¸²à¸‡à¸à¸±à¸™')) +
        '</div></div>';
    },
    footer: function () {
      g();
      var claimed = S.demo.claim === 'claimed';
      return '<div class="action-bar"><span class="grow"></span>' +
        (claimed
          ? U.btn({ label: L('Done â€” welcome', 'à¹€à¸ªà¸£à¹‡à¸ˆà¸ªà¸´à¹‰à¸™ â€” à¸à¸¥à¸±à¸šà¸«à¸™à¹‰à¸²à¹à¸£à¸'), act: 'claim-done', variant: 'primary', icon: 'check' })
          : U.btn({ label: L('Done â€” welcome', 'à¹€à¸ªà¸£à¹‡à¸ˆà¸ªà¸´à¹‰à¸™ â€” à¸à¸¥à¸±à¸šà¸«à¸™à¹‰à¸²à¹à¸£à¸'), act: 'claim-done', variant: 'outline', icon: 'check' })) + '</div>';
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
    if (C.locker01().status !== 'available') { C.toast(L('No safe available locker', 'à¹„à¸¡à¹ˆà¸¡à¸µà¸•à¸¹à¹‰à¸§à¹ˆà¸²à¸‡à¸—à¸µà¹ˆà¸›à¸¥à¸­à¸”à¸ à¸±à¸¢'), 'err'); return; }
    resetDep(); C.go('03');
  };
  acts['k-retrieve'] = function () {
    g();
    S.ret = { step: '13', scanned: false, pin: '', pinTries: 0, pinErr: '', quoteAt: 0, unlock: 'idle', removal: 'none', lockAck: 'wait', doneId: null, paidAdv: false, scanState: null, unT: false };
    C.go('13');
  };
  acts['k-help'] = function () { S.modal = 'help'; C.render(); };
  acts['k-price'] = function () { S.modal = 'price'; C.render(); };
  acts['k-reset-flows'] = function () { resetDep(); acts['k-retrieve'](); resetDep(); S.ret.step = '13'; C.toast(L('Flows reset for demo', 'à¸£à¸µà¹€à¸‹à¹‡à¸•à¸‚à¸±à¹‰à¸™à¸•à¸­à¸™à¹€à¸žà¸·à¹ˆà¸­à¸ªà¸²à¸˜à¸´à¸•')); C.go('02'); };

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
    g(); S.modal = null; resetDep(); C.toast(L('Deposit cancelled safely', 'à¸¢à¸à¹€à¸¥à¸´à¸à¸à¸²à¸£à¸à¸²à¸à¸­à¸¢à¹ˆà¸²à¸‡à¸›à¸¥à¸­à¸”à¸ à¸±à¸¢')); C.go('02');
  };
  acts['dep-back-guide'] = function () { C.go('04'); };
  acts['dep-back-cam'] = function () { g(); S.dep.cam = 'idle'; C.go('05'); };

  acts['cam-capture'] = function () {
    g();
    if (S.demo.cam === 'unavailable') { C.toast(L('Camera unavailable', 'à¸à¸¥à¹‰à¸­à¸‡à¹ƒà¸Šà¹‰à¸‡à¸²à¸™à¹„à¸¡à¹ˆà¹„à¸”à¹‰'), 'err'); return; }
    S.dep.cam = 'counting'; S.dep.capN = 3; C.render();
    var tick = function () {
      g();
      if (S.dep.cam !== 'counting') return;
      if (S.dep.capN > 1) { S.dep.capN--; C.render(); window.setTimeout(tick, 900); }
      else { S.dep.cam = 'captured'; C.render(); }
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

  acts['w-remeasure'] = function () { C.toast(L('Reading refreshed', 'à¸­à¸±à¸›à¹€à¸”à¸•à¸„à¹ˆà¸²à¹à¸¥à¹‰à¸§')); C.render(); };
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
      S.dep.pinErr = L('PINs do not match â€” enter again', 'PIN à¹„à¸¡à¹ˆà¸•à¸£à¸‡à¸à¸±à¸™ â€” à¸à¸£à¸¸à¸“à¸²à¹ƒà¸ªà¹ˆà¸­à¸µà¸à¸„à¸£à¸±à¹‰à¸‡');
      S.dep.pin2 = ''; C.render(); return;
    }
    S.dep.pinErr = ''; C.toast(L('PIN configured (verifier stored)', 'à¸•à¸±à¹‰à¸‡à¸„à¹ˆà¸² PIN à¹à¸¥à¹‰à¸§ (à¹€à¸à¹‡à¸šà¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸š)')); C.go('11');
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
    S.db.inspections.unshift({ id: 'IN-0913', tx: id, at: now, result: 'approved', label: { en: 'Backpack', th: 'à¹€à¸›à¹‰' }, conf: 0.94, ms: 1760 });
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
    C.toast(L('Welcome back â€” storage is in My Storage', 'à¸¢à¸´à¸™à¸”à¸µà¸•à¹‰à¸­à¸™à¸£à¸±à¸š â€” à¸à¸²à¸£à¸à¸²à¸à¸­à¸¢à¸¹à¹ˆà¹ƒà¸™à¸£à¸²à¸¢à¸à¸²à¸£à¸‚à¸­à¸‡à¸‰à¸±à¸™'));
    C.go('02');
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
      [L('Do I need an account?', 'à¸•à¹‰à¸­à¸‡à¸ªà¸¡à¸±à¸„à¸£à¸šà¸±à¸à¸Šà¸µà¹„à¸«à¸¡?'),
        L('No. Ordinary users have no account â€” you claim ownership from the kiosk QR on your phone.', 'à¹„à¸¡à¹ˆà¸•à¹‰à¸­à¸‡ à¸œà¸¹à¹‰à¹ƒà¸Šà¹‰à¸—à¸±à¹ˆà¸§à¹„à¸›à¹„à¸¡à¹ˆà¸¡à¸µà¸šà¸±à¸à¸Šà¸µ â€” à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œà¸„à¸§à¸²à¸¡à¹€à¸›à¹‡à¸™à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡à¸ˆà¸²à¸ QR à¸—à¸µà¹ˆà¸•à¸¹à¹‰ à¸šà¸™à¹‚à¸—à¸£à¸¨à¸±à¸žà¸—à¹Œà¸‚à¸­à¸‡à¸„à¸¸à¸“')],
      [L('Is the payment real?', 'à¸Šà¸³à¸£à¸°à¹€à¸‡à¸´à¸™à¸ˆà¸£à¸´à¸‡à¹„à¸«à¸¡?'),
        L('No. Every payment in this prototype is simulated â€” no real money moves and there is no bank app.', 'à¹„à¸¡à¹ˆà¸ˆà¸£à¸´à¸‡ à¸à¸²à¸£à¸Šà¸³à¸£à¸°à¹€à¸‡à¸´à¸™à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸”à¹ƒà¸™à¸•à¹‰à¸™à¹à¸šà¸šà¹€à¸›à¹‡à¸™à¸à¸²à¸£à¸ˆà¸³à¸¥à¸­à¸‡ â€” à¹„à¸¡à¹ˆà¸¡à¸µà¹€à¸‡à¸´à¸™à¸ˆà¸£à¸´à¸‡à¹à¸¥à¸°à¹„à¸¡à¹ˆà¹ƒà¸Šà¹ˆà¹à¸­à¸›à¸˜à¸™à¸²à¸„à¸²à¸£')],
      [L('What if the locker will not open?', 'à¸«à¸²à¸à¸•à¸¹à¹‰à¹€à¸›à¸´à¸”à¹„à¸¡à¹ˆà¹„à¸”à¹‰?'),
        L('Stay on screen and follow the guided recovery â€” do not force the door. The attendant can assist (fixture).', 'à¸­à¸¢à¸¹à¹ˆà¸«à¸™à¹‰à¸²à¸ˆà¸­à¹à¸¥à¸°à¸—à¸³à¸•à¸²à¸¡à¸‚à¸±à¹‰à¸™à¸•à¸­à¸™à¸à¸¹à¹‰à¸„à¸·à¸™ â€” à¸­à¸¢à¹ˆà¸²à¸à¸·à¸™à¸›à¸£à¸°à¸•à¸¹ à¹€à¸ˆà¹‰à¸²à¸«à¸™à¹‰à¸²à¸—à¸µà¹ˆà¸Šà¹ˆà¸§à¸¢à¹„à¸”à¹‰ (à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸ˆà¸³à¸¥à¸­à¸‡)')],
      [L('Where is my PIN stored?', 'PIN à¹€à¸à¹‡à¸šà¹„à¸§à¹‰à¸—à¸µà¹ˆà¹„à¸«à¸™?'),
        L('Only a protected verifier is stored server-side. Your PIN never appears in QR codes, links, receipts or logs.', 'à¹€à¸à¹‡à¸šà¹€à¸‰à¸žà¸²à¸°à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸—à¸µà¹ˆà¸›à¹‰à¸­à¸‡à¸à¸±à¸™à¸šà¸™à¹€à¸‹à¸´à¸£à¹Œà¸Ÿà¹€à¸§à¸­à¸£à¹Œ PIN à¹„à¸¡à¹ˆà¸›à¸£à¸²à¸à¸à¹ƒà¸™ QR à¸¥à¸´à¸‡à¸à¹Œ à¹ƒà¸šà¹€à¸ªà¸£à¹‡à¸ˆ à¸«à¸£à¸·à¸­à¸šà¸±à¸™à¸—à¸¶à¸')]
    ];
    return U.modal('m-help', L('Help & how to use', 'à¸§à¸´à¸˜à¸µà¹ƒà¸Šà¹‰à¸‡à¸²à¸™à¹à¸¥à¸°à¸Šà¹ˆà¸§à¸¢à¹€à¸«à¸¥à¸·à¸­'), [
      sec('package', L('How to deposit', 'à¸§à¸´à¸˜à¸µà¸à¸²à¸à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡'),
        steps([
          L('Tap Deposit on the main menu.', 'à¹à¸•à¸° à¸à¸²à¸à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡ à¸—à¸µà¹ˆà¹€à¸¡à¸™à¸¹à¸«à¸¥à¸±à¸'),
          L('Choose Locker 01 and confirm.', 'à¹€à¸¥à¸·à¸­à¸à¸•à¸¹à¹‰ 01 à¹à¸¥à¹‰à¸§à¸¢à¸·à¸™à¸¢à¸±à¸™'),
          L('Read the item guidelines and tick the checkbox.', 'à¸­à¹ˆà¸²à¸™à¸‚à¹‰à¸­à¸à¸³à¸«à¸™à¸”à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¹à¸¥à¹‰à¸§à¸—à¸³à¹€à¸„à¸£à¸·à¹ˆà¸­à¸‡à¸«à¸¡à¸²à¸¢'),
          L('Photograph the item â€” center it in the frame.', 'à¸–à¹ˆà¸²à¸¢à¸ à¸²à¸žà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡ â€” à¸§à¸²à¸‡à¹ƒà¸«à¹‰à¸­à¸¢à¸¹à¹ˆà¸à¸¥à¸²à¸‡à¸à¸£à¸­à¸š'),
          L('Wait for the AI inspection to finish.', 'à¸£à¸­à¸à¸²à¸£à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸”à¹‰à¸§à¸¢ AI à¹€à¸ªà¸£à¹‡à¸ˆà¸ªà¸´à¹‰à¸™'),
          L('Open the locker when it unlocks and place the item inside.', 'à¹€à¸¡à¸·à¹ˆà¸­à¸•à¸¹à¹‰à¸›à¸¥à¸”à¸¥à¹‡à¸­à¸ à¹ƒà¸«à¹‰à¹€à¸›à¸´à¸”à¹à¸¥à¸°à¸§à¸²à¸‡à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸”à¹‰à¸²à¸™à¹ƒà¸™'),
          L('Confirm the stable weight, review the price, and set a 6-digit PIN.', 'à¸¢à¸·à¸™à¸¢à¸±à¸™à¸™à¹‰à¸³à¸«à¸™à¸±à¸à¸„à¸‡à¸—à¸µà¹ˆ à¸—à¸§à¸™à¸£à¸²à¸„à¸² à¹à¸¥à¹‰à¸§à¸•à¸±à¹‰à¸‡ PIN 6 à¸«à¸¥à¸±à¸'),
          L('Close the door manually and confirm to secure the locker.', 'à¸›à¸´à¸”à¸›à¸£à¸°à¸•à¸¹à¸”à¹‰à¸§à¸¢à¸•à¸™à¹€à¸­à¸‡à¹à¸¥à¹‰à¸§à¸¢à¸·à¸™à¸¢à¸±à¸™à¹€à¸žà¸·à¹ˆà¸­à¸¥à¹‡à¸­à¸à¸•à¸¹à¹‰')
        ])),
      sec('scan', L('How to retrieve', 'à¸§à¸´à¸˜à¸µà¸£à¸±à¸šà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸„à¸·à¸™'),
        steps([
          L('Tap Retrieve on the main menu.', 'à¹à¸•à¸° à¸£à¸±à¸šà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸„à¸·à¸™ à¸—à¸µà¹ˆà¹€à¸¡à¸™à¸¹à¸«à¸¥à¸±à¸'),
          L('Show your pickup QR from My Storage to the scanner.', 'à¹à¸ªà¸”à¸‡ QR à¸£à¸±à¸šà¸‚à¸­à¸‡à¸ˆà¸²à¸à¸«à¸™à¹‰à¸²à¸£à¸²à¸¢à¸à¸²à¸£à¸‚à¸­à¸‡à¸‰à¸±à¸™à¸—à¸µà¹ˆà¸ªà¹à¸à¸™à¹€à¸™à¸­à¸£à¹Œ'),
          L('Enter your 6-digit pickup PIN.', 'à¹ƒà¸ªà¹ˆ PIN à¸£à¸±à¸šà¸‚à¸­à¸‡ 6 à¸«à¸¥à¸±à¸'),
          L('Pay the simulated fee â€” scan the payment QR with your phone camera.', 'à¸Šà¸³à¸£à¸°à¸„à¹ˆà¸²à¸šà¸£à¸´à¸à¸²à¸£à¸ˆà¸³à¸¥à¸­à¸‡ â€” à¸ªà¹à¸à¸™ QR à¸Šà¸³à¸£à¸°à¹€à¸‡à¸´à¸™à¸”à¹‰à¸§à¸¢à¸à¸¥à¹‰à¸­à¸‡à¹‚à¸—à¸£à¸¨à¸±à¸žà¸—à¹Œ'),
          L('Open the locker and take your item out.', 'à¹€à¸›à¸•à¸¹à¹‰à¹à¸¥à¹‰à¸§à¸™à¸³à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸­à¸­à¸'),
          L('Close the door and confirm to finish â€” your receipt is saved to History.', 'à¸›à¸´à¸”à¸›à¸£à¸°à¸•à¸¹à¹à¸¥à¹‰à¸§à¸¢à¸·à¸™à¸¢à¸±à¸™à¹€à¸žà¸·à¹ˆà¸­à¸ˆà¸š â€” à¹ƒà¸šà¹€à¸ªà¸£à¹‡à¸ˆà¸–à¸¹à¸à¸šà¸±à¸™à¸—à¸¶à¸à¹ƒà¸™à¸›à¸£à¸°à¸§à¸±à¸•à¸´')
        ])),
      sec('shield', L('Claim ownership on your phone', 'à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œà¸„à¸§à¸²à¸¡à¹€à¸›à¹‡à¸™à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡à¸šà¸™à¸¡à¸·à¸­à¸–à¸·à¸­'),
        p(L('After a deposit the kiosk shows a one-time claim QR. Open it with your phone camera to become the owner â€” no account needed. Your private recovery code appears once on your phone; save it somewhere secure.', 'à¸«à¸¥à¸±à¸‡à¸à¸²à¸à¸ªà¸³à¹€à¸£à¹‡à¸ˆ à¸•à¸¹à¹‰à¸ˆà¸°à¹à¸ªà¸”à¸‡ QR à¸£à¸±à¸šà¸ªà¸´à¸—à¸˜à¸´à¹Œà¸„à¸£à¸±à¹‰à¸‡à¹€à¸”à¸µà¸¢à¸§ à¹€à¸›à¸´à¸”à¸”à¹‰à¸§à¸¢à¸à¸¥à¹‰à¸­à¸‡à¹‚à¸—à¸£à¸¨à¸±à¸žà¸—à¹Œà¹€à¸žà¸·à¹ˆà¸­à¹€à¸›à¹‡à¸™à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡ â€” à¹„à¸¡à¹ˆà¸•à¹‰à¸­à¸‡à¸ªà¸¡à¸±à¸„à¸£à¸šà¸±à¸à¸Šà¸µ à¸£à¸«à¸±à¸ªà¸à¸¹à¹‰à¸„à¸·à¸™à¸ªà¹ˆà¸§à¸™à¸•à¸±à¸§à¹à¸ªà¸”à¸‡à¸„à¸£à¸±à¹‰à¸‡à¹€à¸”à¸µà¸¢à¸§à¸šà¸™à¹‚à¸—à¸£à¸¨à¸±à¸žà¸—à¹Œ à¸šà¸±à¸™à¸—à¸¶à¸à¹„à¸§à¹‰à¹ƒà¸™à¸—à¸µà¹ˆà¸›à¸¥à¸­à¸”à¸ à¸±à¸¢'))),
      sec('qrcode', L('Pickup QR and PIN', 'QR à¸£à¸±à¸šà¸‚à¸­à¸‡à¹à¸¥à¸° PIN'),
        p(L('Show Pickup QR in the app is your ticket at the kiosk. The QR alone never unlocks â€” you also enter your separate 6-digit PIN. The QR refreshes for safety; an already-accepted session stays valid.', 'à¹à¸ªà¸”à¸‡ QR à¸£à¸±à¸šà¸‚à¸­à¸‡à¹ƒà¸™à¹à¸­à¸›à¸„à¸·à¸­à¸•à¸±à¹‹à¸§à¸‚à¸­à¸‡à¸„à¸¸à¸“à¸—à¸µà¹ˆà¸•à¸¹à¹‰ QR à¸­à¸¢à¹ˆà¸²à¸‡à¹€à¸”à¸µà¸¢à¸§à¹„à¸¡à¹ˆà¸›à¸¥à¸”à¸¥à¹‡à¸­à¸ â€” à¸•à¹‰à¸­à¸‡à¹ƒà¸ªà¹ˆ PIN 6 à¸«à¸¥à¸±à¸à¸‚à¸­à¸‡à¸„à¸¸à¸“à¸”à¹‰à¸§à¸¢ QR à¸£à¸µà¹€à¸Ÿà¸£à¸Šà¹€à¸žà¸·à¹ˆà¸­à¸„à¸§à¸²à¸¡à¸›à¸¥à¸­à¸”à¸ à¸±à¸¢ à¹€à¸‹à¸ªà¸Šà¸±à¸™à¸—à¸µà¹ˆà¸£à¸±à¸šà¹„à¸§à¹‰à¹à¸¥à¹‰à¸§à¸¢à¸±à¸‡à¹ƒà¸Šà¹‰à¹„à¸”à¹‰'))),
      sec('share', L('Share storage access', 'à¹à¸Šà¸£à¹Œà¸ªà¸´à¸—à¸˜à¸´à¹Œà¸à¸²à¸£à¸à¸²à¸'),
        p(L('From Storage Details you can create a share link with a nickname and revoke it any time. Send your PIN separately â€” links and QR codes never contain the PIN. Shared friends can view, pay and retrieve, but cannot manage ownership.', 'à¸ˆà¸²à¸à¸«à¸™à¹‰à¸²à¸£à¸²à¸¢à¸¥à¸°à¹€à¸­à¸µà¸¢à¸”à¸à¸²à¸£à¸à¸²à¸ à¸ªà¸£à¹‰à¸²à¸‡à¸¥à¸´à¸‡à¸à¹Œà¹à¸Šà¸£à¹Œà¸žà¸£à¹‰à¸­à¸¡à¸Šà¸·à¹ˆà¸­à¹€à¸¥à¹ˆà¸™à¹à¸¥à¸°à¹€à¸žà¸´à¸à¸–à¸­à¸™à¹„à¸”à¹‰à¸—à¸¸à¸à¹€à¸¡à¸·à¹ˆà¸­ à¸ªà¹ˆà¸‡ PIN à¹à¸¢à¸à¸•à¹ˆà¸²à¸‡à¸«à¸²à¸ â€” à¸¥à¸´à¸‡à¸à¹Œà¹à¸¥à¸° QR à¹„à¸¡à¹ˆà¹€à¸„à¸¢à¸¡à¸µ PIN à¹€à¸žà¸·à¹ˆà¸­à¸™à¸—à¸µà¹ˆà¹à¸Šà¸£à¹Œà¸”à¸¹ à¸Šà¸³à¸£à¸° à¹à¸¥à¸°à¸£à¸±à¸šà¸‚à¸­à¸‡à¹„à¸”à¹‰ à¹à¸•à¹ˆà¸ˆà¸±à¸”à¸à¸²à¸£à¸„à¸§à¸²à¸¡à¹€à¸›à¹‡à¸™à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡à¹„à¸¡à¹ˆà¹„à¸”à¹‰'))),
      sec('card', L('How simulated payment works', 'à¸à¸²à¸£à¸Šà¸³à¸£à¸°à¹€à¸‡à¸´à¸™à¸ˆà¸³à¸¥à¸­à¸‡à¸—à¸³à¸‡à¸²à¸™à¸­à¸¢à¹ˆà¸²à¸‡à¹„à¸£'),
        p(L('At retrieval the kiosk shows a payment QR that opens Lockly mock checkout on your phone. Confirm once â€” the amount and billing end freeze, and you are never charged twice. This is not PromptPay or a bank transfer.', 'à¸‚à¸“à¸°à¸£à¸±à¸šà¸„à¸·à¸™ à¸•à¸¹à¹‰à¹à¸ªà¸”à¸‡ QR à¸Šà¸³à¸£à¸°à¹€à¸‡à¸´à¸™à¸—à¸µà¹ˆà¹€à¸›à¸´à¸”à¸«à¸™à¹‰à¸²à¸Šà¸³à¸£à¸°à¹€à¸‡à¸´à¸™à¸ˆà¸³à¸¥à¸­à¸‡à¸šà¸™à¹‚à¸—à¸£à¸¨à¸±à¸žà¸—à¹Œ à¸¢à¸·à¸™à¸¢à¸±à¸™à¸„à¸£à¸±à¹‰à¸‡à¹€à¸”à¸µà¸¢à¸§ â€” à¸ˆà¸³à¸™à¸§à¸™à¹€à¸‡à¸´à¸™à¹à¸¥à¸°à¹€à¸§à¸¥à¸²à¸ªà¸´à¹‰à¸™à¸ªà¸¸à¸”à¸„à¹ˆà¸²à¸šà¸£à¸´à¸à¸²à¸£à¸–à¸¹à¸à¸à¸³à¸«à¸™à¸” à¹à¸¥à¸°à¹„à¸¡à¹ˆà¹€à¸£à¸µà¸¢à¸à¹€à¸à¹‡à¸šà¸‹à¹‰à¸³ à¹„à¸¡à¹ˆà¹ƒà¸Šà¹ˆ PromptPay à¸«à¸£à¸·à¸­à¸à¸²à¸£à¹‚à¸­à¸™à¸˜à¸™à¸²à¸„à¸²à¸£'))),
      sec('life', L('If you lose access', 'à¸«à¸²à¸à¸—à¸³à¸ªà¸´à¸—à¸˜à¸´à¹Œà¸à¸²à¸£à¹€à¸‚à¹‰à¸²à¸–à¸¶à¸‡à¸«à¸²à¸¢'),
        p(L('Use Recover access: enter your recovery code, transfer from a trusted device, or request assisted recovery with independent evidence reviewed by an administrator. A storage ID or item photo alone never proves ownership.', 'à¹ƒà¸Šà¹‰ à¸à¸¹à¹‰à¸„à¸·à¸™à¸ªà¸´à¸—à¸˜à¸´à¹Œ: à¹ƒà¸ªà¹ˆà¸£à¸«à¸±à¸ªà¸à¸¹à¹‰à¸„à¸·à¸™ à¹‚à¸­à¸™à¸ˆà¸²à¸à¸­à¸¸à¸›à¸à¸£à¸“à¹Œà¹€à¸Šà¸·à¹ˆà¸­à¸–à¸·à¸­ à¸«à¸£à¸·à¸­à¸‚à¸­à¸à¸²à¸£à¸à¸¹à¹‰à¸„à¸·à¸™à¹à¸šà¸šà¸Šà¹ˆà¸§à¸¢à¹€à¸«à¸¥à¸·à¸­à¸žà¸£à¹‰à¸­à¸¡à¸«à¸¥à¸±à¸à¸à¸²à¸™à¸­à¸´à¸ªà¸£à¸°à¸—à¸µà¹ˆà¹à¸­à¸”à¸¡à¸´à¸™à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸š à¹€à¸¥à¸‚à¸—à¸µà¹ˆà¸à¸²à¸£à¸à¸²à¸à¸«à¸£à¸·à¸­à¸£à¸¹à¸›à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸­à¸¢à¹ˆà¸²à¸‡à¹€à¸”à¸µà¸¢à¸§à¹„à¸¡à¹ˆà¸žà¸´à¸ªà¸¹à¸ˆà¸™à¹Œà¸„à¸§à¸²à¸¡à¹€à¸›à¹‡à¸™à¹€à¸ˆà¹‰à¸²à¸‚à¸­à¸‡'))),
      sec('alert', L('If something is unavailable', 'à¸«à¸²à¸à¸­à¸¸à¸›à¸à¸£à¸“à¹Œà¹ƒà¸Šà¹‰à¹„à¸¡à¹ˆà¹„à¸”à¹‰'),
        '<ul class="help-list">' + [
          L('Camera unavailable â†’ retry, or ask for help; inspection cannot start without a photo.', 'à¸à¸¥à¹‰à¸­à¸‡à¹ƒà¸Šà¹‰à¹„à¸¡à¹ˆà¹„à¸”à¹‰ â†’ à¸¥à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆ à¸«à¸£à¸·à¸­à¸‚à¸­à¸„à¸§à¸²à¸¡à¸Šà¹ˆà¸§à¸¢à¹€à¸«à¸¥à¸·à¸­ à¹€à¸£à¸´à¹ˆà¸¡à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¹„à¸¡à¹ˆà¹„à¸”à¹‰à¸«à¸²à¸à¹„à¸¡à¹ˆà¸¡à¸µà¸£à¸¹à¸›'),
          L('QR scanner issue â†’ rescan, or use a fresh pickup QR from your phone.', 'à¸ªà¹à¸à¸™à¹€à¸™à¸­à¸£à¹Œà¸¡à¸µà¸›à¸±à¸à¸«à¸² â†’ à¸ªà¹à¸à¸™à¹ƒà¸«à¸¡à¹ˆ à¸«à¸£à¸·à¸­à¹ƒà¸Šà¹‰ QR à¸£à¸±à¸šà¸‚à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆà¸ˆà¸²à¸à¹‚à¸—à¸£à¸¨à¸±à¸žà¸—à¹Œ'),
          L('Locker or network offline â†’ the flow pauses safely; records are preserved; never retry by forcing the door.', 'à¸•à¸¹à¹‰à¸«à¸£à¸·à¸­à¹€à¸„à¸£à¸·à¸­à¸‚à¹ˆà¸²à¸¢à¸­à¸­à¸Ÿà¹„à¸¥à¸™à¹Œ â†’ à¸‚à¸±à¹‰à¸™à¸•à¸­à¸™à¸«à¸¢à¸¸à¸”à¸­à¸¢à¹ˆà¸²à¸‡à¸›à¸¥à¸­à¸”à¸ à¸±à¸¢ à¸šà¸±à¸™à¸—à¸¶à¸à¸¢à¸±à¸‡à¸­à¸¢à¸¹à¹ˆ à¸­à¸¢à¹ˆà¸²à¸à¸·à¸™à¸›à¸£à¸°à¸•à¸¹à¹€à¸žà¸·à¹ˆà¸­à¸¥à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆ')
        ].map(function (t) { return '<li>' + I('chevR') + ' ' + esc(t) + '</li>'; }).join('') + '</ul>'),
      sec('x', L('Prohibited items', 'à¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸•à¹‰à¸­à¸‡à¸«à¹‰à¸²à¸¡'),
        p(L('No flammables, hazardous chemicals, weapons, illegal drugs, live animals, or other illegal items. AI screening checks the captured image only â€” it cannot guarantee full contents.', 'à¸«à¹‰à¸²à¸¡à¸§à¸±à¸•à¸–à¸¸à¹„à¸§à¹„à¸Ÿ à¸ªà¸²à¸£à¸­à¸±à¸™à¸•à¸£à¸²à¸¢ à¸­à¸²à¸§à¸¸à¸˜ à¸¢à¸²à¹€à¸ªà¸žà¸•à¸´à¸” à¸ªà¸±à¸•à¸§à¹Œà¸¡à¸µà¸Šà¸µà¸§à¸´à¸• à¸«à¸£à¸·à¸­à¸ªà¸´à¹ˆà¸‡à¸œà¸´à¸”à¸à¸Žà¸«à¸¡à¸²à¸¢à¸­à¸·à¹ˆà¸™ à¸à¸²à¸£à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸”à¹‰à¸§à¸¢ AI à¸”à¸¹à¹€à¸‰à¸žà¸²à¸°à¸£à¸¹à¸›à¸—à¸µà¹ˆà¸–à¹ˆà¸²à¸¢ â€” à¹„à¸¡à¹ˆà¸£à¸±à¸šà¸›à¸£à¸°à¸à¸±à¸™à¹€à¸™à¸·à¹‰à¸­à¸«à¸²à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸”'))),
      '<div class="faq"><div class="caps">' + esc(L('FAQ', 'à¸„à¸³à¸–à¸²à¸¡à¸—à¸µà¹ˆà¸žà¸šà¸šà¹ˆà¸­à¸¢')) + '</div>' +
      faq.map(function (f, i) {
        return '<details class="faq-item"' + (i === 0 ? ' open' : '') + '><summary>' + esc(f[0]) + '</summary><p class="small">' + esc(f[1]) + '</p></details>';
      }).join('') + '</div>' +
      U.banner({ kind: 'info', title: L('Need help?', 'à¸•à¹‰à¸­à¸‡à¸à¸²à¸£à¸„à¸§à¸²à¸¡à¸Šà¹ˆà¸§à¸¢à¹€à¸«à¸¥à¸·à¸­?'), text: esc(L('Station attendant on duty (project fixture). No real support phone number is configured.', 'à¹€à¸ˆà¹‰à¸²à¸«à¸™à¹‰à¸²à¸—à¸µà¹ˆà¸ªà¸–à¸²à¸™à¸µà¸›à¸£à¸°à¸ˆà¸³ (à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸ˆà¸³à¸¥à¸­à¸‡à¹‚à¸›à¸£à¹€à¸ˆà¸à¸•à¹Œ) à¹„à¸¡à¹ˆà¸¡à¸µà¸«à¸¡à¸²à¸¢à¹€à¸¥à¸‚à¸‹à¸±à¸žà¸žà¸­à¸£à¹Œà¸•à¸ˆà¸£à¸´à¸‡à¸•à¸±à¹‰à¸‡à¸„à¹ˆà¸²à¹„à¸§à¹‰')) })
      ].join(''),
      U.btn({ label: L('Got it â€” close', 'à¹€à¸‚à¹‰à¸²à¹ƒà¸ˆà¹à¸¥à¹‰à¸§ â€” à¸›à¸´à¸”'), act: 'modal-close', variant: 'primary', block: true }));
  };
  modals['price'] = function () {
    var c = C.cfg();
    var base = Number(c.base) || 10;
    var rate = Number(c.rate) || 5;
    var maxKg = Number(c.maxKg) || 5;
    var ex = C.feeFor(2, 3); /* prototype example: 2 kg Ã— 3 h */
    return U.modal('m-price', L('Pricing information', 'à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸„à¹ˆà¸²à¸šà¸£à¸´à¸à¸²à¸£'),
      '<div class="od-row price-hero">' + I('card') +
      '<div><div class="strong">' + esc(L('Simple, transparent storage pricing', 'à¸„à¹ˆà¸²à¸ˆà¸±à¸”à¹€à¸à¹‡à¸šà¹‚à¸›à¸£à¹ˆà¸‡à¹ƒà¸ª à¹€à¸‚à¹‰à¸²à¹ƒà¸ˆà¸‡à¹ˆà¸²à¸¢')) + '</div>' +
      '<div class="small muted">' + esc(L('Prototype configuration â€” not final operational pricing', 'à¸„à¹ˆà¸²à¸•à¸±à¹‰à¸‡à¸„à¹ˆà¸²à¸•à¹‰à¸™à¹à¸šà¸š â€” à¹„à¸¡à¹ˆà¹ƒà¸Šà¹ˆà¸£à¸²à¸„à¸²à¸›à¸à¸´à¸šà¸±à¸•à¸´à¸à¸²à¸£à¸ˆà¸£à¸´à¸‡')) + '</div></div></div>' +
      '<div class="grid-3 price-stats">' +
      '<div class="kpi"><div class="kpi-label">' + esc(L('Base fee', 'à¸„à¹ˆà¸²à¸à¸²à¸™')) + '</div><div class="kpi-val num">' + esc(C.fmtMoney(base)) + '</div><div class="kpi-sub">' + esc(L('per deposit', 'à¸•à¹ˆà¸­à¸„à¸£à¸±à¹‰à¸‡')) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">' + esc(L('Storage rate', 'à¸­à¸±à¸•à¸£à¸²à¸ˆà¸±à¸”à¹€à¸à¹‡à¸š')) + '</div><div class="kpi-val num">' + esc(C.fmtMoney(rate)) + '</div><div class="kpi-sub">' + esc(L('per kg per hour', 'à¸•à¹ˆà¸­à¸à¸. à¸•à¹ˆà¸­à¸Šà¸±à¹ˆà¸§à¹‚à¸¡à¸‡')) + '</div></div>' +
      '<div class="kpi"><div class="kpi-label">' + esc(L('Max weight', 'à¸™à¹‰à¸³à¸«à¸™à¸±à¸à¸ªà¸¹à¸‡à¸ªà¸¸à¸”')) + '</div><div class="kpi-val num">' + esc(C.fmtKg(maxKg)) + '</div><div class="kpi-sub">' + esc(L('per locker', 'à¸•à¹ˆà¸­à¸•à¸¹à¹‰')) + '</div></div>' +
      '</div>' +
      '<div class="card card-tight price-formula">' +
      '<div class="caps">' + esc(L('Pricing formula', 'à¸ªà¸¹à¸•à¸£à¸„à¹ˆà¸²à¸šà¸£à¸´à¸à¸²à¸£')) + '</div>' +
      '<div class="formula num">' + esc(L('total = base + weight (kg) Ã— hours Ã— rate', 'à¸£à¸§à¸¡ = à¸„à¹ˆà¸²à¸à¸²à¸™ + à¸™à¹‰à¸³à¸«à¸™à¸±à¸ (à¸à¸.) Ã— à¸Šà¸±à¹ˆà¸§à¹‚à¸¡à¸‡ Ã— à¸­à¸±à¸•à¸£à¸²')) + '</div>' +
      '<div class="small num">' + esc(L('Example: 2 kg stored 3 hours â†’ 10 + 2 Ã— 3 Ã— 5 = ', 'à¸•à¸±à¸§à¸­à¸¢à¹ˆà¸²à¸‡: à¹€à¸à¹‡à¸š 2 à¸à¸. 3 à¸Šà¸±à¹ˆà¸§à¹‚à¸¡à¸‡ â†’ 10 + 2 Ã— 3 Ã— 5 = ')) + '<strong>' + esc(C.fmtMoney(ex.total)) + '</strong></div>' +
      '</div>' +
      U.kv([
        [L('Billing starts', 'à¹€à¸£à¸´à¹ˆà¸¡à¸„à¸´à¸”à¸„à¹ˆà¸²'), esc(L('after the deposit is secured successfully', 'à¸«à¸¥à¸±à¸‡à¸à¸²à¸à¸ªà¸³à¹€à¸£à¹‡à¸ˆà¹à¸¥à¸°à¸›à¸´à¸”à¸¥à¹‡à¸­à¸à¹à¸¥à¹‰à¸§'))],
        [L('Billing ends', 'à¸ªà¸´à¹‰à¸™à¸ªà¸¸à¸”à¸„à¸´à¸”à¸„à¹ˆà¸²'), esc(L('when simulated payment is confirmed (frozen quote)', 'à¹€à¸¡à¸·à¹ˆà¸­à¸à¸²à¸£à¸Šà¸³à¸£à¸°à¸ˆà¸³à¸¥à¸­à¸‡à¸¢à¸·à¸™à¸¢à¸±à¸™ (à¹ƒà¸šà¹€à¸ªà¸™à¸­à¸£à¸²à¸„à¸²à¸„à¸‡à¸—à¸µà¹ˆ)'))],
        [L('When you pay', 'à¸Šà¸³à¸£à¸°à¹€à¸¡à¸·à¹ˆà¸­à¹„à¸«à¸£à¹ˆ'), esc(L('during retrieval, at the kiosk â€” before unlock', 'à¸£à¸°à¸«à¸§à¹ˆà¸²à¸‡à¸£à¸±à¸šà¸„à¸·à¸™ à¸—à¸µà¹ˆà¸•à¸¹à¹‰ â€” à¸à¹ˆà¸­à¸™à¸›à¸¥à¸”à¸¥à¹‡à¸­à¸'))],
        [L('Receipt', 'à¹ƒà¸šà¹€à¸ªà¸£à¹‡à¸ˆ'), esc(L('saved to your History after retrieval', 'à¸šà¸±à¸™à¸—à¸¶à¸à¹ƒà¸™à¸›à¸£à¸°à¸§à¸±à¸•à¸´à¸«à¸¥à¸±à¸‡à¸£à¸±à¸šà¸„à¸·à¸™à¹à¸¥à¹‰à¸§'))]
      ]) +
      U.banner({ kind: 'warn', title: L('Simulated payment â€” no real money', 'à¸Šà¸³à¸£à¸°à¹€à¸‡à¸´à¸™à¸ˆà¸³à¸¥à¸­à¸‡ â€” à¹„à¸¡à¹ˆà¸¡à¸µà¹€à¸‡à¸´à¸™à¸ˆà¸£à¸´à¸‡'), text: esc(L('These are prototype values for demonstration only. Final pricing and hardware limits are not approved.', 'à¸„à¹ˆà¸²à¹€à¸«à¸¥à¹ˆà¸²à¸™à¸µà¹‰à¹€à¸›à¹‡à¸™à¸„à¹ˆà¸²à¸•à¹‰à¸™à¹à¸šà¸šà¹€à¸žà¸·à¹ˆà¸­à¸à¸²à¸£à¸ªà¸²à¸˜à¸´à¸•à¹€à¸—à¹ˆà¸²à¸™à¸±à¹‰à¸™ à¸£à¸²à¸„à¸²à¹à¸¥à¸°à¸‚à¸µà¸”à¸ˆà¸³à¸à¸±à¸”à¸®à¸²à¸£à¹Œà¸”à¹à¸§à¸£à¹Œà¸ˆà¸£à¸´à¸‡à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸œà¹ˆà¸²à¸™à¸à¸²à¸£à¸­à¸™à¸¸à¸¡à¸±à¸•à¸´')) }),
      U.btn({ label: L('Got it â€” close', 'à¹€à¸‚à¹‰à¸²à¹ƒà¸ˆà¹à¸¥à¹‰à¸§ â€” à¸›à¸´à¸”'), act: 'modal-close', variant: 'primary', block: true }));
  };
  modals['dep-cancel'] = function () {
    g();
    var afterUnlock = S.dep.ack === 'ok';
    return U.modal('m-dep-cancel', L('Cancel this deposit?', 'à¸¢à¸à¹€à¸¥à¸´à¸à¸à¸²à¸£à¸à¸²à¸à¸™à¸µà¹‰à¸«à¸£à¸·à¸­à¹„à¸¡à¹ˆ'),
      '<p>' + esc(afterUnlock
        ? L('The locker was already unlocked â€” an item may be inside. Continue only with the safe return flow.', 'à¸›à¸¥à¸”à¸¥à¹‡à¸­à¸à¹„à¸›à¹à¸¥à¹‰à¸§ â€” à¸­à¸²à¸ˆà¸¡à¸µà¸ªà¸´à¹ˆà¸‡à¸‚à¸­à¸‡à¸­à¸¢à¸¹à¹ˆà¸”à¹‰à¸²à¸™à¹ƒà¸™ à¹€à¸”à¸´à¸™à¸«à¸™à¹‰à¸²à¸•à¹ˆà¸­à¹€à¸‰à¸žà¸²à¸°à¸‚à¸±à¹‰à¸™à¸•à¸­à¸™à¸„à¸·à¸™à¸‚à¸­à¸‡à¸—à¸µà¹ˆà¸›à¸¥à¸­à¸”à¸ à¸±à¸¢à¹€à¸—à¹ˆà¸²à¸™à¸±à¹‰à¸™')
        : L('Your selection and photo will be released. Nothing was stored.', 'à¸à¸²à¸£à¹€à¸¥à¸·à¸­à¸à¹à¸¥à¸°à¸£à¸¹à¸›à¸ à¸²à¸žà¸ˆà¸°à¸–à¸¹à¸à¸¢à¸à¹€à¸¥à¸´à¸ à¹„à¸¡à¹ˆà¸¡à¸µà¸­à¸°à¹„à¸£à¸–à¸¹à¸à¹€à¸à¹‡à¸šà¹„à¸§à¹‰')) + '</p>',
      '<div class="btn-row" style="justify-content:flex-end">' +
      U.btn({ label: L('Keep depositing', 'à¸à¸²à¸à¸•à¹ˆà¸­'), act: 'modal-close', variant: 'outline' }) +
      U.btn({ label: afterUnlock ? L('Safe return flow', 'à¸‚à¸±à¹‰à¸™à¸•à¸­à¸™à¸„à¸·à¸™à¸‚à¸­à¸‡') : L('Cancel', 'à¸¢à¸à¹€à¸¥à¸´à¸'), act: afterUnlock ? 'modal-close' : 'dep-cancel-confirm', variant: afterUnlock ? 'primary' : 'danger' }) +
      '</div>');
  };

})();

