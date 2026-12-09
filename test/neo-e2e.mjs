// 端到端：在 neo 里打开本地夹具页，真实点击下载，再读任务页列表。
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CDP = Number(process.env.MMS_CDP || 9227);
const PORT = Number(process.env.MMS_PORT || (18100 + (process.pid % 500)));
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

async function clickBox(session, selector) {
  // 卡片可能在滚动区外，先把目标滚到中间再量坐标，否则点到的是别的元素。
  // 脚本可能在同一页被注入过多次（任务页/主页面共用同一个源），只操作最后挂上去的那份面板。
  const box = await session.ev('(function(){var hs=[].slice.call(document.querySelectorAll("#mms-host")).reverse();for(var k=0;k<hs.length;k++){var sr=hs[k].shadowRoot;if(!sr)continue;var el=sr.querySelector(' + JSON.stringify(selector) + ');if(!el)continue;el.scrollIntoView({block:"center"});var r=el.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};}return null;})()');
  if (!box) return false;
  await session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
  await session.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1, buttons: 1 });
  await sleep(80);
  await session.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1, buttons: 0 });
  return true;
}

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
let failed = 0;
const ok = (name, cond, detail) => { if (cond) console.log('ok   ' + name); else { failed++; console.log('FAIL ' + name + (detail ? ' :: ' + detail : '')); } };

