/* Lockly end-to-end browser test — static server + headless Chrome (CDP).
   Usage: node tests/e2e.cjs   (set LOCKLY_ROOT to override the project path)   (writes screenshots to %TEMP%/lockly-shots) */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const ROOT = process.env.LOCKLY_ROOT || path.resolve(__dirname, '..');
const SHOTS = path.join(os.tmpdir(), 'lockly-shots');
const CHROME = fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  : 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9411, CDP = 9412;
const BASE = 'http://127.0.0.1:' + PORT;
const sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(SHOTS, { recursive: true });

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  if (p === '/') p = '/index.html';
  const file = path.resolve(ROOT, '.' + p);
  if (!file.startsWith(path.resolve(ROOT))) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  });
});

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL') + ' | ' + name + (detail ? ' | ' + detail : ''));
}

async function main() {
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lockly-profile-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=' + CDP, '--user-data-dir=' + profile,
    '--window-size=1920,1080', '--hide-scrollbars', '--disable-extensions'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  let chromeLog = '';
  chrome.stderr.on('data', d => { chromeLog += d; });

  let list = null;
  for (let i = 0; i < 60; i++) {
    try { list = await (await fetch('http://127.0.0.1:' + CDP + '/json/list')).json(); if (list && list.length) break; } catch (e) { /* retry */ }
    await sleep(250);
  }
  if (!list || !list.length) throw new Error('Chrome DevTools not available');
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws error')); });

  let id = 0; const pending = new Map(); const errors = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id);
      m.error ? p.rej(new Error(m.error.message)) : p.res(m.result);
    }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      errors.push('exception: ' + ((d.exception && d.exception.description) || d.text || '').slice(0, 400));
    }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      errors.push('console.error: ' + m.params.args.map(a => a.value != null ? a.value : (a.description || '')).join(' ').slice(0, 400));
    }
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
      const t = m.params.entry.text + ' ' + (m.params.entry.url || '');
      if (!/favicon/i.test(t)) errors.push('log: ' + t.slice(0, 400));
    }
  };
  const send = (method, params) => new Promise((res, rej) => {
    const i = ++id; pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable');

  async function goto(url) {
    /* cache-bust so hash-only changes become full reloads in headless Chrome */
    var i = url.indexOf('#');
    var busted = i < 0
      ? url + (url.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now()
      : url.slice(0, i) + '?t=' + Date.now() + url.slice(i);
    await send('Page.navigate', { url: busted });
    await sleep(1400);
  }
  async function ev(expr) {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.exceptionDetails).slice(0, 200));
    return r.result.value;
  }
  async function shot(name) {
    /* force two frames so the compositor commits the current scene */
    await send('Runtime.evaluate', { expression: 'new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(r);});})', awaitPromise: true });
    await sleep(250);
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64'));
  }
  async function clickText(text) {
    return ev('(function(){var els=[].slice.call(document.querySelectorAll("button,[data-act],a"));' +
      'var el=els.filter(function(e){return (e.textContent||"").replace(/\\s+/g," ").indexOf(' + JSON.stringify(text) + ')>=0;})[0];' +
      'if(el){el.click();return true;}return false;})()');
  }
  async function setVal(sel, val) {
    return ev('(function(){var el=document.querySelector(' + JSON.stringify(sel) + ');if(!el)return false;' +
      'var proto=el.tagName==="SELECT"?window.HTMLSelectElement.prototype:window.HTMLInputElement.prototype;' +
      'Object.getOwnPropertyDescriptor(proto.prototype||proto,"value").set.call(el,' + JSON.stringify(val) + ');' +
      'el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));return true;})()');
  }
  async function overflow() {
    return ev('Math.max(document.documentElement.scrollWidth,document.body.scrollWidth) - window.innerWidth');
  }

  /* ---------- 1. Kiosk idle + dialogs ---------- */
  await goto(BASE + '/index.html');
  check('kiosk boots to idle', await ev('!!document.querySelector(".brand-word") && !!document.querySelector("[data-act=k-welcome]")'));
  check('default language is Thai', await ev('document.documentElement.lang==="th"'));
  check('idle has tap CTA', await ev('!!document.querySelector("[data-act=k-welcome]")'));
  await shot('01-kiosk-idle');
  await ev('document.querySelector("[data-fk=lang]").click()'); await sleep(400);
  check('English applies after explicit toggle', await ev('document.documentElement.lang==="en"'));

  await clickText('Tap to start'); await sleep(600);
  check('welcome shows two action cards', await ev('!!document.querySelector("[data-act=k-deposit]") && !!document.querySelector("[data-act=k-retrieve]")'));
  check('welcome uses action-locker illustrations', await ev('document.querySelectorAll(".illo-action").length>=2'));
  await shot('02-kiosk-welcome');

  await clickText('Help'); await sleep(500);
  var helpOk = await ev('(function(){var d=document.getElementById("app-modal");if(!d||!d.open)return false;var t=d.textContent;return t.indexOf("FAQ")>=0&&t.indexOf("Deposit")>=0&&t.indexOf("recovery code")>=0;})()');
  check('Help modal opens with full content', helpOk);
  await shot('03-kiosk-help');
  await clickText('Got it'); await sleep(400);
  check('Help modal closes', await ev('!document.getElementById("app-modal")||!document.getElementById("app-modal").open'));

  await clickText('Pricing'); await sleep(500);
  var priceOk = await ev('(function(){var d=document.getElementById("app-modal");if(!d||!d.open)return false;var t=d.textContent;return t.indexOf("40.00")>=0&&t.indexOf("Simulated payment")>=0&&t.indexOf("formula")>=0;})()');
  check('Price modal shows formula + 2kg x 3h example + simulated notice', priceOk);
  await shot('04-kiosk-price');
  await clickText('Got it'); await sleep(400);

  /* theme + language */
  await ev('document.querySelector("[data-fk=theme]").click()'); await sleep(400);
  check('dark theme applies', await ev('document.documentElement.getAttribute("data-theme")==="dark"'));
  await shot('05-kiosk-welcome-dark');
  await ev('document.querySelector("[data-fk=theme]").click()'); await sleep(300);
  await ev('document.querySelector("[data-fk=lang]").click()'); await sleep(400);
  check('Thai locale applies', await ev('document.documentElement.lang==="th"'));
  /* commercial copy follows the selected language */
  await ev('(function(){var f=document.querySelector("[data-fk=demofab]");if(f&&!document.querySelector(".demo-panel"))f.click();return true;})()');
  await sleep(300);
  await ev('(function(){var b=document.querySelector("[data-act=c-open]");if(b){b.click();return true;}return false;})()');
  await sleep(1300);
  check('commercial shows Thai headline when TH selected', await ev('document.body.textContent.indexOf("อิสระมากขึ้น")>=0 && !!document.querySelector("[data-commercial]")'));
  await ev('document.querySelector("[data-commercial]").click()'); await sleep(900);
  check('commercial tap exits to idle', await ev('!document.querySelector("[data-commercial]") && !!document.querySelector("[data-act=k-welcome]")'));
  await ev('document.querySelector("[data-fk=lang]").click()'); await sleep(300);

  /* ---------- Screen 40 Commercial Mode ---------- */
  check('kiosk app registers 20 screens (19 + commercial)', await ev('Object.keys(window.LocklyScreens).length===20'));
  await ev('(function(){var b=document.querySelector("[data-act=c-open]");if(b){b.click();return true;}return false;})()');
  await sleep(1400);
  check('screen 40 renders commercial canvas', await ev('!!document.querySelector("[data-commercial]") && (document.body.textContent.indexOf("More freedom")>=0 || document.body.textContent.indexOf("อิสระมากขึ้น")>=0)'));
  check('persistent invitation visible', await ev('document.body.textContent.indexOf("Approach or tap")>=0 || document.body.textContent.indexOf("เดินเข้ามาใกล้")>=0'));
  check('scene fills the viewport', await ev('(function(){var a=document.querySelector(".csc.is-active");if(!a)return false;var r=a.getBoundingClientRect();return r.width>=window.innerWidth-6 && r.height>=window.innerHeight-6;})()'));
  await shot('40-scene-1');
  var HEADS = [
    ['More freedom', 'อิสระมากขึ้น'],
    ['Drop it off', 'ฝากสิ่งของได้ง่าย'],
    ['Smart by design', 'เทคโนโลยีที่ช่วยดูแล'],
    ['Your locker', 'ติดตามรายการฝากผ่านมือถือ'],
    ['Share with ease', 'แบ่งปันสิทธิ์รับของ'],
    ['Ready when you are', 'รับสิ่งของคืนด้วย QR'],
    ['Smart storage, made simple', 'ฝากง่าย รับคืนสะดวก']
  ];
  for (var scn = 2; scn <= 7; scn++) {
    await ev('document.querySelector("[data-act=c-scene][data-val=\\"' + scn + '\\"]").click()');
    await sleep(1050);
    check('scene ' + scn + ' active', await ev('document.querySelectorAll(".csc.is-active").length===1 && document.querySelector(".csc.is-active").getAttribute("data-scene")==="' + scn + '"'));
    check('scene ' + scn + ' headline (any language)', await ev('(function(){return document.body.textContent.indexOf(' + JSON.stringify(HEADS[scn - 1][0]) + ')>=0 || document.body.textContent.indexOf(' + JSON.stringify(HEADS[scn - 1][1]) + ')>=0;})()'));
    await shot('40-scene-' + scn);
  }
  check('scene 5 phones render side by side', await ev('(function(){var p=document.querySelectorAll("[data-scene=\\"5\\"] .c-phone-wrap");if(p.length<2)return false;var a=p[0].getBoundingClientRect(),b=p[1].getBoundingClientRect();return Math.abs(a.y-b.y)<60 && Math.abs(a.x-b.x)>100;})()'));
  await ev('(function(){var b=document.querySelector("[data-act=c-pause]");if(b){b.click();return true;}return false;})()');
  await sleep(450);
  check('pause freezes playback', await ev('window.LocklyCommercial.state.userPaused===true'));
  await ev('(function(){var b=document.querySelector("[data-act=c-resume]");if(b){b.click();return true;}return false;})()');
  await sleep(450);
  check('resume continues playback', await ev('window.LocklyCommercial.state.userPaused===false && window.LocklyCommercial.state.playing===true'));
  /* one complete loop: replay → scene 1, wait ~36 s → scene 1 again */
  await ev('document.querySelector("[data-act=c-replay]").click()');
  await sleep(700);
  check('replay starts at scene 1', await ev('window.LocklyCommercial.state.scene===0'));
  await sleep(36000);
  check('commercial loops back after full cycle', await ev('window.LocklyCommercial.state.scene===0'));
  check('loop alternates advertisement language to English', await ev('document.body.textContent.indexOf("More freedom")>=0 && window.LocklyCommercial.state.adLang==="en"'));
  await shot('40-loop-back-scene-1');
  /* presence event exits to Screen 01 */
  await ev('document.querySelector("[data-act=c-present]").click()');
  await sleep(1200);
  check('presence event exits to Screen 01', await ev('!document.querySelector("[data-commercial]") && document.body.textContent.indexOf("Tap to start")>=0'));
  check('Screen 01 intact (tap CTA present)', await ev('!!document.querySelector("[data-act=k-welcome]")'));
  await clickText('Tap to start'); await sleep(550);
  check('Screen 02 intact after commercial', await ev('!!document.querySelector("[data-act=k-deposit]") && !!document.querySelector("[data-act=k-retrieve]")'));
  /* absence + grace returns to commercial from Welcome */
  await ev('document.querySelector("[data-act=c-absent]").click()'); await sleep(350);
  await ev('document.querySelector("[data-act=c-grace]").click()');
  await sleep(1500);
  check('absence grace returns to commercial', await ev('!!document.querySelector("[data-commercial]")'));
  /* active deposit must not be interrupted by absence */
  await ev('(function(){var st=window.LocklyCore.getState();st.dep.step="06";st.screen="06";window.LocklyCore.render();return true;})()');
  await sleep(500);
  await ev('(function(){var b=document.querySelector("[data-act=c-absent]");if(b){b.click();return true;}return false;})()');
  await sleep(350);
  await ev('(function(){var b=document.querySelector("[data-act=c-grace]");if(b){b.click();return true;}return false;})()');
  await sleep(1500);
  check('active deposit blocks commercial entry', await ev('!document.querySelector("[data-commercial]") && window.LocklyCore.getState().screen==="06"'));
  await ev('(function(){window.LocklyActs["k-reset-flows"]();var st2=window.LocklyCore.getState();st2.dep.step="03";st2.screen="01";window.LocklyCore.render();window.LocklyCommercial.setPresence("unknown");return true;})()');
  await sleep(700);
  /* boot with unknown presence stays on the existing idle screen */
  await goto(BASE + '/index.html'); await sleep(1200);
  check('boot with unknown presence stays on idle', await ev('!document.querySelector("[data-commercial]") && document.body.textContent.indexOf("Tap to start")>=0'));
  /* reduced-motion preview */
  await ev('(function(){var f=document.querySelector("[data-fk=demofab]");if(f&&!document.querySelector(".demo-panel"))f.click();return true;})()');
  await sleep(350);
  await ev('document.querySelector("[data-act=c-open]").click()'); await sleep(950);
  await ev('document.querySelector("[data-act=c-reduced]").click()'); await sleep(550);
  check('reduced-motion preview applies', await ev('document.querySelector("[data-commercial]").classList.contains("c-force-reduced")'));
  await ev('document.querySelector("[data-act=c-reduced]").click()'); await sleep(350);
  await ev('document.querySelector("[data-commercial]").click()'); await sleep(950);
  check('final exit returns to idle', await ev('!document.querySelector("[data-commercial]") && document.body.textContent.indexOf("Tap to start")>=0'));

  /* ---------- payment hand-off regression (stuck payment screen) ---------- */
  await goto(BASE + '/index.html#s=16'); await sleep(900);
  check('unpaid payment screen offers status check', await ev('document.body.textContent.indexOf("check status")>=0'));
  await clickText("I've completed payment"); await sleep(600);
  check('checking while unpaid keeps kiosk waiting', await ev('document.body.textContent.indexOf("not confirmed")>=0'));
  /* mobile still verifying — must show a wait message, not a failure */
  await ev('(function(){var raw=localStorage.getItem("lockly-proto-v1");if(!raw)return false;var s=JSON.parse(raw);s.demo=s.demo||{};s.demo.pay="verifying";s.ret=s.ret||{};s.ret.paidAdv=false;localStorage.setItem("lockly-proto-v1",JSON.stringify(s));return true;})()');
  await clickText("I've completed payment"); await sleep(500);
  check('verifying payment gets a distinct wait message', await ev('document.body.textContent.indexOf("still being verified")>=0 && document.body.textContent.indexOf("not confirmed yet")<0'));
  /* return-URL confirmation — works even when storage is blocked or origins differ */
  await goto(BASE + '/index.html#s=16&paid=PS-000129'); await sleep(2600);
  check('return URL with paid session advances the kiosk', await ev('document.body.textContent.indexOf("Collect your item")>=0 || document.body.textContent.indexOf("Payment confirmed")>=0'));
  /* same-origin live tab: external write + polling */
  await ev('(function(){var raw=localStorage.getItem("lockly-proto-v1");if(!raw)return false;var s=JSON.parse(raw);var tx=(s.db.tx||[]).filter(function(t){return t.storage==="active";})[0];if(tx){tx.payment="unpaid";tx.paidAt=null;tx.billingEnd=null;}s.demo=s.demo||{};s.demo.pay="unpaid";s.ret=s.ret||{};s.ret.paidAdv=false;localStorage.setItem("lockly-proto-v1",JSON.stringify(s));return true;})()');
  await goto(BASE + '/index.html#s=16'); await sleep(900);
  await clickText("I've completed payment"); await sleep(500);
  var wrote = await ev('(function(){var raw=localStorage.getItem("lockly-proto-v1");if(!raw)return false;var s=JSON.parse(raw);var tx=(s.db.tx||[]).filter(function(t){return t.storage==="active";})[0];if(tx){tx.payment="paid";tx.paidAt=Date.now();tx.billingEnd=Date.now();}s.demo=s.demo||{};s.demo.pay="paid";s.ret=s.ret||{};s.ret.paidAdv=false;localStorage.setItem("lockly-proto-v1",JSON.stringify(s));return true;})()');
  check('simulated external payment written', wrote);
  await sleep(3400);
  check('kiosk picks up external payment by polling', await ev('document.body.textContent.indexOf("Collect your item")>=0 || document.body.textContent.indexOf("Payment confirmed")>=0'));
  check('stale not-paid alert cleared once paid', await ev('document.body.textContent.indexOf("not confirmed yet")<0'));

  /* ---------- 2. Deposit journey (scenario: empty) ---------- */
  await ev('(function(){var sel=document.querySelector("[data-bind=\\"scenario\\"]");' +
    'if(!sel){var fab=document.querySelector("[data-fk=\\"demofab\\"]");if(fab)fab.click();sel=document.querySelector("[data-bind=\\"scenario\\"]");}' +
    'return !!sel;})()');
  await setVal('[data-bind="scenario"]', 'empty');
  await sleep(700);
  await goto(BASE + '/index.html#s=03');
  await ev('document.querySelector("[data-act=dep-sel][data-val=\\"01\\"]").click()'); await sleep(300);
  await clickText('Confirm selection'); await sleep(500);
  check('guidelines step reachable', await ev('!!document.querySelector("[data-bind=\\"dep.guideAck\\"]")'));
  await ev('document.querySelector("[data-bind=\\"dep.guideAck\\"]").click()'); await sleep(400);
  await clickText('Continue'); await sleep(500);
  check('camera step reachable', await ev('document.body.textContent.indexOf("Take a photo")>=0'));
  await clickText('Capture photo'); await sleep(3800);
  check('photo captured', await ev('document.body.textContent.indexOf("Use this photo")>=0'));
  await clickText('Use this photo'); await sleep(2800);
  check('AI inspection approved', await ev('document.body.textContent.indexOf("No prohibited item detected")>=0'));
  await shot('06-kiosk-ai-approved');
  await clickText('Continue'); await sleep(1600);
  check('unlock acknowledged', await ev('document.body.textContent.indexOf("Acknowledged")>=0'));
  await clickText('I have placed the item'); await sleep(500);
  check('weight step offers back and cancel', await ev('!!document.querySelector("[data-act=dep-back-unlock]") && !!document.querySelector("[data-act=dep-cancel]")'));
  await ev('document.querySelector("[data-act=dep-cancel]").click()'); await sleep(300);
  check('cancel modal after unlock offers lock & cancel', await ev('(function(){var d=document.getElementById("app-modal");return !!(d&&d.open&&d.textContent.indexOf("Lock & cancel")>=0);})()'));
  await clickText('Keep depositing'); await sleep(300);
  await clickText('Back'); await sleep(300);
  check('weight step back returns to unlock step', await ev('document.body.textContent.indexOf("Open the locker & place your item")>=0'));
  await clickText('I have placed the item'); await sleep(500);
  await clickText('Confirm weight'); await sleep(500);
  check('review step reachable', await ev('document.body.textContent.indexOf("Review your deposit")>=0'));
  var wentPin = await clickText('Confirm & set PIN'); await sleep(700);
  check('pin entry screen reachable', await ev('!!document.querySelector("[data-act=pin-key]")'), 'clicked=' + wentPin);
  async function enterPin(code, actName) {
    var act = actName || 'pin-key';
    var n = 0;
    for (var ch of code) {
      var ok = await ev('(function(){var b=document.querySelector("[data-act=' + act + '][data-val=\\"' + ch + '\\"]");if(!b)return false;b.click();return true;})()');
      if (ok) n++;
      await sleep(60);
    }
    return n;
  }
  var keys1 = await enterPin('482915'); await sleep(200);
  await clickText('Continue'); await sleep(500);
  var keys2 = await enterPin('482915'); await sleep(200);
  check('keypad present for both PIN entries', keys1 > 0 && keys2 > 0, keys1 + '/' + keys2);
  await clickText('Confirm PIN'); await sleep(700);
  check('secure step reachable', await ev('document.body.textContent.indexOf("Secure your locker")>=0'));
  await clickText('Confirm & lock'); await sleep(2300);
  check('lock acknowledged on secure step', await ev('document.body.textContent.indexOf("Storage activated")>=0'));
  await clickText('Continue'); await sleep(800);
  check('deposit secured -> claim screen', await ev('document.body.textContent.indexOf("Deposit complete")>=0 && !!document.querySelector(".qr-frame")'));
  await shot('07-kiosk-deposit-claim');

  /* ---------- 3. Cross-app: claim on mobile ---------- */
  await clickText('Open claim on phone'); await sleep(2000);
  var claimUrl = await ev('location.pathname+location.hash');
  check('claim opens mobile.html#s=26', /mobile\.html/.test(claimUrl) && /s=26/.test(claimUrl), claimUrl);
  await sleep(2200);
  check('claim success shows recovery code', await ev('document.body.textContent.indexOf("recovery code")>=0 && document.body.textContent.indexOf("LKRC")>=0'));
  await shot('08-mobile-claim');
  await clickText('Open My Storage'); await sleep(800);
  var storText = await ev('document.body.textContent');
  check('cross-app state: My Storage shows new deposit', storText.indexOf('LK-000130') >= 0 || storText.indexOf('LK-0001') >= 0);
  check('mobile defaults to its own app screens', await ev('!!document.querySelector("[data-act=m-go]")'));
  await shot('09-mobile-storage');

  /* pickup pass + share */
  await goto(BASE + '/mobile.html#s=22'); await sleep(600);
  check('pickup pass renders QR', await ev('!!document.querySelector(".qr-frame svg")'));
  await shot('10-mobile-pickup');
  await goto(BASE + '/mobile.html#s=23'); await sleep(600);
  await clickText('Create share link'); await sleep(500);
  check('share dialog opens', await ev('(function(){var d=document.getElementById("app-modal");return !!(d&&d.open&&d.textContent.indexOf("Nickname")>=0);})()'));
  await ev('(function(){var d=document.getElementById("app-modal");if(!d)return false;var b=[].slice.call(d.querySelectorAll("button")).filter(function(x){return x.textContent.indexOf("Create")>=0&&x.textContent.indexOf("link")<0;})[0];if(b){b.click();return true;}return false;})()');
  await sleep(700);
  check('share link created', await ev('document.body.textContent.indexOf("SH-0")>=0'));
  await shot('11-mobile-share');
  await goto(BASE + '/mobile.html#s=24'); await sleep(600);
  check('history has date filter + sort', await ev('!!document.querySelector("[data-act=m-hist-filter]") && !!document.querySelector("[data-bind=\\"mobile.histSort\\"]")'));
  await goto(BASE + '/mobile.html#s=29'); await sleep(600);
  check('recovery chooser present', await ev('document.body.textContent.indexOf("Recover your access")>=0'));

  /* ---------- 4. Admin ---------- */
  await goto(BASE + '/admin.html'); await sleep(800);
  check('admin login screen', await ev('document.body.textContent.indexOf("Admin sign in")>=0'));
  /* clicking into the password field must NOT trigger a login attempt */
  await ev('(function(){var i=document.querySelector("[data-bind=\\"admin.pw\\"]");if(i){i.click();i.focus();}return !!i;})()');
  await sleep(500);
  check('clicking password field does not trigger login', await ev('document.body.textContent.indexOf("Sign-in failed")<0 && !!document.querySelector("[data-bind=\\"admin.pw\\"]")'));
  await ev('window.LocklyActs["admin-login"]()'); await sleep(300);
  check('empty login is refused with a message', await ev('!!document.body.textContent.match(/Enter your email and password first|กรอกอีเมลและรหัสผ่านให้ครบก่อน/)'));
  check('admin login has no prefilled email', await ev('(document.querySelector("[data-bind=\\"admin.email\\"]")||{}).value===""'));
  await setVal('[data-bind="admin.email"]', 'admin@lockly.demo');
  await setVal('[data-bind="admin.pw"]', 'LocklyDemo!');
  await clickText('Sign in'); await sleep(1600);
  check('admin overview after login', await ev('document.body.textContent.indexOf("IoT Operations")>=0'));
  await shot('12-admin-overview');
  await ev('document.querySelector("[data-fk=anbell]").click()'); await sleep(400);
  check('notification popover opens', await ev('!!document.querySelector(".notif-pop")'));
  await shot('13-admin-notifications');
  await ev('document.querySelector("[data-fk=anbell]").click()'); await sleep(300);

  await goto(BASE + '/admin.html#s=34'); await sleep(700);
  var rowCount = await ev('document.querySelectorAll(".table tbody tr").length');
  check('transactions table renders', rowCount > 0, rowCount + ' rows');
  await ev('document.querySelector("[data-act=admin-tx-sort][data-val=total]").click()'); await sleep(400);
  check('transaction sort works', await ev('document.querySelectorAll(".table tbody tr").length>0'));
  check('transaction pagination present', await ev('!!document.querySelector("[data-act=admin-tx-page]")'));
  await shot('14-admin-transactions');

  await goto(BASE + '/admin.html#s=35'); await sleep(700);
  check('payments analytics charts render', await ev('document.querySelectorAll(".chart svg").length>=2'));
  await goto(BASE + '/admin.html#s=33'); await sleep(700);
  check('iot tabs render', await ev('document.body.textContent.indexOf("Device topology")>=0 || document.body.textContent.indexOf("Topology")>=0'));
  await goto(BASE + '/admin.html#s=36'); await sleep(700);
  check('ai overview renders', await ev('document.body.textContent.indexOf("Approval rate")>=0'));
  await clickText('Inspection Logs'); await sleep(600);
  check('ai logs table renders', await ev('document.querySelectorAll(".table tbody tr").length>0'));
  await goto(BASE + '/admin.html#s=37'); await sleep(700);
  check('alerts screen renders', await ev('document.body.textContent.indexOf("Alerts & security")>=0'));
  await goto(BASE + '/admin.html#s=39'); await sleep(700);
  check('settings categories render', await ev('!!document.querySelector("[data-act=admin-set-cat]")'));

  /* ---------- 5. Retrieval journey (QR -> PIN -> payment -> collect -> receipt) ---------- */
  await goto(BASE + '/index.html#s=13'); await sleep(800);
  check('retrieval scan screen', await ev('document.body.textContent.indexOf("Show your pickup QR")>=0'));
  await clickText('Simulate valid scan'); await sleep(700);
  check('PIN verify after scan', await ev('!!document.querySelector("[data-act=ret-pin-key]")'));
  await enterPin('482915', 'ret-pin-key'); await sleep(250);
  await clickText('Verify PIN'); await sleep(800);
  check('billing summary renders', await ev('document.body.textContent.indexOf("Your storage")>=0'));
  await shot('15-kiosk-billing');
  await clickText('Pay simulated amount'); await sleep(800);
  check('payment QR with simulated notice', await ev('!!document.querySelector(".qr-frame") && document.body.textContent.indexOf("no real money")>=0'));
  await clickText('Open mock checkout on phone'); await sleep(2200);
  check('checkout opens mobile mock payment', await ev('location.pathname.indexOf("mobile.html")>=0 && document.body.textContent.indexOf("Confirm simulated payment")>=0'));
  await clickText('Confirm simulated payment'); await sleep(2000);
  check('payment confirmed once (idempotent)', await ev('document.body.textContent.indexOf("Already paid")>=0 || document.body.textContent.indexOf("Payment confirmed")>=0'));
  await shot('16-mobile-payment');
  await clickText('Return to kiosk'); await sleep(3000);
  check('kiosk advances to collect after paid', await ev('document.body.textContent.indexOf("Collect your item")>=0'));
  await clickText('Remove item'); await sleep(600);
  await clickText('Item fully out'); await sleep(600);
  check('removal confirmed', await ev('document.body.textContent.indexOf("Item collected")>=0'));
  await clickText('Item collected'); await sleep(800);
  check('secure return screen', await ev('document.body.textContent.indexOf("Close the door to finish")>=0'));
  await clickText('Confirm & lock'); await sleep(2500);
  check('lock accepted on return', await ev('document.body.textContent.indexOf("Transaction complete")>=0'));
  await clickText('View receipt'); await sleep(900);
  check('retrieval completes to receipt', await ev('document.body.textContent.indexOf("All done")>=0 && document.body.textContent.indexOf("Simulated payment")>=0'));
  await shot('17-kiosk-receipt');
  await clickText('Finish'); await sleep(900);
  check('finish returns to welcome', await ev('document.body.textContent.indexOf("What would you like to do")>=0'));

  /* ---------- 5. Overflow at representative widths ---------- */
  async function checkOverflow(url, width, height, label, mobile) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!mobile });
    await goto(url);
    var over = await overflow();
    check('no horizontal overflow — ' + label + ' @' + width, over <= 1, 'overflow=' + over);
    await send('Emulation.clearDeviceMetricsOverride');
    await sleep(300);
  }
  await checkOverflow(BASE + '/index.html#s=02', 1366, 768, 'kiosk', false);
  await checkOverflow(BASE + '/mobile.html#s=20', 320, 800, 'mobile', true);
  await checkOverflow(BASE + '/mobile.html#s=22', 430, 860, 'mobile', true);
  await checkOverflow(BASE + '/admin.html#s=31', 1024, 800, 'admin', false);
  await checkOverflow(BASE + '/admin.html#s=34', 1440, 900, 'admin', false);

  /* ---------- summary ---------- */
  var fails = results.filter(r => !r.ok);
  console.log('\n== SUMMARY ==');
  console.log('passed: ' + (results.length - fails.length) + '/' + results.length);
  console.log('console/page errors: ' + errors.length);
  errors.slice(0, 20).forEach(e => console.log('  ERR ' + e));
  console.log('screenshots: ' + SHOTS);
  fs.writeFileSync(path.join(SHOTS, 'results.json'), JSON.stringify({ results, errors }, null, 2));
  return fails.length === 0 && errors.length === 0;
}

main().then(ok => {
  server.close();
  process.exit(ok ? 0 : 1);
}).catch(err => {
  console.error('FATAL', err);
  server.close();
  process.exit(2);
});
