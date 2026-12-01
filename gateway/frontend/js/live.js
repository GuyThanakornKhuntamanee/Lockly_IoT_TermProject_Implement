/* Lockly live adapter.
 *
 * Keeps the approved 40-screen prototype exactly as designed and replaces its
 * fixture world with the Gateway API. When /api/config is not reachable the
 * prototype keeps working unchanged (static demo mode).
 *
 * Ground rules:
 * - The server is authoritative. Nothing here fabricates a success that the
 *   Gateway did not return.
 * - Mock/simulated values stay labelled: the UI keeps showing the sensor
 *   source returned by the API.
 */
(function () {
  'use strict';

  var C = window.LocklyCore;
  var acts = window.LocklyActs || {};
  if (!C) return;

  var LIVE = window.LocklyLive = {
    active: false,
    config: null,
    now: function () { return Date.now(); }
  };

  var st = {
    txId: null,
    tx: null,
    inspectionId: null,
    claimToken: null,
    claimUrl: null,
    paymentId: null,
    checkoutUrl: null,
    ownerToken: null,
    pickupUrl: null,
    admin: false,
    sensors: null,
    health: null,
    serverTx: [],
    paymentId: null,
    timer: null
  };

  function depositSecretKey(txId) {
    return 'lockly-deposit-secrets-' + txId;
  }

  function rememberDepositSecrets(txId, secrets) {
    st.claimToken = secrets.claim_token;
    st.recoveryCode = secrets.recovery_code;
    try {
      window.sessionStorage.setItem(depositSecretKey(txId), JSON.stringify({
        claim_token: st.claimToken,
        recovery_code: st.recoveryCode
      }));
    } catch (e) { /* in-memory values still support the current page */ }
  }

  function restoreDepositSecrets(txId) {
    if (st.claimToken) return true;
    try {
      var raw = window.sessionStorage.getItem(depositSecretKey(txId));
      var saved = raw ? JSON.parse(raw) : null;
      if (!saved || !saved.claim_token) return false;
      st.claimToken = saved.claim_token;
      st.recoveryCode = saved.recovery_code || null;
      st.claimUrl = st.config.public_base_url + '/claim?t=' + st.claimToken;
      return true;
    } catch (e) { return false; }
  }

  function api(path, opts) {
    opts = opts || {};
    var headers = opts.headers || {};
    if (st.config && st.config.kiosk_token) headers['x-kiosk-token'] = st.config.kiosk_token;
    if (st.ownerToken) headers['Authorization'] = 'Bearer ' + st.ownerToken;
    if (opts.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(opts.json);
    }
    if (opts.form) {
      opts.body = opts.form;  // the browser sets the multipart boundary
    }
    return fetch(path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body,
      credentials: 'same-origin'
    }).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) { data = { detail: text }; }
        if (!res.ok) {
          var err = new Error((data && (data.detail || data.error)) || ('HTTP ' + res.status));
          err.status = res.status;
          err.body = data;
          throw err;
        }
        return data;
      });
    });
  }

  function toastErr(err) {
    var msg = (err && err.message) || 'Request failed';
    C.toast(msg, 'err');
  }

  // Re-rendering while a <dialog> is open replays its entrance animation, which
  // reads as flicker. Data still updates; the screen repaints when the modal closes.
  function safeRender() {
    var S = C.getState();
    if (S && S.modal) return;
    // Never wipe a field the person is typing in (the admin dashboard polls).
    var active = document.activeElement;
    if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return;
    C.render();
  }

  var ITEM_KEYS = { backpack: 'backpack', 'laptop sleeve': 'sleeve', sleeve: 'sleeve', 'gym bag': 'gym', documents: 'docs', docs: 'docs', groceries: 'grocery', grocery: 'grocery', 'motorcycle helmet': 'helmet', helmet: 'helmet', raincoat: 'coat', coat: 'coat', phone: 'phone' };

  function itemKey(name) {
    if (!name) return C.L('Item', 'สิ่งของ');
    // Known prototype items keep their translated label; anything else the AI
    // named is shown as written (C.itemName falls back to the raw key).
    return ITEM_KEYS[String(name).toLowerCase()] || String(name);
  }

  function mapStorage(status) {
    if (status === 'completed') return 'completed';
    if (status === 'cancelled') return 'cancelled';
    if (status === 'recovery_required') return 'exception';
    if (status === 'active' || /^retrieval_|^payment_|^paid$|awaiting_removal/.test(status)) return 'active';
    return 'pending';
  }

  function mapInspection(decision) {
    if (decision === 'allow') return 'approved';
    if (decision === 'reject') return 'rejected';
    if (decision === 'uncertain') return 'inconclusive';
    return 'pending';
  }

  function mapTx(t) {
    var item = t.item || {};
    var payment = t.payment || {};
    var receipt = t.receipt || {};
    var depositMs = (t.deposit_at || t.created_at || 0) * 1000;
    var endMs = t.completed_at ? t.completed_at * 1000 : null;
    var fee = receipt.amount_satang !== undefined ? {
      base: receipt.base_fee_satang / 100,
      rate: receipt.rate_satang_per_kg_hour / 100,
      kg: receipt.weight_kg,
      hours: Math.round((receipt.billable_minutes / 60) * 100) / 100,
      total: receipt.amount_satang / 100
    } : null;
    return {
      id: t.id,
      locker: '01',
      item: itemKey(item.name),
      itemLabel: item.name || null,
      weight: item.weight_kg || t.weight_kg || 0,
      depositedAt: depositMs,
      retrievedAt: endMs,
      billingEnd: endMs,
      fee: fee,
      storage: mapStorage(t.status),
      payment: payment.status === 'paid' ? 'paid' : (payment.status === 'pending' ? 'pending' : (payment.status === 'expired' ? 'expired' : 'unpaid')),
      paidAt: payment.paid_at ? payment.paid_at * 1000 : null,
      inspection: mapInspection(item.ai && item.ai.decision),
      claim: (t.owner && t.owner.claimed_at) || t.claimed ? 'claimed' : 'pending',
      access: t.owner && t.owner.claimed_at ? 'claimed' : 'closed',
      pin: null,
      recoveryCode: null,
      pickup: t.status === 'active' ? 'live' : null,
      claimTok: t.id === st.txId && st.claimToken ? st.claimToken : null,
      // Days ago (0 = today, local time).  Admin "today"/"week" filters and
      // the overview's deposits-today count read this.
      day: depositMs ? Math.max(0, Math.round((new Date().setHours(0, 0, 0, 0) - new Date(depositMs).setHours(0, 0, 0, 0)) / 86400000)) : 0,
      events: (t.events || []).map(function (e) {
        return { at: e.at * 1000, kind: e.type, msg: e.detail || e.type };
      }),
      note: null,
      live: t
    };
  }

  function applySnapshot(snapshot) {
    var S = C.getState();
    var db = S.db || (S.db = {});
    db.cfg = db.cfg || {};
    if (snapshot.pricing) {
      db.cfg.base = snapshot.pricing.base_fee_satang / 100;
      db.cfg.rate = snapshot.pricing.rate_satang_per_kg_hour / 100;
      db.cfg.maxKg = snapshot.pricing.max_weight_kg;
    }
    if (snapshot.locker) {
      var status = snapshot.locker.status;
      var txStatus = snapshot.tx && snapshot.tx.status;
      // A reservation/failed inspection is a pre-deposit workflow, not stored
      // property.  Only an active storage or retrieval transaction may expose
      // the pickup journey as "occupied" in the kiosk UI.
      var hasStoredItem = txStatus === 'active' || /^retrieval_|^payment_|^paid$|awaiting_removal/.test(txStatus || '');
      db.lockers = db.lockers || {};
      db.lockers['01'] = {
        id: '01',
        installed: true,
        status: status === 'available' ? 'available'
          : status === 'maintenance' ? 'maintenance'
            : status === 'recovery_required' ? 'unavailable'
              : hasStoredItem ? 'occupied'
                : status === 'reserved' ? 'reserved' : 'unavailable',
        activeTx: snapshot.locker.active_tx || null
      };
    }
    if (snapshot.sensors) {
      st.sensors = snapshot.sensors;
      if (snapshot.sensors.node) st.node = snapshot.sensors.node;
      // Keep an explicit live-presence value in the shared UI state.  The Admin
      // overview renders from this state, while kiosk/mobile can still use the
      // richer live sensor adapter below.
      db.livePresence = snapshot.sensors.presence && !snapshot.sensors.presence.stale
        ? snapshot.sensors.presence.value
        : null;
      // Seed Commercial Mode from the first state read: the SSE only fires on a
      // presence change, so a freshly loaded kiosk would otherwise sit on
      // 'unknown' and never start the absence countdown.
      var pres = snapshot.sensors.presence;
      if (pres && pres.value && window.LocklyCommercial && typeof window.LocklyCommercial.setPresence === 'function') {
        window.LocklyCommercial.setPresence(pres.stale ? 'unknown' : (pres.value.confirmed ? 'present' : 'absent'));
      }
    }
    db.inspections = db.inspections || [];
    db.incidents = db.incidents || [];
    db.grants = db.grants || [];
    db.cases = db.cases || [];
    db.audit = db.audit || [];
    db.events = db.events || [];
  }

  function hydrateTransactions(list) {
    var S = C.getState();
    st.serverTx = list || st.serverTx;
    S.db.tx = (st.serverTx || []).map(mapTx);
    safeRender();
  }

  function upsertTx(record) {
    var S = C.getState();
    var list = (S.db.tx || (S.db.tx = [])).slice();
    var index = -1;
    for (var i = 0; i < list.length; i++) { if (list[i].id === record.id) { index = i; break; } }
    if (index >= 0) list[index] = Object.assign({}, list[index], record);
    else list.unshift(record);
    // The phone claimed this deposit: flip screen 12 from the QR to "claimed".
    if (record.id === st.txId && record.claim === 'claimed' && S.demo.claim === 'waiting') {
      S.demo.claim = 'claimed';
    }
    var seen = {};
    S.db.tx = list.filter(function (t) {
      if (seen[t.id]) return false;
      seen[t.id] = true;
      return true;
    });
    return record.id;
  }

  function refreshKiosk() {
    return api('/api/kiosk/state').then(function (snap) {
      var signature = JSON.stringify([snap.locker, snap.tx]);
      var changed = signature !== st.kioskSignature;
      st.kioskSignature = signature;
      applySnapshot(snap);
      if (snap.tx) st.txId = snap.tx.id;
      st.tx = snap.tx;
      var S = C.getState();
      var status = snap.tx && snap.tx.status;
      if (S.screen === '07' && !st.unlockPending) {
        if (status === 'awaiting_placement') S.dep.ack = 'ok';
        else if (status === 'ready_to_unlock' && S.dep.ack === 'wait') S.dep.ack = 'idle';
      }
      if (S.screen === '11' && !st.lockPending) {
        if ((status === 'awaiting_confirm' || status === 'awaiting_closure') && S.dep.lockAck === 'wait') {
          S.dep.lockAck = 'fail';
        }
        if (status === 'active' && restoreDepositSecrets(snap.tx.id)) {
          S.dep.lockAck = 'ok';
          S.dep.doneId = snap.tx.id;
          C.go('12');
        }
      }
      if (snap.tx) {
        var existing = (S.db.tx || []).filter(function (t) { return t.id === snap.tx.id; });
        if (!existing.length) {
          upsertTx(mapTx(snap.tx));
        }
        var rec = { id: snap.tx.id, storage: mapStorage(snap.tx.status) };
        if (snap.tx.weight_kg != null) rec.weight = snap.tx.weight_kg;
        if (snap.tx.deposit_at) rec.depositedAt = snap.tx.deposit_at * 1000;
        if (snap.tx.claimed) { rec.claim = 'claimed'; rec.access = 'claimed'; }
        upsertTx(rec);
        // Claim screen: once the phone has claimed it, show "claimed" briefly
        // and go back to the welcome screen by itself.
        if (S.screen === '12' && snap.tx.claimed && !st.claimReturnTimer) {
          st.claimReturnTimer = window.setTimeout(function () {
            st.claimReturnTimer = null;
            if (C.getState().screen === '12') acts['claim-done']();
          }, 3000);
        }
      }
      if (changed) safeRender();
      return snap;
    });
  }

  // Keep the live sensor card independent from Firebase-backed admin data.
  // A slow transaction/history query must never hide GPIO values such as the
  // ultrasonic distance from the operator.
  function refreshAdminSensors() {
    if (!st.admin) return Promise.resolve();
    return api('/api/admin/sensors?minutes=60').then(function (sensors) {
      applySnapshot({ sensors: sensors.latest || {} });
      LIVE.applySeries(sensors.series || {});
      safeRender();
    }).catch(function (err) {
      if (err.status === 401) st.admin = false;
    });
  }

  function refreshAdmin() {
    if (!st.admin) return Promise.resolve();
    var adminData = Promise.all([
      api('/api/admin/overview'),
      api('/api/admin/transactions'),
      api('/api/admin/inspections'),
      api('/api/admin/incidents')
    ]).then(function (out) {
      var S = C.getState();
      applySnapshot({ locker: out[0].locker, sensors: out[0].sensors, pricing: null });
      st.health = out[0].services;
      S.db.inspections = out[2].map(function (i) {
        return {
          id: i.id,
          tx: i.tx_id,
          at: i.at * 1000,
          result: mapInspection(i.decision),
          label: { en: i.item_name || 'Unknown', th: i.item_name || 'ไม่ทราบ' },
          conf: (i.detections && i.detections[0] && i.detections[0].confidence) || 0,
          ms: i.processing_time_ms,
          source: i.source,
          reason: i.reason
        };
      });
      S.db.incidents = out[3].map(function (i) {
        return {
          id: i.id,
          severity: i.severity === 'high' || i.severity === 'critical' ? 'critical' : (i.severity === 'medium' ? 'warning' : 'info'),
          status: i.resolved_at ? 'resolved' : 'open',
          kind: { en: i.kind, th: i.kind },
          detail: { en: i.detail, th: i.detail },
          at: i.at * 1000,
          resolvedAt: i.resolved_at ? i.resolved_at * 1000 : null,
          vibration: i.kind === 'command_unconfirmed'
        };
      });
      hydrateTransactions(out[1]);
    }).catch(function (err) {
      if (err.status === 401) { st.admin = false; }
    });
    return Promise.all([refreshAdminSensors(), adminData]);
  }

  function refreshAll() {
    var tasks = [refreshAdmin()];
    if (st.config && st.config.kiosk_token) tasks.unshift(refreshKiosk());
    return Promise.all(tasks).catch(function () {});
  }

  /* ---------------- SSE ---------------- */
  var SENSOR_SCREENS = { '31': 1, '33': 1 };

  function patchLiveValues() {
    var w = LIVE.weightInfo();
    var s = LIVE.sensors();
    var setAll = function (selector, text) {
      var nodes = document.querySelectorAll(selector);
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].textContent !== text) nodes[i].textContent = text;
      }
    };
    if (document.querySelector('[data-live="weight-value"]')) {
      setAll('[data-live="weight-value"]', w.val == null ? '—' : w.val.toFixed(2));
      setAll('[data-live="weight-note"]', w.note);
      setAll('[data-live="weight-review"]', w.ok ? C.fmtKg(w.val) : '—');
      var confirm = document.querySelector('[data-act="w-confirm"]');
      if (confirm) confirm.disabled = !w.ok;
    }
    setAll('[data-live="temp"]', s.temp == null ? '—' : s.temp.toFixed(1) + '°C');
  }

  function renderForSensors() {
    var S = C.getState();
    var active = document.activeElement;
    if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return;
    if (!SENSOR_SCREENS[S.screen]) return;
    safeRender();
  }

  // Admin dashboard: live sensor snapshots over SSE (admin cookie), so weight,
  // temperature, presence and light update as they arrive instead of with the
  // 5 s overview poll.  Re-renders are coalesced to at most two per second.
  var adminStream = null;
  var adminRenderTimer = null;
  function patchAdminLive() {
    if (typeof window.LocklyAdminLive !== 'function') return;
    var h = window.LocklyAdminLive();
    var put = function (selector, value, asHtml) {
      var nodes = document.querySelectorAll(selector);
      for (var i = 0; i < nodes.length; i++) {
        if (asHtml) { if (nodes[i].innerHTML !== value) nodes[i].innerHTML = value; }
        else if (nodes[i].textContent !== value) nodes[i].textContent = value;
      }
    };
    put('[data-live="a-weight"]', h.weight);
    put('[data-live="a-temp"]', h.temp);
    put('[data-live="a-presence"]', h.presence, true);
  }

  function subscribeAdmin() {
    if (adminStream || !window.EventSource) return;
    adminStream = new EventSource('/api/events?scope=admin');
    adminStream.onmessage = function (msg) {
      var event;
      try { event = JSON.parse(msg.data); } catch (e) { return; }
      if (!event || !st.admin) return;
      if (event.type === 'sensors') {
        applySnapshot({ sensors: event.data });
        patchAdminLive();   /* weight / temperature / presence: immediately */
        if (!adminRenderTimer) {
          adminRenderTimer = window.setTimeout(function () { adminRenderTimer = null; safeRender(); }, 2000);
        }
      } else if (event.type === 'locker.updated' || event.type === 'tx.updated') {
        refreshAdmin().catch(function () {});
      }
    };
  }

  function subscribe() {
    var url = '/api/events?scope=kiosk&token=' + encodeURIComponent(st.config.kiosk_token);
    var source = new EventSource(url);
    source.onmessage = function (msg) {
      var event;
      try { event = JSON.parse(msg.data); } catch (e) { return; }
      if (event.type === 'sensors') {
        st.sensors = event.data;
        patchLiveValues();
        // A state change (stable -> overload/stale) changes layout, so re-render.
        var w = LIVE.weightInfo();
        if (w.state !== st.lastWeightState) {
          st.lastWeightState = w.state;
          renderForSensors();
        }
        return;
      }
      if (event.type === 'locker.updated' || event.type === 'tx.updated' || event.type === 'pay') {
        window.clearTimeout(st.timer);
        st.timer = window.setTimeout(refreshAll, 300);
        autoPaymentCheck();
      }
      if (event.type === 'presence.updated') {
        var S = C.getState();
        var confirmed = !!(event.data && event.data.confirmed);
        // Commercial Mode needs both edges: presence leaves the ads, and confirmed
        // absence arms its grace timer so the ads come back on their own.
        if (window.LocklyCommercial && typeof window.LocklyCommercial.setPresence === 'function') {
          window.LocklyCommercial.setPresence(confirmed ? 'present' : 'absent');
        }
        if (S.screen === '40' && confirmed) return;   // setPresence already exited the screen
        // Background presence updates must not rebuild an open dialog.
        safeRender();
      }
    };
    source.onerror = function () { /* EventSource retries on its own */ };
  }

  /* ---------------- read-side hooks ---------------- */
  LIVE.sensors = function () {
    var s = st.sensors || {};
    var weight = s.weight && !s.weight.stale ? s.weight.value : null;
    var temp = s.temperature && !s.temperature.stale ? s.temperature.value : null;
    var presence = s.presence && !s.presence.stale ? s.presence.value : null;
    var light = s.light && !s.light.stale ? s.light.value : null;
    var node = s.node || st.node || {};
    var weights = st.weightSeries = (st.weightSeries || []).slice(-10);
    if (weight !== null) weights.push(weight);
    return {
      weight: weight,
      temp: temp,
      ultra: presence ? (presence.confirmed ? 'Person present' : 'No person') : null,
      ultraCm: presence && presence.distance_cm != null ? presence.distance_cm : null,
      imu: s.motion && !s.motion.stale ? (s.motion.value.vibration_score < 0.5 ? 'Normal' : 'Vibration') : null,
      light: light && light.level !== null ? light.level : null,
      lowLight: light ? light.low_light : null,
      nodeOnline: !!node.online,
      lockState: node.lock_state || 'unknown',
      fresh: weight === null ? 'offline' : 'fresh',
      source: weight && s.weight ? s.weight.source : null,
      at: Date.now(),
      series: weights
    };
  };

  LIVE.servicesHealth = function () {
    var h = st.health || {};
    var sensors = LIVE.sensors();
    function row(key, en, th, ok) {
      return { key: key, name: en + ' / ' + th, status: ok === false ? 'offline' : 'online' };
    }
    var base = [
      row('gateway', 'Gateway', 'เกตเวย์', true),
      row('esp32', 'ESP32 Node', 'โหนด ESP32', sensors.nodeOnline),
      row('mqtt', 'MQTT Broker', 'เบรกเกอร์ MQTT', st.mqtt !== false),
      row('ai', 'AI Service', 'บริการ AI', h.ai !== false),
      row('firebase', 'Firebase RTDB', 'Firebase RTDB', true),
      row('influx', 'InfluxDB', 'InfluxDB', h.telemetry !== false)
    ];
    return base;
  };

  LIVE.weightInfo = function () {
    var s = LIVE.sensors();
    var L = C.L;
    // Once the weight is confirmed (POST /measure), review, PIN, lock and claim
    // show the recorded value: the scale keeps reporting, but the stored weight
    // and the fee no longer move.  st.sensorWeight resets when a deposit starts.
    if (st.sensorWeight != null && /^(09|10|11|12)$/.test(C.getState().screen)) {
      return { state: 'stable', val: st.sensorWeight, ok: true, note: L('Recorded weight', 'น้ำหนักที่บันทึกแล้ว') };
    }
    if (s.weight === null) {
      return { state: 'stale', val: null, ok: false, note: L('No weight reading from the locker node', 'ไม่มีค่าชั่งจากโหนดตู้') };
    }
    if (s.weight > (C.cfg().maxKg || 5)) {
      return { state: 'overload', val: s.weight, ok: false, note: L('Over the weight limit - remove the item', 'เกินน้ำหนักจำกัด - นำสิ่งของออก') };
    }
    if (s.weight < 0.05) {
      return { state: 'none', val: s.weight, ok: false, note: L('No item detected - place your item on the scale', 'ไม่พบสิ่งของ - วางสิ่งของบนตาชั่ง') };
    }
    return { state: 'stable', val: s.weight, ok: true, note: L('Stable - item present', 'นิ่ง - มีสิ่งของ') };
  };

  LIVE.camPreview = function (state) {
    if (!LIVE.active) return null;
    var q = '?token=' + encodeURIComponent(st.config.kiosk_token);
    if (state === 'captured' && !st.captureUrl) {
      // The prototype flips to 'captured' when the countdown ends; fetch the still
      // then (once) so the review shows the photo instead of the live stream.
      if (!st.capturePending) grabStill();
    }
    if (state === 'captured' && (st.captureUrl || st.inspectionId)) {
      var src = st.captureUrl
        ? st.captureUrl
        : '/api/kiosk/inspections/' + encodeURIComponent(st.inspectionId) + '/image' + q;
      return '<div class="cam-frame"><img src="' + src +
        '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">' +
        '<span class="chip chip-ok" style="position:absolute;left:14px;top:14px"><span class="dot"></span>' +
        C.esc(C.L('Photo captured', 'ถ่ายภาพแล้ว')) + '</span></div>';
    }
    return '<div class="cam-frame"><div class="cam-guide"></div>' +
      '<img src="/api/kiosk/camera/stream' + q + '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">' +
      (state === 'counting' ? '<div class="cam-count">' + (C.getState().dep.capN || 1) + '</div>' : '') +
      (state === 'counting' && C.getState().dep.capN === 1 ? '<div class="cam-flash"></div>' : '') + '</div>';
  };

  // The AI screen keeps its scan animation but shows the real capture instead of
  // the prototype illustration while live.
  LIVE.captureHtml = function () {
    if (!LIVE.active || !st.captureUrl) return null;
    return '<img src="' + st.captureUrl +
      '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">';
  };

  /* Retrieval scan (screen 13): Pi camera preview plus server-side QR reading.
     The kiosk may be a browser on another machine, so the QR is read from the
     Pi camera by the gateway (/api/kiosk/pickup/scan-camera), polled while the
     scan screen is open. */
  var scanLoop = { timer: null, busy: false, pausedUntil: 0 };
  LIVE.scanPreview = function () {
    if (!LIVE.active || !st.config || !st.config.kiosk_token) return null;
    ensureScanLoop();
    var q = '?token=' + encodeURIComponent(st.config.kiosk_token);
    return '<img src="/api/kiosk/camera/stream' + q + '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">' +
      '<div class="cam-guide"></div><div class="scanline"></div>' +
      '<span class="caption" style="position:absolute;bottom:12px;color:#F8FAFC;text-shadow:0 1px 3px rgba(0,0,0,.8)">' +
      C.esc(C.L('Hold your pickup QR up to the camera', 'ยก QR รับของให้กล้องเห็น')) + '</span>';
  };
  function ensureScanLoop() {
    if (!scanLoop.timer) scanLoop.timer = window.setInterval(scanTick, 1200);
  }
  function stopScanLoop() {
    if (scanLoop.timer) { window.clearInterval(scanLoop.timer); scanLoop.timer = null; }
    scanLoop.busy = false;
  }
  function scanTick() {
    if (!LIVE.active || C.getState().screen !== '13') { stopScanLoop(); return; }
    if (scanLoop.busy || Date.now() < scanLoop.pausedUntil) return;
    scanLoop.busy = true;
    api('/api/kiosk/pickup/scan-camera', { method: 'POST' })
      .then(function (res) {
        if (!res || !res.found || C.getState().screen !== '13') return;
        stopScanLoop();
        acceptPickupTx(res.tx);
      })
      .catch(function (err) {
        if (C.getState().screen !== '13') return;
        if (err.status === 401 || err.status === 409) {
          // A QR was read but it is not a valid, retrievable pickup pass.
          C.getState().ret.scanState = 'invalid';
          C.render();
          scanLoop.pausedUntil = Date.now() + 3000;
        } else {
          scanLoop.pausedUntil = Date.now() + 3000;  // camera busy/unavailable: back off
        }
      })
      .then(function () { scanLoop.busy = false; });
  }

  function grabStill() {
    if (!st.config || !st.config.kiosk_token) return;
    if (st.capturePending) return;
    st.capturePending = true;
    var url = '/api/kiosk/camera/still?token=' + encodeURIComponent(st.config.kiosk_token);
    fetch(url).then(function (res) { return res.ok ? res.blob() : null; }).then(function (blob) {
      st.capturePending = false;
      if (!blob) return;
      if (st.captureUrl) URL.revokeObjectURL(st.captureUrl);
      st.captureBlob = blob;
      st.captureUrl = URL.createObjectURL(blob);
      C.render();
    }).catch(function () { st.capturePending = false; });
  }

  // Server quote (PIN verify / payment) as a fee object: the recorded weight,
  // billable half-hours and amount exactly as the gateway will charge them.
  LIVE.quoteFee = function () {
    var q = st.quote;
    if (!LIVE.active || !q || q.amount_satang === undefined) return null;
    return {
      base: q.base_fee_satang / 100,
      rate: q.rate_satang_per_kg_hour / 100,
      kg: q.weight_kg,
      hours: Math.round((q.billable_minutes / 60) * 100) / 100,
      total: q.amount_satang / 100
    };
  };

  // null when not live; otherwise whether the gateway says this retrieval is paid.
  LIVE.serverPaid = function () {
    if (!LIVE.active) return null;
    var status = st.tx && st.tx.status;
    return status === 'paid' || status === 'awaiting_removal' || status === 'awaiting_closure';
  };

  LIVE.claimUrl = function (tx) {
    if (!LIVE.active) return null;
    if (st.claimUrl) return st.claimUrl;
    if (st.claimToken) return st.config.public_base_url + '/claim?t=' + st.claimToken;
    if (tx && tx.claimTok) return st.config.public_base_url + '/claim?t=' + tx.claimTok;
    return st.config.public_base_url + '/claim';
  };

  LIVE.paymentSession = function () { return st.paymentId; };
  LIVE.checkoutUrl = function () { return st.checkoutUrl || null; };

  LIVE.txId = function () { return st.txId; };

  LIVE.seriesLabels = function () {    var s = C.SERIES || {};
    var n = Math.max((s.temp || []).length, (s.weight || []).length, (s.imu || []).length, (s.light || []).length, 2);
    var out = [];
    for (var i = n - 1; i >= 0; i--) out.push(C.fmtTime(Date.now() - i * 60000));
    return out;
  };

  LIVE.applySeries = function (series) {
    var target = C.SERIES || {};
    function values(key) {
      var rows = (series && series[key]) || [];
      return rows.map(function (row) { return row.value; }).filter(function (v) { return typeof v === 'number'; });
    }
    var temp = values('temperature');
    var weight = values('weight');
    var motion = values('motion');
    var light = values('light').filter(function (v) { return v >= 0; });
    if (temp.length) target.temp = temp.slice(-48);
    if (weight.length) target.weight = weight.slice(-48);
    if (motion.length) target.imu = motion.slice(-48);
    if (light.length) target.light = light.slice(-48);
    safeRender();
  };

  // The gateway's pickup token lives 120 s (PICKUP_TOKEN_TTL_SECONDS); the
  // phone swaps in a new one at 90 s so the QR on screen is always valid.
  var PICKUP_REFRESH_MS = 90000;
  LIVE.pickupTtl = PICKUP_REFRESH_MS;
  LIVE.pickupIssuedAt = function () { return st.pickupIssuedAt || 0; };
  function fetchPickupToken() {
    if (!st.ownerToken || st.pickupPending || Date.now() - (st.pickupFailedAt || 0) < 3000) return;
    st.pickupPending = true;
    api('/api/owner/pickup-qr', { method: 'POST' })
      .then(function (qr) {
        st.pickupUrl = qr.url;
        st.pickupToken = qr.token;
        st.pickupIssuedAt = Date.now();
        C.getState().mobile.qrAt = C.vnow();
        C.render();
      })
      .catch(function () { st.pickupFailedAt = Date.now(); })
      .then(function () { st.pickupPending = false; });
  }
  LIVE.pickupUrl = function (fallback) {
    if (!LIVE.active) return fallback;
    // The kiosk camera reads this QR off a phone screen: the bare token (about
    // 115 chars) makes a far less dense code than the full URL.
    var fresh = st.pickupToken && Date.now() - (st.pickupIssuedAt || 0) < PICKUP_REFRESH_MS;
    if (fresh) return st.pickupToken;
    // None yet, or about to expire: fetch a new one and show "loading" meanwhile
    // (never an expired code, never a prototype QR the kiosk would reject).
    fetchPickupToken();
    return null;
  };

  /* ---------------- action wrappers ---------------- */
  function wrap(name, handler) {
    var orig = acts[name];
    acts[name] = function (val) {
      // Static prototype mode: behave exactly as the original prototype.
      if (!LIVE.active) return typeof orig === 'function' ? orig.call(this, val) : undefined;
      return handler.call(this, orig, val);
    };
  }

  function busy(kind) {
    C.getState().toast = { msg: kind, kind: 'info', at: Date.now() };
  }

  wrap('dep-sel-confirm', function (orig) {
    var request = api('/api/kiosk/deposit', { method: 'POST' });
    st.depositPromise = request;
    st.sensorWeight = null;
    st.weightSeries = [];
    request.then(function (tx) {
      st.txId = tx.id;
      st.inspectionId = null;
      st.claimToken = null;
      st.claimUrl = null;
      st.paymentId = null;
      refreshKiosk();
      // The reservation is ours: navigate directly instead of re-checking the local
      // locker mirror, which an SSE refresh may already have marked occupied.
      var S = C.getState();
      S.dep.race = false;
      S.dep.sel = '01';
      C.go('04');
    }).catch(function (err) {
      var S = C.getState();
      S.dep.race = true; S.dep.sel = null;
      toastErr(err);
      C.render();
    });
  });

  wrap('cam-capture', function (orig) {
    var S = C.getState();
    if (S.dep.cam === 'counting' || S.dep.cam === 'captured') return;
    orig();
    if (!st.txId) return;
    if (st.captureUrl) { URL.revokeObjectURL(st.captureUrl); st.captureUrl = null; st.captureBlob = null; }
    st.capturePending = false;
    st.inspectionId = null;
    api('/api/kiosk/deposit/' + st.txId + '/capture', { method: 'POST' }).then(function (prep) {
      st.capturePrep = prep;
    }).catch(function () { /* capture still allowed; lighting is advisory */ });
  });

  wrap('cam-retake', function (orig) {
    if (st.captureUrl) { URL.revokeObjectURL(st.captureUrl); st.captureUrl = null; st.captureBlob = null; }
    st.inspectionId = null;
    inspectionSeq++;  // ignore any in-flight result for the discarded photo
    orig();
  });

  wrap('ai-retake', function (orig) {
    if (st.captureUrl) { URL.revokeObjectURL(st.captureUrl); st.captureUrl = null; st.captureBlob = null; }
    st.inspectionId = null;
    inspectionSeq++;
    orig();
  });

  // The prototype's flow timer (app.js ensureFlowTimers) flips screen 06 from
  // 'pending' to 'result' after 2.2 s with no data, which flashed "No item was
  // identified" before the real verdict arrived.  In live mode the real API
  // response is the only thing allowed to leave 'pending': S.dep.aiT = true
  // tells that timer it is already armed, and a sequence number drops a stale
  // response from an earlier attempt.
  var inspectionSeq = 0;
  function runInspection(navigate) {
    var S = C.getState();
    var seq = ++inspectionSeq;
    S.dep.ai = 'pending';
    S.dep.aiT = true;
    S.dep.aiDetail = null;
    S.dep.aiError = null;
    S.dep.aiErrorKind = null;
    S.demo.ai = null;
    if (navigate) C.go('06'); else C.render();
    var options = { method: 'POST' };
    if (st.captureBlob) {
      var form = new FormData();
      form.append('image', st.captureBlob, 'capture.jpg');
      options.form = form;
    }
    api('/api/kiosk/deposit/' + st.txId + '/inspection?flash_ack=true', options)
      .then(function (result) {
        if (seq !== inspectionSeq) return;
        var s = C.getState();
        st.inspectionId = result.id;
        s.demo.ai = mapInspection(result.decision) === 'approved' ? 'approved'
          : mapInspection(result.decision) === 'rejected' ? 'rejected' : 'inconclusive';
        s.dep.aiDetail = result;
        s.dep.ai = result.source === 'unavailable' ? 'error' : 'result';
        s.dep.aiT = false;
        C.render();
        refreshKiosk();
      })
      .catch(function (err) {
        if (seq !== inspectionSeq) return;
        var s = C.getState();
        s.dep.ai = 'error';
        s.dep.aiError = err.message;
        // Tell the kiosk *why* it failed instead of always saying "timed out".
        var code = err.body && err.body.error;
        s.dep.aiErrorKind = err.status === 409 ? 'state'
          : code === 'camera_unavailable' ? 'camera'
          : (err.status === 504 || err.status === 408) ? 'timeout'
          : !err.status ? 'network' : 'failed';
        s.dep.aiT = false;
        C.render();
      });
  }

  wrap('ai-retry', function (orig) {
    if (!st.txId) { orig(); return; }
    runInspection(false);
  });

  wrap('cam-use', function (orig) {
    if (!st.txId) { orig(); return; }
    runInspection(true);
  });

  wrap('dep-cancel-confirm', function (orig) {
    // Wait for an in-flight reservation so a fast "cancel" still reaches the server.
    Promise.resolve(st.depositPromise).catch(function () {}).then(function () {
      if (!st.txId) { orig(); return; }
      var id = st.txId;
      function forgetDeposit() {
        st.captureUrl = null;
        st.captureBlob = null;
        st.inspectionId = null;
        st.sensorWeight = null;
        st.weightSeries = [];
        if (st.txId === id) { st.txId = null; st.tx = null; }
        return refreshAll();
      }
      api('/api/kiosk/deposit/' + id + '/cancel', { method: 'POST' })
        .then(forgetDeposit)
        .catch(function (err) {
          // 404: the deposit is already gone (cancelled on another screen, or
          // an admin demo reset).  Treat it as cancelled: forget the local id
          // and re-read the locker so the kiosk shows it as available.
          if (err.status === 404) return forgetDeposit();
          // 409: it is already stored/completed and cannot be cancelled here.
          // Re-read the real state and say so instead of claiming success.
          if (err.status === 409) {
            return refreshAll().then(function () {
              C.getState().modal = null;
              C.toast(C.L('This deposit is already stored and cannot be cancelled here', 'รายการนี้ฝากเสร็จแล้ว ยกเลิกจากหน้านี้ไม่ได้'), 'err');
              C.render();
              var handled = new Error('handled'); handled.handled = true; throw handled;
            });
          }
          throw err;
        })
        .then(function () {
          var S = C.getState();
          var lk = S.db && S.db.lockers && S.db.lockers['01'];
          // The gateway holds a locker opened during the deposit until a human checks it.
          S.dep.cancelNote = lk && lk.status !== 'available'
            ? C.L('Deposit cancelled - the locker is held for a safety check', 'ยกเลิกการฝากแล้ว - ตู้ถูกกันไว้รอตรวจสอบความปลอดภัย')
            : null;
          orig();
        })
        .catch(function (err) { if (!err || !err.handled) toastErr(err); });
    });
  });

  // Leaving the kiosk mid-deposit must not leave a reservation behind.
  function abandonDeposit() {
    if (!st.txId) return;
    var id = st.txId;
    api('/api/kiosk/deposit/' + id + '/cancel', { method: 'POST' })
      .then(function () {
        if (st.txId === id) { st.txId = null; st.sensorWeight = null; }
        refreshAll();
      })
      .catch(function () {});
  }

  // Commercial Mode leaving a screen because nobody is there: a deposit that
  // never opened the locker (select, guidelines, camera, AI result) releases
  // its reservation.  Retrieval before unlock holds no locker state, and an
  // unpaid payment session simply expires.
  LIVE.abandonForCommercial = function (screen) {
    if (/^0[3-6]$/.test(String(screen))) abandonDeposit();
  };

  wrap('k-idle', function (orig) {
    abandonDeposit();
    orig();
  });

  wrap('k-welcome', function (orig) {
    abandonDeposit();
    orig();
  });

  // Leaving the locker-selection screen means the depositor has exited the
  // flow.  Release its server-side reservation before returning to the menu.
  // Without this, a photo-flow back navigation could leave the locker marked
  // unavailable even though no item was deposited.
  wrap('dep-back-welcome', function (orig) {
    abandonDeposit();
    orig();
  });

  // "Reset flows" previously reset only the browser state.  Clear a server
  // reservation too, so an abandoned pre-deposit cannot masquerade as a
  // stored item or block the next depositor.
  wrap('k-reset-flows', function (orig) {
    abandonDeposit();
    orig();
  });

  wrap('ai-continue', function (orig) {
    var S = C.getState();
    if (S.demo.ai !== 'approved') { C.toast(C.L('Inspection did not pass', 'ผลตรวจไม่ผ่าน'), 'err'); return; }
    S.dep.ack = 'wait';
    S.dep.ackT = true;
    C.go('07');
    requestDepositUnlock();
  });

  function requestDepositUnlock() {
    if (!st.txId || st.unlockPending) return;
    var S = C.getState();
    st.unlockPending = true;
    S.dep.ack = 'wait'; S.dep.ackT = true; C.render();
    api('/api/kiosk/deposit/' + st.txId + '/unlock', { method: 'POST' })
      .then(function () {
        st.unlockPending = false;
        var s = C.getState();
        s.dep.ack = 'ok';
        C.render();
      })
      .catch(function (err) {
        st.unlockPending = false;
        var s = C.getState();
        s.dep.ack = err.status === 504 ? 'timeout' : 'fail';
        C.render();
        refreshKiosk();
      });
  }

  wrap('unlock-send', function (orig) {
    if (!st.txId) { orig(); return; }
    requestDepositUnlock();
  });

  wrap('w-confirm', function (orig) {
    if (!st.txId || st.sensorWeight != null) { orig(); return; }
    C.toast(C.L('Measuring…', 'กำลังชั่ง…'));
    api('/api/kiosk/deposit/' + st.txId + '/measure', { method: 'POST' })
      .then(function (measured) {
        var S = C.getState();
        S.demo.weight = 'stable';
        st.sensorWeight = measured.weight_kg;
        C.getState().dep.weightWarn = null;
        st.weightSeries = [measured.weight_kg];
        C.go('09');
      })
      .catch(function (err) {
        C.toast(err.message, 'err');
        refreshKiosk();
      });
  });

  wrap('pin-next', function (orig) {
    var S = C.getState();
    if ((S.dep.pinStage || 1) === 1) {
      orig();
      return;
    }
    if (S.dep.pin2.length !== C.CFG.pinLen || S.dep.pin !== S.dep.pin2) {
      orig();
      return;
    }
    api('/api/kiosk/deposit/' + st.txId + '/confirm', {
      method: 'POST',
      json: { pin: S.dep.pin, confirm: S.dep.pin2 }
    }).then(function (secrets) {
      rememberDepositSecrets(st.txId, secrets);
      if (st.tx) st.tx.status = 'awaiting_closure';
      S.dep.pinErr = '';
      C.toast(C.L('PIN saved', 'บันทึก PIN แล้ว'));
      C.go('11');
      refreshKiosk();
    }).catch(function (err) {
      S.dep.pinErr = err.message;
      C.render();
      toastErr(err);
    });
  });

  function finishDepositLock(locked) {
    var S = C.getState();
    st.lockPending = false;
    st.claimUrl = locked.claim_url || (st.claimToken
      ? st.config.public_base_url + '/claim?t=' + st.claimToken
      : null);
    upsertTx({ id: st.txId, recoveryCode: st.recoveryCode });
    // The prototype's demo state defaults to 'claimed', which makes screen 12
    // hide the claim QR.  A freshly locked deposit is always waiting for its
    // owner to scan the QR.
    S.demo.claim = 'waiting';
    S.dep.lockAck = 'ok';
    S.dep.doneId = st.txId;
    C.go('12');
    refreshAll();
  }

  function requestDepositLock() {
    if (st.lockPending) return;
    st.lockPending = true;
    api('/api/kiosk/deposit/' + st.txId + '/lock', { method: 'POST' })
      .then(finishDepositLock)
      .catch(function (err) {
        st.lockPending = false;
        var body = err.body || {};
        if (err.status === 409 && (body.error === 'weight_changed' || body.code === 'weight_changed' ||
            /weight changed/i.test(err.message || ''))) {
          // The item changed after "confirm weight": weigh again and set a new PIN.
          var S0 = C.getState();
          st.sensorWeight = null;
          st.weightSeries = [];
          st.claimToken = null;
          st.claimUrl = null;
          S0.dep.pin = ''; S0.dep.pin2 = ''; S0.dep.pinStage = 1; S0.dep.pinErr = '';
          S0.dep.lockAck = 'wait';
          S0.dep.weightWarn = C.L(
            'The weight changed after it was confirmed (' + err.message + '). Weigh the item again and set a new PIN.',
            'น้ำหนักเปลี่ยนไปจากที่ยืนยันไว้ (' + err.message + ') กรุณาชั่งน้ำหนักใหม่และตั้ง PIN ใหม่');
          C.go('08');
          refreshAll();
          return;
        }
        return refreshKiosk().then(function (snap) {
          if (snap.tx && snap.tx.status === 'active' && restoreDepositSecrets(st.txId)) {
            finishDepositLock({ claim_url: null });
            return;
          }
          var S = C.getState();
          S.dep.lockAck = err.status === 504 ? 'timeout' : 'fail';
          C.render();
          toastErr(err);
        });
      });
  }

  wrap('secure-confirm', function () {
    if (!st.txId || st.lockPending) return;
    var S = C.getState();
    S.dep.lockAck = 'wait'; C.render();
    var status = st.tx && st.tx.status;
    if (status === 'active' && restoreDepositSecrets(st.txId)) {
      finishDepositLock({ claim_url: null });
      return;
    }
    if (status === 'awaiting_closure') {
      restoreDepositSecrets(st.txId);
      requestDepositLock();
      return;
    }
    api('/api/kiosk/deposit/' + st.txId + '/confirm', {
      method: 'POST',
      json: { pin: S.dep.pin, confirm: S.dep.pin2 }
    }).then(function (secrets) {
      rememberDepositSecrets(st.txId, secrets);
      requestDepositLock();
    }).catch(function (err) {
      S.dep.lockAck = err.status === 504 ? 'timeout' : 'fail';
      C.render();
      toastErr(err);
      refreshKiosk();
    });
  });

  // The prototype's "scan accepted" step, kept so a camera scan follows the
  // same path as the original flow.
  var protoRetScanOk = acts['ret-scan-ok'];
  function acceptPickupTx(tx) {
    st.txId = tx.id;
    st.tx = tx;
    upsertTx(mapTx(tx));
    C.getState().ret.scanState = null;
    protoRetScanOk();
    refreshKiosk();
  }

  wrap('ret-scan-ok', function (orig) {
    var token = null;
    try {
      token = st.pickupUrl && new URL(st.pickupUrl, window.location.origin).searchParams.get('t');
    } catch (e) { token = null; }
    if (!token) {
      C.getState().ret.scanState = 'invalid';
      C.render();
      C.toast(C.L('Claim this storage and open a pickup pass first', 'รับสิทธิ์รายการฝากและเปิดบัตรรับของก่อน'), 'err');
      return;
    }
    api('/api/kiosk/scan', { method: 'POST', json: { token: token } })
      .then(function (tx) {
        st.txId = tx.id;
        st.tx = tx;
        upsertTx(mapTx(tx));
        orig();
        refreshKiosk();
      })
      .catch(function (err) {
        C.getState().ret.scanState = 'invalid';
        C.render();
        toastErr(err);
      });
  });

  wrap('ret-pin-verify', function (orig) {
    if (!st.txId) { orig(); return; }
    var S = C.getState();
    api('/api/kiosk/retrieval/' + st.txId + '/verify', { method: 'POST', json: { pin: S.ret.pin } })
      .then(function (quote) {
        st.quote = quote;
        st.paymentId = null;
        st.checkoutUrl = null;
        S.demo.pay = 'unpaid';
        S.ret.paidAdv = false;
        S.ret.pinErr = '';
        S.ret.quoteAt = C.vnow();
        C.go('15');
      })
      .catch(function (err) {
        S.ret.pinTries = (S.ret.pinTries || 0) + 1;
        S.ret.pinErr = err.status === 429 ? err.message : C.L('Incorrect PIN', 'PIN ไม่ถูกต้อง');
        S.ret.pin = '';
        C.render();
      });
  });

  wrap('ret-to-pay', function (orig) {
    if (!st.txId) { orig(); return; }
    api('/api/kiosk/retrieval/' + st.txId + '/payment', { method: 'POST' }).then(function (payment) {
      st.paymentId = payment.id;
      st.checkoutUrl = payment.checkout_url;
      if (payment.quote) st.quote = payment.quote;   // amount = this payment
      if (payment.status === 'paid') C.getState().demo.pay = 'paid';
      C.getState().ret.quoteAt = C.vnow();
      C.go('16');
    }).catch(toastErr);
  });

  wrap('ret-open-checkout', function (orig) {
    if (!st.checkoutUrl) { orig(); return; }
    window.open(st.checkoutUrl, '_blank', 'noopener');
  });

  wrap('ret-pay-check', function (orig, val) {
    if (!st.paymentId) { orig(val); return; }
    api('/api/payment/' + st.paymentId).then(function (payment) {
      if (payment.status === 'paid') {
        var S = C.getState();
        var tx = C.activeTx();
        if (tx) { tx.payment = 'paid'; tx.paidAt = C.vnow(); tx.billingEnd = C.vnow(); }
        S.demo.pay = 'paid';
        S.ret.paidAdv = false;
        S.ret.unlock = 'wait';
        C.go('17');
        refreshAll();
      } else if (payment.status === 'expired') {
        C.getState().demo.pay = 'expired';
        C.render();
      } else {
        C.toast(C.L('Payment not confirmed yet', 'ยังไม่ยืนยันการชำระเงิน'), 'err');
      }
    }).catch(toastErr);
  });

  // Payment screen (16): move on as soon as the payment is confirmed -- on the
  // gateway's pay/tx events and by a light 1.5 s check -- instead of waiting
  // for "I've completed payment".  The collect screen then unlocks by itself.
  var payWatchBusy = false;
  function autoPaymentCheck() {
    if (!LIVE.active || !st.paymentId || payWatchBusy || C.getState().screen !== '16') return;
    payWatchBusy = true;
    api('/api/payment/' + st.paymentId)
      .then(function (payment) {
        if (payment.status === 'paid' && C.getState().screen === '16') acts['ret-pay-check']();
      })
      .catch(function () {})
      .then(function () { payWatchBusy = false; });
  }
  window.setInterval(autoPaymentCheck, 1500);

  wrap('ret-unlock', function (orig) {
    if (!st.txId) { orig(); return; }
    var S = C.getState();
    S.ret.unlock = 'wait'; S.ret.unT = true; C.render();
    api('/api/kiosk/retrieval/' + st.txId + '/unlock', { method: 'POST' })
      .then(function () {
        var s = C.getState();
        s.ret.unlock = 'ok';
        C.render();
      })
      .catch(function (err) {
        var s = C.getState();
        s.ret.unlock = err.status === 504 ? 'timeout' : 'fail';
        C.render();
        refreshKiosk();
      });
  });

  // Screen 17 (collect the item): send the real unlock.  The prototype's flow
  // timer (app.js ensureFlowTimers) flips ret.unlock to 'ok' one second after
  // the screen opens without any command reaching the locker, so the kiosk
  // said "unlocked" while the door stayed shut.  Mark that timer as armed and
  // unlock through the gateway instead; the screen shows success only after
  // the locker node acknowledges the command.
  (function () {
    var go = C.go;
    C.go = function (id) {
      var toCollect = LIVE.active && String(id) === '17';
      if (toCollect) {
        var S = C.getState();
        if (S.ret && S.ret.unlock === 'wait') S.ret.unT = true;
      }
      var result = go.apply(this, arguments);
      if (toCollect) autoRetrievalUnlock();
      return result;
    };
  })();
  function autoRetrievalUnlock() {
    var S = C.getState();
    if (!st.txId || !S.ret || S.ret.unlock !== 'wait') return;
    if (st.retUnlockSentFor === st.txId) return;  // once per retrieval; retries use the button
    st.retUnlockSentFor = st.txId;
    acts['ret-unlock']();
  }

  wrap('ret-secure', function (orig) {
    if (!st.txId) { orig(); return; }
    var S = C.getState();
    if (S.ret.secBusy) return;
    S.ret.lockAck = 'wait'; S.ret.secBusy = true; S.ret.secErr = null; C.render();
    var id = st.txId;
    // complete is skipped when a previous press already confirmed removal.
    var removed = st.tx && st.tx.id === id && st.tx.status === 'awaiting_closure';
    (removed ? Promise.resolve() : api('/api/kiosk/retrieval/' + id + '/complete', { method: 'POST' }))
      .then(function () {
        return api('/api/kiosk/retrieval/' + id + '/finish', { method: 'POST' });
      })
      .then(function (finished) {
        var s = C.getState();
        s.ret.lockAck = 'ok';
        s.ret.secBusy = false;
        s.ret.receipt = finished.receipt;
        s.ret.doneId = st.txId;        // receipt shows THIS retrieval
        s.demo.pay = 'unpaid';          // next retrieval starts unpaid
        s.ret.returnAt = C.vnow();     // starts the 15 s countdown
        upsertTx({
          id: st.txId,
          storage: 'completed',
          weight: finished.receipt.weight_kg,
          retrievedAt: C.vnow(),
          billingEnd: C.vnow(),
          fee: {
            base: finished.receipt.base_fee_satang / 100,
            rate: finished.receipt.rate_satang_per_kg_hour / 100,
            kg: finished.receipt.weight_kg,
            hours: Math.round(finished.receipt.billable_minutes / 60 * 100) / 100,
            total: finished.receipt.amount_satang / 100
          }
        });
        st.txId = null;
        st.quote = null;
        refreshAll();
        C.go('19');
        window.clearTimeout(st.receiptTimer);
        st.receiptTimer = window.setTimeout(function () {
          if (C.getState().screen === '19') acts['ret-end']();
        }, 15000);
      })
      .catch(function (err) {
        var s = C.getState();
        s.ret.secBusy = false;
        s.ret.lockAck = err.status === 504 ? 'timeout' : 'fail';
        s.ret.secErr = err.status === 409 && /weight|stable|empty|take the item/i.test(err.message || '')
          ? C.L('The locker does not read empty yet. Take everything out, close the door and press again.',
                'ตู้ยังไม่ว่าง นำของออกให้หมด ปิดประตู แล้วกดอีกครั้ง')
          : err.message;
        C.render();
        toastErr(err);
        refreshKiosk();
      });
  });

  /* ---------------- mobile ---------------- */
  // The kiosk is a device surface; a phone user pressing "back" from claim /
  // payment / recovery must land on their own storage, never on a kiosk URL.
  wrap('m-go-kiosk', function () {
    C.go('20');
  });

  /* Recovery is not implemented server-side in this build; never accept a code
     in the browser, and never show the fixture code as if it were real. */
  wrap('m-rec-redeem', function () {
    C.toast(C.L('Recovery is handled by staff in this build', 'การกู้คืนต้องติดต่อเจ้าหน้าที่'), 'err');
  });

  wrap('m-transfer', function () {
    C.toast(C.L('Trusted-device transfer is not available in this build', 'การโอนสิทธิ์ยังไม่เปิดใช้ในระบบนี้'), 'err');
  });

  wrap('m-pay-confirm', function (orig) {    if (!LIVE.active) { orig(); return; }
    var tx = C.activeTx();
    var sessionId = tx && tx.live && tx.live.payment && tx.live.payment.id;
    if (!sessionId) { C.toast(C.L('Open the payment QR first', 'เปิด QR ชำระเงินก่อน'), 'err'); return; }
    var S = C.getState();
    S.demo.pay = 'verifying'; C.render();
    api('/api/payment/' + sessionId + '/confirm', { method: 'POST' })
      .then(function () {
        S.demo.pay = 'paid';
        C.toast(C.L('Payment confirmed - return to the kiosk', 'ชำระเงินแล้ว - กลับไปที่ตู้'));
        C.render();
        refreshAll();
      })
      .catch(function (err) {
        S.demo.pay = 'failed'; C.render(); toastErr(err);
      });
  });

  wrap('m-claim-done', function (orig) {
    var params = new URLSearchParams(window.location.search);
    var token = params.get('t');
    if (!LIVE.active || !token) { orig(); return; }
    api('/api/owner/claim', { method: 'POST', json: { token: token } }).then(function (claim) {
      st.ownerToken = claim.token;
      window.localStorage.setItem('lockly-owner-token', claim.token);
      st.txId = claim.tx.id;
      refreshOwner();
      orig();
    }).catch(toastErr);
  });

  function refreshOwner() {
    if (!st.ownerToken) return Promise.resolve();
    return api('/api/owner/storage').then(function (tx) {
      st.serverTx = [tx];
      hydrateTransactions([tx]);
      return api('/api/owner/pickup-qr', { method: 'POST' }).then(function (qr) {
        st.pickupUrl = qr.url;
        st.pickupToken = qr.token;
      }).catch(function () {});
    }).catch(function (err) {
      if (err.status === 401) { window.localStorage.removeItem('lockly-owner-token'); st.ownerToken = null; }
    });
  }

  wrap('m-qr-refresh', function (orig) {
    if (!LIVE.active) { orig(); return; }
    api('/api/owner/pickup-qr', { method: 'POST' }).then(function (qr) {
      st.pickupUrl = qr.url;
      st.pickupToken = qr.token;
      st.pickupIssuedAt = Date.now();
      C.getState().mobile.qrAt = C.vnow();
      C.render();
    }).catch(toastErr);
  });

  wrap('m-share-create', function (orig) {
    if (!LIVE.active) { orig(); return; }
    var S = C.getState();
    api('/api/owner/share', { method: 'POST', json: { nickname: (S.mobile.shareNick || 'Friend').slice(0, 40), ttl_minutes: 1440 } })
      .then(function (grant) {
        S.db.grants.unshift({
          id: grant.grant.id,
          nickname: grant.grant.nickname,
          storage: st.txId,
          status: 'active',
          createdAt: C.vnow(),
          expiresAt: grant.grant.expires_at * 1000,
          used: false,
          url: grant.url
        });
        S.modal = null;
        C.toast(C.L('Share link created - send the PIN separately', 'สร้างลิงก์แชร์แล้ว - ส่ง PIN แยกต่างหาก'));
        C.render();
      })
      .catch(toastErr);
  });

  /* ---------------- admin ---------------- */
  // The form's submit handler delegates to `admin-login`; wrap the real one.
  wrap('admin-login', function (orig) {
    var S = C.getState();
    // Entering the email and pressing Enter must not submit a half-filled form.
    if (!(S.admin.email || '').trim() || !(S.admin.pw || '')) {
      S.admin.loginErr = C.L('Enter your email and password first', 'กรอกอีเมลและรหัสผ่านให้ครบก่อน');
      C.render();
      return;
    }
    S.admin.loggingIn = true;
    S.admin.loginErr = '';
    C.render();
    api('/api/admin/login', {
      method: 'POST',
      json: { username: (S.admin.email || '').trim(), password: S.admin.pw || '' }
    }).then(function () {
      st.admin = true;
      S.admin.loggingIn = false;
      S.admin.authed = true;
      S.admin.loginErr = '';
      refreshAdmin().then(function () { C.go('31'); });
    }).catch(function (err) {
      S.admin.loggingIn = false;
      S.admin.authed = false;
      S.admin.loginErr = err.message;
      C.render();
    });
  });

  wrap('admin-logout', function (orig) {
    if (!LIVE.active) { orig(); return; }
    api('/api/admin/logout', { method: 'POST' }).then(function () {
      st.admin = false;
      C.getState().admin.authed = false;
      C.go('30');
    });
  });

  wrap('admin-maint-confirm', function (orig) {
    if (!LIVE.active || !st.admin) { orig(); return; }
    var lk = C.locker01();
    var next = lk.status === 'maintenance' ? 'available' : 'maintenance';
    api('/api/admin/locker/status', { method: 'POST', json: { status: next } })
      .then(function () {
        C.getState().modal = null;
        C.toast(C.L('Locker status updated', 'อัปเดตสถานะตู้แล้ว'));
        refreshAdmin();
      })
      .catch(toastErr);
  });

  wrap('admin-demo-reset-confirm', function (orig) {
    if (!LIVE.active || !st.admin) { orig(); return; }
    api('/api/admin/demo/reset', { method: 'POST' })
      .then(function (res) {
        C.getState().modal = null;
        C.toast(res && res.cancelled
          ? C.L('Locker reset — ' + res.cancelled + ' cancelled, locker available', 'รีเซ็ตแล้ว — ยกเลิก ' + res.cancelled + ' ตู้ว่างแล้ว')
          : C.L('Locker reset — available', 'รีเซ็ตตู้แล้ว — ว่าง'));
        refreshAdmin();
      })
      .catch(toastErr);
  });

  wrap('admin-inc-resolve', function (orig, val) {
    if (!LIVE.active || !st.admin) { orig(val); return; }
    var id = typeof val === 'string' ? val : C.getState().admin.incSel;
    api('/api/admin/incidents/' + encodeURIComponent(id) + '/resolve', { method: 'POST' })
      .then(function () {
        C.toast(C.L('Incident resolved', 'ปิดเหตุการณ์แล้ว'));
        refreshAdmin();
      })
      .catch(toastErr);
  });

  function handleEntryLinks() {
    var params = new URLSearchParams(window.location.search);
    var token = params.get('t');
    if (!token) return Promise.resolve();
    if (window.location.pathname === '/claim') {
      return api('/api/owner/claim', { method: 'POST', json: { token: token } }).then(function (claim) {
        st.ownerToken = claim.token;
        window.localStorage.setItem('lockly-owner-token', claim.token);
        st.txId = claim.tx.id;
        // Drop the claim URL from history so "back" cannot re-open it endlessly.
        if (window.location.pathname === '/claim') {
          window.history.replaceState(null, '', '/mobile');
        }
        C.go('20');
        return refreshOwner();
      }).catch(function (err) {
        toastErr(err);
        C.go('26');
      });
    }
    if (window.location.pathname === '/shared') {
      return api('/api/shared/accept', { method: 'POST', json: { token: token } }).then(function (shared) {
        st.ownerToken = shared.token;
        window.localStorage.setItem('lockly-owner-token', shared.token);
        window.history.replaceState(null, '', '/mobile');
        C.go('20');
        return refreshOwner();
      }).catch(toastErr);
    }
    return Promise.resolve();
  }

  /* ---------------- prototype scaffolding ---------------- */
  /* Live pages must never fall back to the fixture world: an empty state is the
     truth until the API answers. */
  function clearFixtureWorld() {
    var S = C.getState();
    var db = S.db || (S.db = {});
    db.tx = [];
    db.inspections = [];
    db.incidents = [];
    db.grants = [];
    db.cases = [];
    db.audit = [];
    db.events = [];
    db.lockers = { '01': { id: '01', installed: true, status: 'unavailable' } };
    C.render();
  }

  function hideScaffolding() {
    document.documentElement.classList.add('lockly-live');
    if (st.config && st.config.mode === 'mock') document.documentElement.classList.add('lockly-mock');
    var style = document.createElement('style');
    style.textContent =
      '.lockly-live #nav-fab,.lockly-live .nav-panel,.lockly-live #demo-fab,' +
      '.lockly-live .demo-panel,.lockly-live .proto-bar,.lockly-live [data-act^="demo-"]' +
      '{display:none!important}' +
      '.lockly-live.lockly-mock .proto-bar:has([data-act="ret-scan-ok"])' +
      '{display:flex!important}' +
      /* A live page re-renders when data changes; replaying the entrance animation
         on every render reads as flicker. Keep motion for navigation only. */
      '.lockly-live .reveal{animation:none!important}';
    document.head.appendChild(style);
  }

  function blockPage(title, detail) {    document.documentElement.classList.add('lockly-blocked');
    document.body.innerHTML =
      '<div style="min-height:100vh;display:grid;place-items:center;padding:32px;' +
      'font-family:\'IBM Plex Sans Thai\',system-ui,sans-serif;background:#0B3B39;color:#F8FAFC;text-align:center">' +
      '<div style="max-width:460px;display:grid;gap:12px">' +
      '<div style="font-weight:700;letter-spacing:.08em;color:#5EEAD4">LOCKLY</div>' +
      '<div style="font-size:22px;font-weight:600">' + title + '</div>' +
      '<div style="color:#CBD5E1;font-size:14px;line-height:1.6">' + detail + '</div>' +
      '</div></div>';
  }

  /* ---------------- boot ---------------- */
  function waitForState(done, tries) {
    tries = tries || 0;
    if (C.getState()) return done();
    if (tries > 80) return;
    window.setTimeout(function () { waitForState(done, tries + 1); }, 50);
  }

  function boot() {
    // Only a Gateway-served page carries this marker; the static prototype must
    // never probe for an API (that would log a 404 and change prototype behaviour).
    if (!window.LOCKLY_LIVE_BOOT) return;
    api('/api/config').then(function (config) {
      var path = window.location.pathname;
      var kioskPage = path === '/index.html' || path === '/kiosk';

      // A kiosk display on another computer authenticates with the kiosk token in
      // the URL once: /kiosk?kiosk=<token>. It is then kept on that device only.
      var params = new URLSearchParams(window.location.search);
      var urlToken = params.get('kiosk') || params.get('token');
      if (urlToken) {
        window.localStorage.setItem('lockly-kiosk-token', urlToken);
        window.history.replaceState(null, '', window.location.pathname);
        config.kiosk_token = urlToken;
      } else if (kioskPage && !config.kiosk_token) {
        var stored = window.localStorage.getItem('lockly-kiosk-token');
        if (stored) config.kiosk_token = stored;
      }

      if (kioskPage && !config.kiosk_token) {
        // The kiosk UI is a device surface with its own credential; a random visitor
        // must not get the prototype fixture world.
        blockPage(
          'Kiosk ต้องเปิดด้วย token ของอุปกรณ์',
          'Open <code>/kiosk?kiosk=&lt;token&gt;</code> on the kiosk device. ' +
          'สำหรับผู้ใช้ทั่วไป: <a style="color:#5EEAD4" href="/mobile">เปิดรายการฝากของฉัน</a>'
        );
        return;
      }
      LIVE.active = true;
      LIVE.config = st.config = config;
      waitForState(function () {
      hideScaffolding();
      clearFixtureWorld();
      st.ownerToken = window.localStorage.getItem('lockly-owner-token');
      api('/api/admin/session').then(function (s) {
        if (s && s.authenticated) {
          st.admin = true;
          C.getState().admin.authed = true;
          if (!kioskPage) refreshAdmin();
        }
      }).catch(function () {});
      if (kioskPage && config.kiosk_token) {
        subscribe();
        refreshKiosk()
          .then(refreshOwner)
          .then(handleEntryLinks)
          .then(refreshAll);
      } else if (kioskPage) {
        handleEntryLinks();
      } else {
        // Mobile / admin: never touch the kiosk stream or kiosk state, so those
        // pages do not re-render on locker telemetry.
        refreshOwner().then(handleEntryLinks);
      }
      window.setInterval(function () {
        api('/health').then(function (h) {
          st.health = h.services;
          st.mqtt = h.services.mqtt;
        }).catch(function () {});
      }, 15000);
      if (!kioskPage && /^\/admin(\.html)?$/.test(window.location.pathname)) subscribeAdmin();
      if (!kioskPage) {
        // The dashboard has no kiosk stream: poll the overview so the live sensor
        // snapshot (weight, temperature, presence, light) actually stays live.
        window.setInterval(function () {
          if (st.admin) refreshAdmin().catch(function () {});
        }, 5000);
      }
      });
    }).catch(function (err) {
      if (window.LOCKLY_LIVE_BOOT) {
        blockPage(
          'ไม่สามารถเชื่อมต่อ Gateway ได้',
          'The gateway is not reachable from this browser. Check the service and reload.'
        );
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();



