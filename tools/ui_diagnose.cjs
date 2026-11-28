/* Reproduce the reported kiosk issues:
 *  1. modal flicker (render count while help is open)
 *  2. camera still streaming after capture
 *  3. AI screen shows the illustration instead of the photo
 *  4. cancelling a deposit leaves a server-side reservation
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const CHROME = fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  : 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const CDP = 9417;
const BASE = process.env.LOCKLY_BASE || 'http://127.0.0.1:8000';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  await fetch(BASE + '/api/dev/reset', { method: 'POST' }).catch(() => {});
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lockly-diag-'));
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
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300));
    return r.result.value;
  };
  const act = name => ev('(window.LocklyActs[' + JSON.stringify(name) + ']||function(){})()');
  const serverState = () => ev(`(async function(){
    var t = window.LocklyLive.config.kiosk_token;
    var r = await fetch('/api/kiosk/state', {headers:{'x-kiosk-token': t}});
    var s = await r.json();
    return {locker: s.locker.status, tx: s.tx && s.tx.status, txid: s.tx && s.tx.id};
  })()`);

  const kioskToken = process.env.LOCKLY_KIOSK_TOKEN || '';
  const kioskUrl = BASE + '/kiosk' + (kioskToken ? '?kiosk=' + encodeURIComponent(kioskToken) : '');
  await send('Page.navigate', { url: kioskUrl });
  await sleep(3000);
  const live = await ev('!!(window.LocklyLive && window.LocklyLive.active)');
  console.log('live:', live, '| url:', await ev('location.href'));
  if (!live) {
    console.log('body:', JSON.stringify((await ev('document.body.innerText')).slice(0, 160)));
    ws.close(); chrome.kill(); process.exit(1);
  }

  // 1. modal flicker
  await ev('(function(){ window.__r=0; var C=window.LocklyCore; var o=C.render; C.render=function(){window.__r++; return o.apply(C,arguments);}; })()');
  await act('k-help');
  await sleep(600);
  const modalOpen = await ev('window.LocklyCore.getState().modal');
  const before = await ev('window.__r');
  await sleep(8000);
  const after = await ev('window.__r');
  console.log('modal:', modalOpen, '| renders while open:', after - before);
  await act('modal-close');
  await sleep(300);

  // 2/4. deposit reservation + cancel
  await act('k-deposit');
  await ev('window.LocklyCore.getState().dep.guideAck=true');
  await act('dep-sel');
  await act('dep-sel-confirm');
  await sleep(1200);
  console.log('after reserve:', JSON.stringify(await serverState()));
  await act('dep-cancel');
  await act('dep-cancel-confirm');
  await sleep(1200);
  console.log('after cancel :', JSON.stringify(await serverState()));
  const direct = await ev(`(async function(){
    var t = window.LocklyLive.config.kiosk_token;
    var s = await (await fetch('/api/kiosk/state',{headers:{'x-kiosk-token':t}})).json();
    if (!s.tx) return 'no active tx';
    var r = await fetch('/api/kiosk/deposit/' + s.tx.id + '/cancel', {method:'POST', headers:{'x-kiosk-token':t}});
    return r.status + ' ' + (await r.text()).slice(0,120);
  })()`);
  console.log('direct cancel:', direct);

  // 3. camera capture then AI screen image source
  await act('k-deposit');
  await ev('window.LocklyCore.getState().dep.guideAck=true');
  await act('dep-sel');
  await act('dep-sel-confirm');
  await sleep(1000);
  for (var i = 0; i < 30 && (await ev('window.LocklyCore.getState().screen')) !== '04'; i++) await sleep(300);
  await act('dep-guide-next');
  for (var j = 0; j < 30 && (await ev('window.LocklyCore.getState().screen')) !== '05'; j++) await sleep(300);
  await act('cam-capture');
  await sleep(4200);
  const capturedSrc = await ev('(function(){var i=document.querySelector(".cam-frame img");return i?i.getAttribute("src").slice(0,40):"none";})()');
  const frameHtml = await ev('(function(){var f=document.querySelector(".cam-frame");return f?f.innerHTML.slice(0,160):"no frame";})()');
  console.log('captured frame img src:', capturedSrc);
  console.log('frame html:', JSON.stringify(frameHtml));
  await act('cam-use');
  await sleep(1500);
  const aiImgs = await ev('(function(){return [].map.call(document.querySelectorAll("img"),function(i){return i.getAttribute("src").slice(0,40);});})()');
  console.log('screen 06 imgs:', JSON.stringify(aiImgs));
  await act('dep-cancel');
  await act('dep-cancel-confirm');

  ws.close();
  chrome.kill();
}

main().catch(err => { console.error('FATAL', err); process.exit(1); });
