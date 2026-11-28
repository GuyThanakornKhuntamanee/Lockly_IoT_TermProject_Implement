/* Flicker check: count full re-renders and camera <img> churn over 10 s.
 * Usage: node tools/flicker_check.cjs [url]
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const CHROME = fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  : 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const CDP = 9415;
const TARGET = process.argv[2] || 'http://127.0.0.1:8000/kiosk';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lockly-flicker-'));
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

  await send('Page.navigate', { url: TARGET });
  await sleep(3000);
  const live = await ev('!!(window.LocklyLive && window.LocklyLive.active)');
  if (!live) { console.log('FAIL | kiosk is not in live mode'); process.exit(1); }

  await ev(`(function(){
    window.__renders = 0;
    window.__imgs = new Set();
    var C = window.LocklyCore;
    var orig = C.render;
    C.render = function(){ window.__renders++; return orig.apply(C, arguments); };
    new MutationObserver(function(){
      document.querySelectorAll('img[src*="camera/stream"]').forEach(function(i){ window.__imgs.add(i.src); });
    }).observe(document.body, { childList: true, subtree: true });
  })()`);

  await sleep(10000);
  const renders = await ev('window.__renders');
  const streams = await ev('window.__imgs.size');
  const screenText = await ev('document.body.innerText.slice(0,80)');
  console.log('renders in 10 s:', renders, '| distinct camera stream srcs:', streams);
  console.log('screen:', JSON.stringify(screenText));
  const ok = renders <= 3 && streams <= 1;
  console.log(ok ? 'PASS | no flicker loop' : 'FAIL | page is re-rendering too often');

  ws.close();
  chrome.kill();
  process.exit(ok ? 0 : 1);
}

main().catch(err => { console.error('FATAL', err); process.exit(1); });