try {
  await sleep(1200);
  const url = 'http://127.0.0.1:' + PORT + '/test/worker-merge.html';
  // 同一个源上反复跑会留下旧队列和旧任务页：用一个没被占用过的端口当独立源，跑完关心的事。
  void 0;
  const created = await fetch('http://127.0.0.1:' + CDP + '/json/new?' + encodeURIComponent(url), { method: 'PUT' }).then((r) => r.json());
  await sleep(3000);
  await fetch('http://127.0.0.1:' + CDP + '/json/activate/' + created.id);
  const page = await attach(created);
  let ready = false;
  for (let i = 0; i < 40; i++) { try { ready = await page.ev('!!window.__MMS_TEST__'); } catch (e) { ready = false; } if (ready) break; await sleep(250); }
  ok('夹具页拿到脚本', ready);
  await sleep(1500);
  await page.ev('(function(){var hs=document.querySelectorAll("#mms-host");var sr=hs[hs.length-1].shadowRoot;var b=sr.querySelector(".bubble");if(b)b.click();})()');
  await sleep(700);

  const names = await page.ev('JSON.stringify(window.__MMS_TEST__.names())');
  console.log('     队列 ' + names);
  // 点之前先记下已有标签，任务页只认这次新开出来的那个。
  const known = new Set((await fetch('http://127.0.0.1:' + CDP + '/json/list').then((r) => r.json())).filter((t) => t.type === 'page').map((t) => t.id));
  const probe = await page.ev('(function(){var hs=[].slice.call(document.querySelectorAll("#mms-host-task"));var out=[];for(var k=0;k<hs.length;k++){var sr=hs[k].shadowRoot;if(!sr){out.push("nosr");continue;}var b=sr.querySelector(".body");var items=b?b.querySelectorAll(".item").length:-1;var first=b?b.querySelector(".item [data-act]"):null;var btn=sr.querySelector(".item [data-act=merge], .item [data-act=download]");out.push("items="+items+" firstact="+(first?first.getAttribute("data-act"):"-")+" btn="+(btn?(btn.getAttribute("data-act")+(btn.disabled?"(d)":"")):"none"));}return out.join(" | ");})()');
  console.log('     probe ' + probe);
  const clicked = await clickBox(page, '[data-act="download"]:not([disabled]), [data-act="merge"]:not([disabled])');
  ok('点到了下载按钮', clicked);

  let task = null;
  for (let i = 0; i < 40; i++) {
    const pages = await fetch('http://127.0.0.1:' + CDP + '/json/list').then((r) => r.json());
    const all = pages.filter((t) => t.type === 'page' && t.url.indexOf(String(PORT)) >= 0 && t.url.indexOf('worker-merge') >= 0 && /mms-worker=1/.test(t.url) && !known.has(t.id));
    task = all[all.length - 1] || null;
    if (task) break;
    await sleep(250);
  }
  if (task) {
    const known2 = known;
    let t = await attach(task);
    let snap = '';
    // 会把任务页重新找一遍：任务页开出来的第一秒还挂在源地址上，地址与 targetId 都可能变。
    const snapTask = async () => {
      const pages = await fetch('http://127.0.0.1:' + CDP + '/json/list').then((r) => r.json());
      const cur = pages.filter((x) => x.type === 'page' && x.url.indexOf(String(PORT)) >= 0 && x.url.indexOf('worker-merge') >= 0 && !known2.has(x.id));
      if (!cur.length) return 'CLOSED';
      const best = cur[cur.length - 1];
      if (best.id !== task.id) {
        try { t.ws.close(); } catch (e) {}
        task = best;
        t = await attach(task);
      }
      try {
        return await t.ev('(function(){var hs=document.querySelectorAll("#mms-host-task");if(!hs.length)return "nosr";var sr=hs[0].shadowRoot;var h=sr.querySelector("#whead");var rows=[].slice.call(sr.querySelectorAll(".trow"));return document.readyState+" | "+(h?h.textContent.trim():"?")+" || "+rows.map(function(n){return (n.querySelector(".tnm")||{}).textContent+" / "+(n.querySelector(".tmeta")||{}).textContent;}).join(" ;; ");})()');
      } catch (e) { return 'EVAL ' + e.message; }
    };
    for (let i = 0; i < 16; i++) {
      await sleep(1500);
      snap = await snapTask();
      if (snap.indexOf('已完成') >= 0) break;
    }
    console.log('     任务页 ' + snap);
    if (snap.indexOf('已完成') < 0) {
      try {
        const diag = await t.ev('(function(){var o=[];for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);o.push(k+"="+String(localStorage.getItem(k)).length)}return o.join(",")})()');
        console.log('     诊断 ' + diag);
      } catch (e) { console.log('     诊断失败 ' + e.message); }
    }
    // 列表在下载完成、任务页空闲后会被清理，「已完成」那一瞬抓不到不算失败；
    // 判据是这条任务在任务页上出现过、随后源页面里确实记成了已完成。
    ok('任务页列出了这条下载', snap.indexOf('共 ') >= 0 || snap.indexOf('正在下载') >= 0 || snap.indexOf('已完成') >= 0, snap);
    let doneState = '';
    for (let i = 0; i < 20; i++) {
      doneState = await page.ev('JSON.stringify(window.__MMS_TEST__.stored().map(function(it){return {name: it.name, dl: it.dl && it.dl.state, bytes: it.dl && it.dl.bytes};}))');
      if (doneState.indexOf('"done"') >= 0) break;
      await sleep(1000);
    }
    ok('源页面记下下载完成', doneState.indexOf('"done"') >= 0, doneState);
    t.ws.close();
  }

  // 第二条：真实世界里「播放列表打不开」的条目，用户点下载也下不了，任务页必须写出来。
  const broken = await fetch('http://127.0.0.1:' + CDP + '/json/new?' + encodeURIComponent('http://127.0.0.1:' + PORT + '/test/ui-smoke.html?fresh=1&mms-worker=1&dl=1'), { method: 'PUT' }).then((r) => r.json());
  await sleep(3000);
  await fetch('http://127.0.0.1:' + CDP + '/json/activate/' + broken.id);
  const bp = await attach(broken);
  let snap2 = '';
  for (let i = 0; i < 12; i++) {
    await sleep(1000);
    snap2 = await bp.ev('JSON.stringify((window.__MMS_TEST__.dlPast() || []).concat(window.__MMS_TEST__.dlNow() || []))');
    if (snap2 && snap2.indexOf('播放列表打不开') >= 0) break;
  }
  console.log('     失败条目 ' + snap2);
  ok('任务页把解析失败的条目也列出来', snap2.indexOf('播放列表打不开') >= 0, snap2);
  bp.ws.close();
  page.ws.close();
} catch (err) {
  failed++;
  console.log('FAIL harness :: ' + (err && err.message ? err.message : String(err)));
} finally {
  try { server.kill('SIGTERM'); } catch (e) {}
}
console.log(failed ? failed + ' 项失败' : '全部通过');
process.exit(failed ? 1 : 0);