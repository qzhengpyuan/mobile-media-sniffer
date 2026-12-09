import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const PORT = Number(process.env.MMS_PORT || 18099);
const CDP = Number(process.env.MMS_CDP || 19222);
const CHROME = process.env.CHROME || 'google-chrome';
const PROFILE = mkdtempSync(join(tmpdir(), 'mms-e2e-'));

let failed = 0;
function ok(name, cond, detail) {
  if (cond) console.log('ok   ' + name);
  else { failed++; console.log('FAIL ' + name + (detail ? ' :: ' + detail : '')); }
}

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--disable-popup-blocking',
  '--remote-debugging-port=' + CDP,
  '--user-data-dir=' + PROFILE,
  'about:blank'
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function json(path) {
  const res = await fetch('http://127.0.0.1:' + CDP + path);
  return res.json();
}

async function waitVersion() {
  for (let i = 0; i < 60; i++) {
    try { return await json('/json/version'); } catch (e) { await sleep(250); }
  }
  throw new Error('devtools not reachable');
}

class Session {
  constructor(wsUrl) { this.ws = new WebSocket(wsUrl); this.id = 0; this.pending = new Map(); }
  ready() {
    return new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve(this));
      this.ws.addEventListener('error', (e) => reject(new Error('ws error')));
    });
  }
  send(method, params) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('cdp timeout ' + method)); }, 20000);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ id, method, params: params || {} }));
    });
  }
  wire() {
    this.ws.addEventListener('message', (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      if (!msg.id || !this.pending.has(msg.id)) return;
      const p = this.pending.get(msg.id);
      this.pending.delete(msg.id);
      clearTimeout(p.timer);
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
    });
  }
  close() { try { this.ws.close(); } catch (e) {} }
}

async function evalIn(session, expression) {
  const res = await session.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || 'eval failed');
  return res.result && res.result.value;
}

function pageSessions(version) {
  return json('/json/list').then((list) => list.filter((t) => t.type === 'page'));
}

async function attach(target) {
  const s = new Session(target.webSocketDebuggerUrl);
  s.wire();
  await s.ready();
  await s.send('Page.enable');
  await s.send('Runtime.enable');
  return s;
}

function readQueueScript() {
  return '(' + readQueue.toString() + ')()';
}

function readQueue() {
  var raw = [];
  try { raw = JSON.parse(localStorage.getItem('mms.queue.v1') || '[]'); } catch (e) {}
  var hit = raw.filter(function (x) { return String(x.url).indexOf('fixtures/ts/index.m3u8') >= 0; })[0] || null;
  return hit ? {
    savedAt: hit.savedAt || 0,
    // 落盘文件名记在 dl.saved 里；savedName 是另一处旧字段，这里两个都认。
    savedName: hit.savedName || (hit.dl && hit.dl.saved) || '',
    want: hit.want || 0,
    dlState: (hit.dl && hit.dl.state) || '',
    dlBytes: (hit.dl && hit.dl.bytes) || 0,
    dlError: (hit.dl && hit.dl.error) || ''
  } : null;
}

try {
  const version = await waitVersion();
  ok('devtools reachable', !!version.webSocketDebuggerUrl);

  const base = 'http://127.0.0.1:' + PORT;
  await fetch('http://127.0.0.1:' + CDP + '/json/new?' + encodeURIComponent(base + '/test/e2e.html'), { method: 'PUT' });

  let page = null;
  for (let i = 0; i < 40; i++) {
    const list = await pageSessions();
    page = list.find((t) => t.url.indexOf('/test/e2e.html') >= 0);
    if (page) break;
    await sleep(200);
  }
  ok('e2e page opened', !!page, page && page.url);
  const front = await attach(page);

  let ready = false;
  for (let i = 0; i < 50; i++) {
    try { ready = await evalIn(front, '!!window.__e2eReady'); } catch (e) { ready = false; }
    if (ready) break;
    await sleep(200);
  }
  ok('e2e page armed', ready);

  const clicked = await evalIn(front,
    '(function(){var h=document.getElementById("mms-host");var sr=h&&h.shadowRoot;var b=sr&&sr.querySelector(\'[data-act="merge"]\');if(!b)return "no button";b.click();return b.textContent.trim();})()');
  ok('download button clicked', clicked !== 'no button', String(clicked));

  const queuedAt = Date.now();
  let worker = null;
  for (let i = 0; i < 60; i++) {
    const list = await pageSessions();
    worker = list.find((t) => /mms-worker=1/.test(t.url));
    if (worker) break;
    await sleep(200);
  }
  ok('worker page spawned', !!worker, worker && worker.url);
  ok('worker spawns fast', Date.now() - queuedAt < 12000, (Date.now() - queuedAt) + 'ms');

  // 关键一条：把原来那个网页关掉，下载必须继续。
  await fetch('http://127.0.0.1:' + CDP + '/json/close/' + page.id);
  front.close();
  await sleep(600);

  const listAfter = await pageSessions();
  ok('original page closed', !listAfter.some((t) => t.url.indexOf('/test/e2e.html') >= 0 && !/mms-worker=1/.test(t.url)));

  const workerTarget = listAfter.find((t) => /mms-worker=1/.test(t.url));
  ok('worker survives page close', !!workerTarget);
  const work = await attach(workerTarget);

  let state = null;
  // 任务页在同一个 origin 下会用 localStorage 存队列；跨域固定地址打开时那里是隔离存储，读不到就不算失败。
  for (let i = 0; i < 120; i++) {
    try { state = await evalIn(work, readQueueScript()); } catch (e) { state = null; }
    if (state && (state.dlState === 'done' || state.dlState === 'error')) break;
    await sleep(250);
  }
  if (!state) {
    const dbg = await evalIn(work, 'location.href + " | " + document.readyState');
    console.log('debug worker storage: ' + dbg);
  }
  ok('worker queue entry present', !!state, JSON.stringify(state));
  if (state) {
    ok('download finished after page closed', state.dlState === 'done', state.dlState + ' ' + state.dlError);
    ok('saved as mp4', /\.mp4$/.test(state.savedName || ''), state.savedName);
    ok('bytes match fixture merge', state.dlBytes === 58183, 'bytes=' + state.dlBytes);
    ok('want cleared', state.want === 0, 'want=' + state.want);
    ok('saved timestamp written', state.savedAt > 0, String(state.savedAt));
  }
  work.close();
} catch (err) {
  failed++;
  console.log('FAIL harness :: ' + (err && err.message ? err.message : String(err)) + ' | ' + String(err && err.stack || '').split('\n').slice(1, 4).join(' <- '));
} finally {
  try { chrome.kill('SIGKILL'); } catch (e) {}
  try { server.kill('SIGTERM'); } catch (e) {}
}

if (failed) {
  console.log('\n' + failed + ' check(s) failed');
  process.exitCode = 1;
} else {
  console.log('\nall checks passed');
}
