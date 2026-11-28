/* Access-surface check: what a LAN browser sees vs the kiosk device itself.
 *
 * Usage: node tools/access_check.cjs
 * Requires the local gateway (127.0.0.1:8000) and the Pi gateway (172.20.10.9:8000).
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const CHROME = fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  : 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const CDP = 9414;
const LOCAL = 'http://127.0.0.1:8000';
const LAN = process.env.ACCESS_LAN || 'http://172.20.10.9:8000';
const ENV = {};
for (const line of fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8').split(/\r?\n/)) {
  const i = line.indexOf('=');
  if (i > 0 && !line.startsWith('#')) ENV[line.slice(0, i).trim()] = line.slice(i + 1).trim();
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
function check(name, ok, detail) {
  results.push(ok);
  console.log((ok ? 'PASS' : 'FAIL') + ' | ' + name + (detail ? ' | ' + detail : ''));
}

async function main() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lockly-access-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=' + CDP, '--user-data-dir=' + profile,
    '--window-size=1440,900', '--hide-scrollbars', '--disable-extensions'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  let list = null;
  for (let i = 0; i < 80; i++) {
    try { list = await (await fetch('http://127.0.0.1:' + CDP + '/json/list')).json(); if (list && list.length) break; } catch (e) {}
    await sleep(250);
  }
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws error')); });
  let id = 0; const pending = new Map();
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id);
      m.error ? p.rej(new Error(m.error.message)) : p.res(m.result);
    }
  };
  const send = (method, params) => new Promise((res, rej) => {
    const i = ++id; pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });
  await send('Runtime.enable'); await send('Page.enable');
  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 200));
    return r.result.value;
  };
  const goto = async url => { await send('Page.navigate', { url }); await sleep(2500); };

  // 1. the public root redirects to the user page, never the kiosk
  await goto(LAN + '/');
  const lanText = await ev('document.body.innerText');
  check('public root lands on the user page', /รายการฝากของฉัน/.test(lanText));
  check('root path is /mobile', (await ev('location.pathname')) === '/mobile');
  check('public root exposes no kiosk UI', (await ev('getComputedStyle(document.querySelector("#demo-fab")||document.body).display')) === 'none');

  // 1b. kiosk without a device token is refused
  await goto(LAN + '/kiosk');
  const blockedText = await ev('document.body.innerText');
  check('kiosk without token is blocked', /ต้องเปิดด้วย token/.test(blockedText));

  // 1c. kiosk with the device token works from anywhere
  await goto(LAN + '/kiosk?kiosk=' + encodeURIComponent(ENV.KIOSK_TOKEN));
  await sleep(1500);
  check('kiosk with token boots live over the tunnel', await ev('!!(window.LocklyLive && window.LocklyLive.active)'));
  check('remote kiosk sees the real locker', /Locker|ตู้/.test(await ev('document.body.innerText')));

  // 2. kiosk on the device itself runs the live UI without prototype scaffolding
  await goto(LOCAL + '/kiosk');
  check('local kiosk boots live', await ev('!!(window.LocklyLive && window.LocklyLive.active)'));
  check('demo panel hidden', (await ev('getComputedStyle(document.querySelector("#demo-fab")||document.body).display')) === 'none');
  check('screen navigator hidden', (await ev('getComputedStyle(document.querySelector("#nav-fab")||document.body).display')) === 'none');
  const localText = await ev('document.body.innerText');
  check('no fixture secrets on screen', !/LocklyDemo!|LKRC-7K4Q/.test(localText));

  // 3. admin login shows no fixture credentials and only accepts server auth
  await goto(LOCAL + '/admin');
  const adminText = await ev('document.body.innerText');
  check('admin login hides fixture credentials', !/LocklyDemo!/.test(adminText));
  await ev('window.LocklyCore.getState().admin.email=' + JSON.stringify(ENV.ADMIN_USERNAME || 'admin'));
  await ev('window.LocklyCore.getState().admin.pw=' + JSON.stringify(ENV.ADMIN_PASSWORD || ''));
  await ev('window.LocklyActs["admin-login"]()');
  await sleep(4000);
  check('admin login reaches the dashboard', (await ev('window.LocklyCore.getState().screen')) === '31');
  check('admin has no demo panel', (await ev('getComputedStyle(document.querySelector("#demo-fab")||document.body).display')) === 'none');

  // 4. mobile owner surface
  await goto(LOCAL + '/mobile');
  check('mobile boots live', await ev('!!(window.LocklyLive && window.LocklyLive.active)'));
  check('mobile hides the demo panel', (await ev('getComputedStyle(document.querySelector("#demo-fab")||document.body).display')) === 'none');
  // claim/payment/recovery screens carry a "back to kiosk" action in the
  // prototype; for a phone user it must go to their storage instead.
  await ev('window.LocklyCore.go("28")');
  await ev('window.LocklyActs["m-go-kiosk"]("02")');
  await sleep(500);
  check('mobile back does not open the kiosk', (await ev('window.LocklyCore.getState().screen')) === '20');
  check('mobile stays on the user URL', (await ev('location.pathname')) === '/mobile');

  ws.close();
  chrome.kill();
  const passed = results.filter(Boolean).length;
  console.log('\n== SUMMARY ==');
  console.log('passed: ' + passed + '/' + results.length);
  process.exit(passed === results.length ? 0 : 1);
}

main().catch(err => { console.error('FATAL', err); process.exit(1); });
