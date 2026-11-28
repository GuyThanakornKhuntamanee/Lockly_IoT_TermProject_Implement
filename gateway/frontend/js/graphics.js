/* Lockly graphics — one outline icon family (Lucide-style) + original semi-3D illustrations.
   Illustrations are guidance only; they never imply unmeasured physical state. */
(function () {
  'use strict';
  var esc = window.LocklyCore.esc;
  var uid = 0;
  function nid(p) { return p + '-' + (++uid); }

  /* ---------------- icons (stroke family, 24 grid, currentColor) ---------------- */
  var P = {
    lock: '<rect x="4" y="11" width="16" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    package: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
    scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M4 12h16"/>',
    qrcode: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
    camera: '<path d="M4 8h3l2-2h6l2 2h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
    shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/>',
    check: '<path d="M5 13l4 4L19 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    alert: '<path d="M12 4l9 16H3l9-16z"/><path d="M12 10v5M12 18.5v.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 8v.01"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.8.3-1.4.9-1.4 1.9V14M12 17.5v.01"/>',
    chevR: '<path d="M9 6l6 6-6 6"/>',
    chevL: '<path d="M15 6l-6 6 6 6"/>',
    chevD: '<path d="M6 9l6 6 6-6"/>',
    arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowL: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M4.2 7.5l2.2 1.3M17.6 15.2l2.2 1.3M4.2 16.5l2.2-1.3M17.6 8.8l2.2-1.3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    history: '<path d="M3 12a9 9 0 1 0 2.6-6.4"/><path d="M3 4v5h5"/><path d="M12 8v4.5l3 1.8"/>',
    share: '<circle cx="6" cy="12" r="2.5"/><circle cx="17" cy="6" r="2.5"/><circle cx="17" cy="18" r="2.5"/><path d="M8.3 10.8l6.4-3.6M8.3 13.2l6.4 3.6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h9"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 1 0-5.7-5.7L11.5 7"/><path d="M14 10a4 4 0 0 0-5.7 0L5.5 12.8a4 4 0 1 0 5.7 5.7L12.5 17"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M15.5 15.5L20 20"/>',
    filter: '<path d="M4 6h16l-6 7v5l-4 2v-7L4 6z"/>',
    download: '<path d="M12 4v11M8 11l4 4 4-4M5 20h14"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>',
    wifi: '<path d="M4 9a12 12 0 0 1 16 0M7 12.5a8 8 0 0 1 10 0M10 16a4 4 0 0 1 4 0M12 19.5v.01"/>',
    wifiOff: '<path d="M3 3l18 18M4 9a12 12 0 0 1 5-2.7M20 9a12 12 0 0 0-6.5-2.9M7 12.5a8 8 0 0 1 3-1.7M10 16a4 4 0 0 1 4.5.5M12 19.5v.01"/>',
    activity: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
    thermo: '<path d="M10 14.8V6a2 2 0 1 1 4 0v8.8a4 4 0 1 1-4 0z"/>',
    weight: '<circle cx="12" cy="7" r="3"/><path d="M7 10h10l2 10H5L7 10z"/>',
    cpu: '<rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>',
    database: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
    server: '<rect x="4" y="4" width="16" height="6" rx="1.5"/><rect x="4" y="14" width="16" height="6" rx="1.5"/><path d="M8 7v.01M8 17v.01"/>',
    bell: '<path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 2.5h-15L6 16z"/><path d="M10 21h4"/>',
    key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M17 12v3M20 12v2"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    dash: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="4" rx="1.5"/><rect x="13" y="10" width="7" height="10" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/>',
    box: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M4 11h16M9 7V5a3 3 0 0 1 6 0v2"/>',
    card: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/>',
    bot: '<rect x="5" y="8" width="14" height="10" rx="3"/><path d="M12 8V5M9 13v.01M15 13v.01M9 16.5c1.8 1 4.2 1 6 0"/>',
    siren: '<path d="M7 18v-5a5 5 0 0 1 10 0v5"/><path d="M5 18h14M12 3v2M5.5 6.5l1.4 1.4M18.5 6.5l-1.4 1.4"/><path d="M4 21h16"/>',
    life: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/>',
    sliders: '<path d="M5 6h14M5 12h14M5 18h14"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18M10.5 10.6A3 3 0 0 0 14 14M6.3 6.4C3.9 8 2.5 12 2.5 12s3.5 6.5 9.5 6.5c1.6 0 3-.4 4.2-1M17.9 15c2-1.5 3.1-3 3.1-3s-.6-1.1-1.7-2.2"/>',
    dots: '<circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/>',
    calendar: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    play: '<path d="M8 5l11 7-11 7V5z"/>',
    zap: '<path d="M13 3L5 14h6l-1 7 8-11h-6l1-7z"/>',
    clipboard: '<rect x="6" y="5" width="12" height="16" rx="2"/><path d="M9 5V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M9 11h6M9 15h4"/>',
    inbox: '<path d="M4 13h4l2 3h4l2-3h4"/><path d="M5 6h14l1.5 7v5a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2v-5L5 6z"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/>',
    send: '<path d="M4 12l16-7-7 16-2.5-6.5L4 12z"/>',
    flame: '<path d="M12 22a5 5 0 0 0 5-5c0-3.5-3-5.5-4-8.5-1 2-2.5 3-2.5 5 0 1-1 1.5-1.7 1C8.4 14.5 8 13 8.4 11.5 6.9 13.2 6 15 6 17a5 5 0 0 0 6 5z"/>',
    flask: '<path d="M9 3h6M10 3v6.5L4.8 18.6A2 2 0 0 0 6.5 21.5h11a2 2 0 0 0 1.7-2.9L14 9.5V3"/><path d="M7.5 15.5h9"/>',
    sword: '<path d="M12 2.5l2.5 3.5v7L12 16.5 9.5 13v-7L12 2.5z"/><path d="M7.5 13.5h9M12 16.5v3.5M10.5 20h3"/>',
    pill: '<rect x="2.7" y="8.7" width="18.6" height="8.6" rx="4.3" transform="rotate(-45 12 12)"/><path d="M9.2 9.2l5.6 5.6"/>',
    paw: '<ellipse cx="6.8" cy="11" rx="2" ry="2.5"/><ellipse cx="11" cy="8.5" rx="2" ry="2.6"/><ellipse cx="15.5" cy="9" rx="2" ry="2.6"/><ellipse cx="19" cy="12.5" rx="1.9" ry="2.3"/><path d="M12.9 13.6c2.8 0 5.1 1.9 5.1 4.2 0 1.8-1.8 3.2-5.1 3.2s-5.1-1.4-5.1-3.2c0-2.3 2.3-4.2 5.1-4.2z"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>'
  };
  function I(name, cls, size) {
    var d = P[name] || P.info;
    var st = size ? ' style="--od-icon-size:' + size + 'em"' : '';
    return '<svg class="od-icon' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + st + '>' + d + '</svg>';
  }

  /* ---------------- shared illustration scaffolding ---------------- */
  function open(inner, vb, cls) {
    var box = String(vb).indexOf(' ') >= 0 ? vb : vb + ' ' + vb;
    return '<svg class="' + (cls || '') + '" viewBox="0 0 ' + box + '" role="img" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }
  function lg(id, c1, c2) {
    return '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient>';
  }

  /* semi-3D locker: front + top + right side faces, soft contact shadow */
  function locker(opts) {
    opts = opts || {};
    var door = opts.door || 'closed'; /* closed | open | empty | glow */
    var g1 = nid('lkA'), g2 = nid('lkB'), g3 = nid('lkC');
    var idc = '<defs>' + lg(g1, '#5EEAD4', '#0D9488') + lg(g2, '#334155', '#1E293B') +
      lg(g3, '#E2E8F0', '#94A3B8') + '</defs>';
    var openDoor = door === 'open' || door === 'empty' || door === 'glow';
    var inner = openDoor
      ? '<rect x="60" y="52" width="150" height="170" rx="10" fill="#0F172A"/>' +
        '<rect x="70" y="62" width="130" height="150" rx="8" fill="' + (door === 'empty' ? '#1E293B' : '#134E4A') + '"/>' +
        (door === 'empty' ? '<path d="M85 175h100" stroke="#334155" stroke-width="3" stroke-linecap="round"/>' : '')
      : '';
    var body =
      /* contact shadow */
      '<ellipse cx="140" cy="236" rx="86" ry="12" fill="rgba(15,23,42,.14)"/>' +
      /* top face */
      '<path d="M56 46 L120 22 L226 22 L214 46 Z" fill="' + (door === 'glow' ? '#5EEAD4' : '#2DD4BF') + '"/>' +
      /* right face */
      '<path d="M214 46 L226 22 L226 196 L214 224 Z" fill="' + (door === 'glow' ? '#0F766E' : '#115E59') + '"/>' +
      /* front face */
      '<rect x="56" y="46" width="158" height="178" rx="12" fill="url(#' + g1 + ')"/>' +
      /* inner (when door open, drawn as cavity on left half with swinging panel) */
      (openDoor
        ? '<rect x="66" y="56" width="138" height="158" rx="9" fill="#0B3A36"/>' + inner +
          '<path d="M66 56 L110 56 L110 214 L66 214 Z" fill="url(#' + g2 + ')" opacity=".9"/>' +
          '<rect x="118" y="70" width="76" height="6" rx="3" fill="#2DD4BF" opacity=".5"/>'
        : '<rect x="70" y="62" width="130" height="146" rx="8" fill="rgba(255,255,255,.14)"/>' +
          '<rect x="82" y="74" width="106" height="10" rx="5" fill="rgba(255,255,255,.35)"/>' +
          '<rect x="82" y="94" width="70" height="8" rx="4" fill="rgba(255,255,255,.22)"/>' +
          '<rect x="168" y="120" width="18" height="46" rx="6" fill="#0F172A" opacity=".8"/>' +
          '<circle cx="177" cy="132" r="4" fill="#5EEAD4"/>') +
      /* door seam + handle when closed */
      (!openDoor ? '<path d="M70 62v146" stroke="rgba(255,255,255,.35)" stroke-width="2"/>' : '') +
      /* label plate */
      '<rect x="86" y="196" width="58" height="22" rx="6" fill="#0F172A" opacity=".85"/>' +
      '<circle cx="97" cy="207" r="5" fill="#5EEAD4"/>' +
      '<rect x="106" y="203" width="30" height="8" rx="4" fill="#5EEAD4" opacity=".8"/>';
    return open(idc + body, 280, 'illo-svg');
  }

  function packageBox(opts) {
    opts = opts || {};
    var g = nid('pk');
    var arrow = opts.arrow === 'in' ? '<path d="M20 60h44M52 46l14 14-14 14" stroke="#0D9488" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
      : opts.arrow === 'out' ? '<path d="M64 60H20M32 46L18 60l14 14" stroke="#06B6D4" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
      : '';
    return open('<defs>' + lg(g, '#FDE68A', '#F59E0B') + '</defs>' +
      '<ellipse cx="60" cy="118" rx="40" ry="8" fill="rgba(15,23,42,.12)"/>' +
      '<path d="M28 44 L60 30 L94 44 L60 58 Z" fill="#FCD34D"/>' +
      '<path d="M28 44 L60 58 L60 104 L28 90 Z" fill="url(#' + g + ')"/>' +
      '<path d="M94 44 L60 58 L60 104 L94 90 Z" fill="#D97706"/>' +
      '<path d="M44 37 L76 51" stroke="#0F766E" stroke-width="5" stroke-linecap="round"/>' +
      arrow, 120, 'illo-svg');
  }

  function phonePass(opts) {
    opts = opts || {};
    var g = nid('ph'), qr = nid('q');
    var qrBlocks = '';
    var r = window.LocklyCore.seededRand(7);
    for (var y = 0; y < 5; y++) for (var x = 0; x < 5; x++)
      if (r() > 0.45) qrBlocks += '<rect x="' + (34 + x * 7) + '" y="' + (56 + y * 7) + '" width="6" height="6" fill="#0F172A"/>';
    return open('<defs>' + lg(g, '#ECFEFF', '#CCFBF1') + '</defs>' +
      '<ellipse cx="60" cy="140" rx="34" ry="7" fill="rgba(15,23,42,.12)"/>' +
      '<rect x="26" y="16" width="68" height="118" rx="12" fill="#0F172A"/>' +
      '<rect x="30" y="22" width="60" height="106" rx="9" fill="url(#' + g + ')"/>' +
      '<rect x="50" y="26" width="20" height="5" rx="2.5" fill="#0F172A" opacity=".5"/>' +
      '<rect x="36" y="40" width="48" height="8" rx="4" fill="#0D9488"/>' +
      qrBlocks +
      '<rect x="36" y="96" width="48" height="6" rx="3" fill="#0F766E" opacity=".5"/>' +
      '<rect x="36" y="108" width="34" height="6" rx="3" fill="#0F766E" opacity=".3"/>' +
      (opts.check ? '<circle cx="96" cy="34" r="16" fill="#15803D"/><path d="M89 34l5 5 10-11" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' : '') +
      '', 120, 'illo-svg');
  }

  function cameraIllo() {
    var g = nid('cam');
    return open('<defs>' + lg(g, '#E2E8F0', '#94A3B8') + '</defs>' +
      '<ellipse cx="70" cy="118" rx="52" ry="9" fill="rgba(15,23,42,.12)"/>' +
      '<rect x="18" y="44" width="104" height="66" rx="14" fill="url(#' + g + ')"/>' +
      '<rect x="40" y="30" width="34" height="18" rx="6" fill="#64748B"/>' +
      '<circle cx="70" cy="77" r="26" fill="#0F172A"/><circle cx="70" cy="77" r="18" fill="#134E4A"/>' +
      '<circle cx="70" cy="77" r="10" fill="#06B6D4"/><circle cx="65" cy="72" r="4" fill="#A5F3FC"/>' +
      '<circle cx="110" cy="58" r="5" fill="#DC2626"/>', 140, 'illo-svg');
  }

  function scaleIllo() {
    var g = nid('sc');
    return open('<defs>' + lg(g, '#F1F5F9', '#CBD5E1') + '</defs>' +
      '<ellipse cx="70" cy="120" rx="54" ry="9" fill="rgba(15,23,42,.12)"/>' +
      '<rect x="22" y="86" width="96" height="28" rx="10" fill="url(#' + g + ')"/>' +
      '<rect x="30" y="40" width="80" height="52" rx="10" fill="#0F172A"/>' +
      '<rect x="38" y="50" width="64" height="24" rx="6" fill="#0D9488"/>' +
      '<rect x="44" y="56" width="40" height="12" rx="4" fill="#CCFBF1" opacity=".85"/>' +
      '<path d="M46 86c0-16 10-26 24-26s24 10 24 26" fill="#E2E8F0"/>' +
      '<circle cx="70" cy="102" r="4" fill="#64748B"/>', 140, 'illo-svg');
  }

  function chipIllo() {
    var g = nid('ch');
    return open('<defs>' + lg(g, '#2DD4BF', '#0D9488') + '</defs>' +
      '<ellipse cx="70" cy="118" rx="46" ry="9" fill="rgba(15,23,42,.12)"/>' +
      '<rect x="34" y="34" width="72" height="72" rx="14" fill="url(#' + g + ')"/>' +
      '<rect x="48" y="48" width="44" height="44" rx="8" fill="#0F172A"/>' +
      '<path d="M56 70h28M70 56v28" stroke="#5EEAD4" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M40 26v8M56 24v10M70 22v12M84 24v10M100 26v8M40 106v8M56 108v10M70 110v12M84 108v10M100 106v8" stroke="#0D9488" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M26 46h8M24 62h10M24 78h10M26 94h8M106 46h8M106 62h10M106 78h10M106 94h8" stroke="#0D9488" stroke-width="4" stroke-linecap="round"/>', 140, 'illo-svg');
  }

  function shieldIllo(opts) {
    opts = opts || {};
    var g = nid('sh');
    return open('<defs>' + lg(g, '#2DD4BF', '#0F766E') + '</defs>' +
      '<ellipse cx="70" cy="126" rx="40" ry="8" fill="rgba(15,23,42,.12)"/>' +
      '<path d="M70 18l44 18v34c0 28-19 46-44 56-25-10-44-28-44-56V36l44-18z" fill="url(#' + g + ')"/>' +
      '<path d="M70 30l32 13v26c0 21-14 35-32 42-18-7-32-21-32-42V43l32-13z" fill="rgba(15,23,42,.25)"/>' +
      (opts.key
        ? '<circle cx="70" cy="66" r="12" fill="#ECFEFF"/><path d="M70 74v22M70 88h8M70 94h6" stroke="#0F766E" stroke-width="5" stroke-linecap="round"/>'
        : '<path d="M52 68l12 12 24-26" stroke="#ECFEFF" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>') +
      '', 140, 'illo-svg');
  }

  function receiptIllo() {
    var g = nid('rc');
    return open('<defs>' + lg(g, '#FFFFFF', '#F1F5F9') + '</defs>' +
      '<ellipse cx="70" cy="126" rx="44" ry="8" fill="rgba(15,23,42,.12)"/>' +
      '<path d="M32 24h76v92l-9-7-9 7-9-7-9 7-9-7-9 7-9-7-9 7-7-6V24z" fill="url(#' + g + ')" stroke="#CBD5E1" stroke-width="2"/>' +
      '<rect x="42" y="40" width="56" height="8" rx="4" fill="#0D9488"/>' +
      '<rect x="42" y="56" width="44" height="6" rx="3" fill="#94A3B8"/>' +
      '<rect x="42" y="68" width="52" height="6" rx="3" fill="#94A3B8"/>' +
      '<rect x="42" y="84" width="56" height="10" rx="5" fill="#CCFBF1"/>' +
      '<circle cx="106" cy="34" r="14" fill="#15803D"/><path d="M100 34l4 4 8-9" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>', 140, 'illo-svg');
  }

  function handoffIllo() {
    var g = nid('ho');
    return open('<defs>' + lg(g, '#5EEAD4', '#0D9488') + '</defs>' +
      '<ellipse cx="90" cy="130" rx="70" ry="9" fill="rgba(15,23,42,.1)"/>' +
      '<rect x="14" y="46" width="64" height="80" rx="10" fill="url(#' + g + ')"/>' +
      '<rect x="22" y="56" width="48" height="46" rx="6" fill="#0B3A36"/>' +
      '<rect x="30" y="110" width="32" height="6" rx="3" fill="#0F172A" opacity=".6"/>' +
      '<rect x="98" y="38" width="52" height="92" rx="10" fill="#0F172A"/>' +
      '<rect x="103" y="45" width="42" height="78" rx="7" fill="#ECFEFF"/>' +
      '<rect x="110" y="56" width="28" height="28" rx="4" fill="#0F172A"/>' +
      '<rect x="110" y="92" width="28" height="6" rx="3" fill="#0D9488"/>' +
      '<path d="M78 84h18M90 76l8 8-8 8" stroke="#0D9488" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="150" cy="40" r="14" fill="#15803D"/><path d="M144 40l4 4 8-9" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>', 170, 'illo-svg');
  }

  function twoPhonesIllo() {
    var g = nid('tp');
    return open('<defs>' + lg(g, '#CCFBF1', '#A5F3FC') + '</defs>' +
      '<ellipse cx="90" cy="132" rx="72" ry="9" fill="rgba(15,23,42,.1)"/>' +
      '<rect x="16" y="34" width="54" height="94" rx="10" fill="#0F172A"/>' +
      '<rect x="21" y="41" width="44" height="80" rx="7" fill="url(#' + g + ')"/>' +
      '<rect x="28" y="52" width="30" height="8" rx="4" fill="#0D9488"/>' +
      '<rect x="28" y="66" width="24" height="6" rx="3" fill="#0F766E" opacity=".5"/>' +
      '<rect x="110" y="46" width="54" height="94" rx="10" fill="#0F172A"/>' +
      '<rect x="115" y="53" width="44" height="80" rx="7" fill="#ECFEFF"/>' +
      '<rect x="122" y="64" width="30" height="8" rx="4" fill="#06B6D4"/>' +
      '<rect x="122" y="78" width="24" height="6" rx="3" fill="#0891B2" opacity=".5"/>' +
      '<path d="M76 92h28M98 82l10 10-10 10" stroke="#0D9488" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="90" cy="60" r="14" fill="#0D9488"/><path d="M84 60h12M90 54v12" stroke="#fff" stroke-width="3" stroke-linecap="round"/>', 180, 'illo-svg');
  }

  function keyIllo() {
    var g = nid('ky');
    return open('<defs>' + lg(g, '#FDE68A', '#F59E0B') + '</defs>' +
      '<ellipse cx="80" cy="122" rx="52" ry="8" fill="rgba(15,23,42,.12)"/>' +
      '<circle cx="52" cy="70" r="26" fill="url(#' + g + ')" stroke="#D97706" stroke-width="3"/>' +
      '<circle cx="52" cy="70" r="10" fill="#F8FAFC"/>' +
      '<path d="M74 78l44 44M104 108l12 0M98 114l10 0" stroke="#D97706" stroke-width="10" stroke-linecap="round"/>' +
      '', 150, 'illo-svg');
  }

  /* premium semi-3D action locker — one family for Deposit / Retrieve / Attract.
     Parcel movement tells the story (no oversized arrows). Pure SVG + CSS, Pi-friendly. */
  function lockerActionInner(opts) {
    opts = opts || {};
    var mode = opts.mode || 'deposit';           /* deposit | retrieve */
    var idle = !!opts.idle;                      /* attract: door loop, no parcel */
    var accent = mode === 'deposit' ? '#0D9488' : '#06B6D4';
    var accentTop = mode === 'deposit' ? '#5EEAD4' : '#67E8F9';
    var accentDark = mode === 'deposit' ? '#0F766E' : '#0E7490';
    var gF = nid('actF'), gD = nid('actD'), gP = nid('actP');

    var door =
      '<g' + (idle ? ' class="door-swing"' : '') + '>' +
      /* swung-open door panel — hinge edge overlaps the locker frame (x=70)
         so it stays visually attached, including during the idle swing */
      '<path d="M70 54 L16 80 L16 208 L70 216 Z" fill="url(#' + gD + ')" stroke="' + accentDark + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M70 58 L24 82 L24 202 L70 212 Z" fill="rgba(255,255,255,.14)"/>' +
      '<rect x="30" y="134" width="12" height="34" rx="6" fill="#0F172A" opacity=".85"/>' +
      '<circle cx="36" cy="142" r="3" fill="' + accentTop + '"/>' +
      '</g>';

    var parcel = idle ? '' :
      '<g class="' + (mode === 'deposit' ? 'parcel-in' : 'parcel-out') + '">' +
      '<ellipse cx="46" cy="206" rx="26" ry="6" fill="rgba(15,23,42,.16)"/>' +
      '<path d="M24 176 L46 165 L70 176 L46 187 Z" fill="#FCD34D"/>' +
      '<path d="M24 176 L46 187 L46 210 L24 199 Z" fill="#F59E0B"/>' +
      '<path d="M70 176 L46 187 L46 210 L70 199 Z" fill="#D97706"/>' +
      '<path d="M35 170.5 L58 181.5" stroke="#0F766E" stroke-width="3.5" stroke-linecap="round"/>' +
      '</g>';

    var badge = mode === 'deposit'
      ? '<circle cx="252" cy="52" r="17" fill="' + accent + '"/><path d="M252 45v14M245 52h14" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>'
      : '<circle cx="252" cy="52" r="17" fill="' + accent + '"/><path d="M245 52l5 5 9-10" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';

    return '<defs>' +
      lg(gF, accentTop, accent) +
      lg(gD, '#F8FAFC', '#CBD5E1') +
      lg(gP, '#FDE68A', '#F59E0B') +
      '</defs>' +
      /* ambient rings + contact shadow */
      '<circle cx="160" cy="132" r="116" fill="none" stroke="var(--soft-2)" stroke-width="3" opacity=".85"/>' +
      '<circle cx="160" cy="132" r="94" fill="none" stroke="' + accent + '" stroke-width="2" opacity=".3" stroke-dasharray="6 10"/>' +
      '<ellipse cx="160" cy="230" rx="96" ry="12" fill="rgba(15,23,42,.14)"/>' +
      /* body: top + right + front */
      '<path d="M64 50 L130 24 L244 24 L234 50 Z" fill="' + accentTop + '"/>' +
      '<path d="M234 50 L244 24 L244 196 L234 220 Z" fill="' + accentDark + '"/>' +
      '<rect x="64" y="50" width="170" height="170" rx="14" fill="url(#' + gF + ')"/>' +
      /* interior cavity (visible through the open door) */
      '<rect x="74" y="62" width="96" height="146" rx="9" fill="#0B3A36"/>' +
      '<rect x="82" y="72" width="80" height="8" rx="4" fill="' + accentTop + '" opacity=".45"/>' +
      '<path d="M84 148h76" stroke="#134E4A" stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="156" cy="196" r="4" fill="' + accentTop + '" opacity=".8"/>' +
      /* right-side electronics panel */
      '<rect x="186" y="78" width="38" height="58" rx="8" fill="#0F172A" opacity=".9"/>' +
      '<circle cx="205" cy="94" r="5" fill="#22D3EE"/>' +
      '<circle cx="205" cy="112" r="5" fill="' + accentTop + '"/>' +
      '<rect x="196" y="124" width="18" height="5" rx="2.5" fill="#334155"/>' +
      /* front label plate */
      '<rect x="186" y="152" width="38" height="40" rx="8" fill="#0F172A" opacity=".75"/>' +
      '<rect x="192" y="160" width="26" height="6" rx="3" fill="' + accentTop + '"/>' +
      '<rect x="192" y="172" width="18" height="5" rx="2.5" fill="#94A3B8"/>' +
      door + parcel + badge;
  }
  function lockerAction(opts) {
    opts = opts || {};
    return '<svg class="illo-svg illo-action' + (opts.idle ? ' illo-idle' : '') + '" viewBox="0 0 300 250" role="img" aria-hidden="true" focusable="false">' +
      lockerActionInner(opts) + '</svg>';
  }

  function attractLocker() { /* decorative glow rings + slow door loop, never implies actuation */
    return open('<g class="illo-float">' + lockerActionInner({ mode: 'deposit', idle: true }) + '</g>', 300, 'illo illo-action');
  }

  function heroLocker(opts) {
    opts = opts || {};
    return open('<g class="illo-float">' + locker(opts).replace('class="illo-svg"', 'class="illo-svg"') + '</g>', 280, 'illo');
  }

  window.LocklyG = {
    I: I,
    illo: {
      locker: locker, package: packageBox, phone: phonePass, camera: cameraIllo,
      scale: scaleIllo, chip: chipIllo, shield: shieldIllo, receipt: receiptIllo,
      handoff: handoffIllo, twoPhones: twoPhonesIllo, key: keyIllo,
      attract: attractLocker, hero: heroLocker, action: lockerAction
    },
    nid: nid
  };
})();
