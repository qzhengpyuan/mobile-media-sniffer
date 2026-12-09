// 在 neo 的新标签里跑一遍真实站点：打开页面、等嗅探、点下载、看任务页。
// 用法：node test/neo-drive.mjs <站点URL> [等待秒数]
const PORT = Number(process.env.MMS_CDP || 9227);
const url = process.argv[2] || 'https://fplayer.cc/';
const waitSec = Number(process.argv[3] || 12);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function attach(target) {
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws 连不上')); });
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
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('页面里报错：' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result && r.result.value;
  };
  return { ws, send, ev };
}

const created = await fetch('http://127.0.0.1:' + PORT + '/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then((r) => r.json());
await sleep(4000);
const page = await attach(created);

// 新标签如果没被激活，页面里的定时器与 hook 都会停摆；先把它切到前台。
const bg = await fetch('http://127.0.0.1:' + PORT + '/json/activate/' + created.id).then((r) => r.text()).catch(() => '');
void bg;
await sleep(1500);
console.log('ok   可见性 ' + await page.ev('document.visibilityState') + ' / ' + await page.ev('document.readyState'));

let ready = false;
for (let i = 0; i < 40; i++) {
  try { ready = await page.ev('!!window.__MMS_TEST__'); } catch (e) { ready = false; }
  if (ready) break;
  await sleep(300);
}
if (!ready) { console.log('FAIL 页面里没有脚本（注入没生效，先跑 test/neo-inject.mjs）'); process.exit(1); }
console.log('ok   脚本已注入 ' + url);

await sleep(waitSec * 1000);
const rows = await page.ev('(function(){var h=document.getElementById("mms-host");var sr=h&&h.shadowRoot;if(!sr)return null;sr.querySelector(".bubble")&&sr.querySelector(".bubble").click();return document.querySelectorAll("video").length;})()');
console.log('ok   页面 video 数 ' + rows);
await sleep(600);

const listed = await page.ev('window.__MMS_TEST__.names().slice(0,8)');
console.log('ok   队列 ' + JSON.stringify(listed));

const clicked = await page.ev('(function(){var sr=document.getElementById("mms-host").shadowRoot;var b=sr.querySelector("[data-act=merge]")||sr.querySelector("[data-act=download]");if(!b)return "none";b.click();return b.textContent.trim();})()');
console.log('ok   点了下载：' + clicked);

await sleep(4000);
const pages = await fetch('http://127.0.0.1:' + PORT + '/json/list').then((r) => r.json());
const task = pages.find((t) => t.type === 'page' && /mms-worker=1/.test(t.url));
console.log(task ? 'ok   任务页已开 ' + task.url.slice(0, 70) : 'FAIL 没有任务页');
if (task) {
  const t = await attach(task);
  for (let i = 0; i < 6; i++) {
    await sleep(2500);
    const snap = await t.ev('(function(){var sr=document.getElementById("mms-host").shadowRoot;var h=sr.querySelector("#whead");var rows=Array.prototype.slice.call(sr.querySelectorAll(".trow"));return (h?h.textContent.trim():"?")+" || "+rows.map(function(n){return (n.querySelector(".tnm")||{}).textContent+" / "+(n.querySelector(".tmeta")||{}).textContent;}).join(" ;; ");})()');
    console.log('     任务页 ' + snap);
  }
  t.ws.close();
}
page.ws.close();
console.log('done');