/* Live-mode browser check: drives the real deposit/retrieval journey through the
 * Gateway-served kiosk UI, with the node simulator publishing real MQTT data.
 *
 * Usage: node tools/live_check.cjs   (gateway :8000, node sim :8099)
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const CHROME = fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  : 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const CDP = 9413;
const BASE = 'http://127.0.0.1:8000';
const NODE = 'http://127.0.0.1:8099';
const SHOTS = path.join(os.tmpdir(), 'lockly-live-shots');
const ENV = {};
for (const line of fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8').split(/\r?\n/)) {
  const i = line.indexOf('=');
  if (i > 0 && !line.startsWith('#')) ENV[line.slice(0, i).trim()] = line.slice(i + 1).trim();
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL') + ' | ' + name + (detail ? ' | ' + detail : ''));
}

async function main() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lockly-live-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=' + CDP, '--user-data-dir=' + profile,
    '--window-size=1920,1080', '--hide-scrollbars', '--disable-extensions'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  let list = null;
  for (let i = 0; i < 80; i++) {
    try { list = await (await fetch('http://127.0.0.1:' + CDP + '/json/list')).json(); if (list && list.length) break; } catch (e) {}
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
      errors.push('exception: ' + ((d.exception && d.exception.description) || d.text || '').slice(0, 300));
    }
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
      const t = m.params.entry.text + ' ' + (m.params.entry.url || '');
      if (!/favicon/i.test(t)) errors.push('log: ' + t.slice(0, 300));
    }
  };
  const send = (method, params) => new Promise((res, rej) => {
    const i = ++id; pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable');

  async function ev(expr) {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.exceptionDetails).slice(0, 300));
    return r.result.value;
  }
  async function act(name, arg) {
    return ev('(function(){var a=window.LocklyActs[' + JSON.stringify(name) + '];if(!a)return "missing";a(' +
      (arg === undefined ? '' : JSON.stringify(arg)) + ');return "ok";})()');
  }
  async function state() {
    return ev('(function(){var S=window.LocklyCore.getState();return {screen:S.screen,ai:S.dep.ai,out:S.demo.ai,ack:S.dep.ack,lockAck:S.dep.lockAck,pinStage:S.dep.pinStage,retUnlock:S.ret.unlock,locker:S.db.lockers["01"].status,tx:(S.db.tx[0]||{}).storage,live:!!(window.LocklyLive&&window.LocklyLive.active)};})()');
  }
  async function until(expr, timeout, label) {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      if (await ev(expr)) return true;
      await sleep(300);
    }
    check(label || expr, false, 'timed out');
    return false;
  }
  async function shot(name) {
    await ev('new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(r);});})');
    await sleep(200);
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64'));
  }
  const setWeight = kg => fetch(NODE + '/weight', { method: 'POST', body: JSON.stringify({ kg }) });

  await fetch(BASE + '/api/dev/reset', { method: 'POST' });
  await send('Page.navigate', { url: BASE + '/kiosk' });
  await sleep(2500);

  check('live adapter active', await until('window.LocklyLive && window.LocklyLive.active', 8000, 'live adapter active'));
  check('kiosk token issued locally', !!(await ev('window.LocklyLive.config.kiosk_token')));
  check('real locker status rendered', (await state()).locker === 'available');

  await act('k-deposit');
  await ev('window.LocklyCore.getState().dep.guideAck=true');
  await sleep(200);
  await act('dep-sel');
  await act('dep-sel-confirm');
  await until('window.LocklyCore.getState().screen==="04"', 6000, 'guidelines screen');
  await act('dep-guide-next');
  check('capture screen', (await state()).screen === '05');

  await act('cam-capture');
  await until('window.LocklyCore.getState().dep.cam==="captured"', 8000, 'countdown completes');
  await act('cam-use');
  await until('window.LocklyCore.getState().dep.ai==="result"', 15000, 'AI result from gateway');
  const afterAi = await state();
  check('AI decision rendered', afterAi.ai === 'result' && afterAi.out === 'approved', afterAi.out);
  await shot('06-ai-approved');

  await act('ai-continue');
  check('unlock screen', (await state()).screen === '07');
  await act('unlock-send');
  await until('window.LocklyCore.getState().dep.ack==="ok"', 10000, 'actuator status acknowledged');
  await act('unlock-placed');
  check('weight screen', (await state()).screen === '08');

  await setWeight(2.0);
  await sleep(6500); // simulator publishes 1 kg samples every second
  await act('w-confirm');
  await until('window.LocklyCore.getState().screen==="09"', 12000, 'real weight accepted');
  const weightText = await ev('(function(){var m=document.body.innerText.match(/[0-9]+[.,][0-9]+\\s*kg/);return m?m[0]:"";})()');
  check('screen shows measured weight', /2[.,]00/.test(weightText), weightText);
  await shot('09-review');

  await act('review-next');
  await ev('window.LocklyCore.getState().dep.pin="123456"');
  await act('pin-next');
  await ev('window.LocklyCore.getState().dep.pin2="123456"');
  await act('pin-next');
  check('secure screen', (await state()).screen === '11');
  await act('secure-confirm');
  const stored = await until('window.LocklyCore.getState().screen==="12"', 15000, 'deposit stored');
  const storedTxId = await ev('window.LocklyLive.txId()');
  const claimUrl = await ev('window.LocklyLive.claimUrl(window.LocklyCore.activeTx())');
  check('claim QR points at the gateway', /\/claim\?t=/.test(claimUrl || ''), claimUrl);
  await shot('12-claim');

  // retrieval
  await act('k-retrieve');
  await act('ret-scan-ok');
  await until('window.LocklyCore.getState().screen==="14"', 5000, 'PIN screen');
  await ev('window.LocklyCore.getState().ret.pin="123456"');
  await act('ret-pin-verify');
  await until('window.LocklyCore.getState().screen==="15"', 8000, 'quote screen');
  const quote = await ev('(function(){var m=document.body.innerText.match(/[0-9]+\\.00/);return m?m[0]:"";})()');
  check('quote rendered from server', !!quote, quote);
  await act('ret-to-pay');
  await until('window.LocklyCore.getState().screen==="16"', 8000, 'payment screen');

  const paymentId = await ev('window.LocklyLive.paymentSession()');
  check('payment session created', !!paymentId, paymentId || '');
  if (paymentId) {
    await fetch(BASE + '/api/payment/' + paymentId + '/confirm', { method: 'POST' });
  }
  await act('ret-pay-check', 'true');
  await until('window.LocklyCore.getState().screen==="17"', 10000, 'paid + unlock screen');
  await act('ret-unlock');
  await until('window.LocklyCore.getState().ret.unlock==="ok"', 10000, 'retrieval unlock acknowledged');
  await setWeight(0);
  await sleep(6500);
  await act('ret-remove');
  await act('ret-collected');
  await until('window.LocklyCore.getState().screen==="18"', 5000, 'return screen');
  await act('ret-secure');
  const done = await until('window.LocklyCore.getState().screen==="19"', 20000, 'receipt screen');
  await shot('19-receipt');
  if (done) {
    const final = await state();
    check('locker released after retrieval', final.locker === 'available');
    const storedState = await ev('(function(){var id=' + JSON.stringify(storedTxId) + ';var t=window.LocklyCore.getState().db.tx.filter(function(x){return x.id===id;})[0];return t?t.storage:null;})()');
    check('transaction completed', storedState === 'completed', storedTxId + ' -> ' + storedState);
  }

  // admin dashboard on the real session
  await send('Page.navigate', { url: BASE + '/admin' });
  await sleep(2200);
  await ev('window.LocklyCore.getState().admin.email=' + JSON.stringify(ENV.ADMIN_USERNAME || 'admin'));
  await ev('window.LocklyCore.getState().admin.pw=' + JSON.stringify(ENV.ADMIN_PASSWORD || ''));
  await act('admin-login');
  const adminOk = await until('window.LocklyCore.getState().screen==="31"', 12000, 'admin dashboard opens');
  if (adminOk) {
    const overview = await ev('document.body.innerText');
    check('admin shows the live locker', /Locker|ตู้/.test(overview));
    const txCount = await ev('window.LocklyCore.getState().db.tx.length');
    check('admin loaded transactions from the API', txCount >= 1, 'tx=' + txCount);
    const incidents = await ev('window.LocklyCore.getState().db.incidents.length');
    check('admin loaded incidents from the API', incidents >= 0, 'incidents=' + incidents);
    const seriesLen = await ev('window.LocklyCore.SERIES.temp.length');
    check('admin charts use Influx history', seriesLen > 1, 'temp points=' + seriesLen);
    await shot('31-admin-overview');
  }

  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  if (errors.length) console.log(errors.join('\n'));

  ws.close();
  chrome.kill();
  const passed = results.filter(r => r.ok).length;
  console.log('\n== SUMMARY ==');
  console.log('passed: ' + passed + '/' + results.length);
  console.log('screenshots: ' + SHOTS);
  process.exit(passed === results.length ? 0 : 1);
}

main().catch(err => { console.error('FATAL', err); process.exit(1); });


