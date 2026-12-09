// 把本机脚本注入 neo 的脚本猫域（chrome.userScripts，MAIN world），改完再跑一次即可，不用重装、不用发版。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SRC = join(ROOT, 'media-sniffer.user.js');
const PORT = Number(process.env.MMS_CDP || 9227);
const SCRIPT_ID = 'mms-dev';

const list = await fetch('http://127.0.0.1:' + PORT + '/json/list').then((r) => r.json());
const sw = list.find((t) => t.type === 'service_worker' && t.url.indexOf('src/service_worker.js') >= 0);
if (!sw) {
  console.error('没找到脚本猫的 service worker。先跑 ~/.dsh/agent-browser/start-neo.sh。');
  process.exit(1);
}

const source = readFileSync(SRC, 'utf8');
const ws = new WebSocket(sw.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('连不上 service worker')); });

let seq = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (!d.id || !pending.has(d.id)) return;
  const q = pending.get(d.id);
  pending.delete(d.id);
  d.error ? q.reject(new Error(d.error.message)) : q.resolve(d.result);
};
const send = (method, params) => new Promise((resolve, reject) => {
  const id = ++seq;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params: params || {} }));
  setTimeout(() => { if (pending.has(id)) { pending.delete(id); reject(new Error(method + ' 超时')); } }, 30000);
});

const spec = { id: SCRIPT_ID, matches: ['*://*/*'], js: [{ code: source }], runAt: 'document_start', allFrames: false, world: 'MAIN' };
const expr = '(async function(spec){'
  + 'var all = await chrome.userScripts.getScripts();'
  + 'var has = all.some(function(s){ return s.id === spec.id; });'
  + 'if (has) await chrome.userScripts.update([spec]); else await chrome.userScripts.register([spec]);'
  + 'return (has ? "updated" : "registered") + " " + spec.js[0].code.length;'
  + '})(' + JSON.stringify(spec) + ')';
const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
ws.close();
if (res.exceptionDetails) {
  console.error('注入失败：' + JSON.stringify(res.exceptionDetails).slice(0, 400));
  process.exit(1);
}
console.log('mms-dev ' + res.result.value);