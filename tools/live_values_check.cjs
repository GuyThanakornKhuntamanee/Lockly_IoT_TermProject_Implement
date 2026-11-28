/* Live-values check: the weight on screen 08 must follow the node at ~1 Hz
 * without full re-renders. Usage: node tools/live_values_check.cjs
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const CHROME = fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  : 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const CDP = 9416;
const BASE = process.env.LOCKLY_BASE || 'http://127.0.0.1:8000';
const NODE = process.env.LOCKLY_NODE || 'http://127.0.0.1:8099';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lockly-values-'));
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
  const setWeight = kg => fetch(NODE + '/weight', { method: 'POST', body: JSON.stringify({ kg }) });
  const weightText = () => ev('(document.querySelector(\'[data-live="weight-value"]\') || {}).textContent || ""');

  await send('Page.navigate', { url: BASE + '/kiosk' });
  await sleep(3000);
  if (!(await ev('!!(window.LocklyLive && window.LocklyLive.active)'))) {
    console.log('FAIL | kiosk is not in live mode'); process.exit(1);
  }
  await ev('(function(){ window.__renders=0; var C=window.LocklyCore; var o=C.render; C.render=function(){window.__renders++; return o.apply(C, arguments);}; })()');
  await ev('window.LocklyCore.go("08")');
  await sleep(800);

  await setWeight(1.5);
  await sleep(2500);
  const first = await weightText();

  await setWeight(2.5);
  await sleep(2500);
  const second = await weightText();
  const renders = await ev('window.__renders');
  const confirmDisabled = await ev('(document.querySelector(\'[data-act="w-confirm"]\') || {}).disabled');

  console.log('weight after 1.5 kg:', first);
  console.log('weight after 2.5 kg:', second);
  console.log('full re-renders during the test:', renders, '| confirm disabled:', confirmDisabled);

  const ok = first === '1.50' && second === '2.50' && renders === 0 && confirmDisabled === false;
  console.log(ok ? 'PASS | values stream without re-render flicker' : 'FAIL | weight did not update live');
  ws.close();
  chrome.kill();
  process.exit(ok ? 0 : 1);
}

main().catch(err => { console.error('FATAL', err); process.exit(1); });
