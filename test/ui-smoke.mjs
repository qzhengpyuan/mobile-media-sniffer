import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SHOTS = join(ROOT, 'test', 'shots');
const PORT = Number(process.env.MMS_PORT || 18099);
const CHROME = process.env.CHROME || 'google-chrome';
const PROFILE = mkdtempSync(join(tmpdir(), 'mms-profile-'));
mkdirSync(SHOTS, { recursive: true });

let failed = 0;
function ok(name, cond, detail) {
  if (cond) {
    console.log('ok   ' + name);
  } else {
    failed++;
    console.log('FAIL ' + name + (detail ? ' :: ' + detail : ''));
  }
}

function chrome(args, budget) {
  const r = spawnSync(CHROME, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    '--user-data-dir=' + PROFILE,
    '--virtual-time-budget=' + (budget || 7000)
  ].concat(args), { encoding: 'utf8', timeout: 90000 });
  return (r.stdout || '') + (r.stderr || '');
}

function report(dom) {
  const m = dom.match(/REPORT (?:(\S+) )?(\{[^\n<]*\})/);
  if (!m) return null;
  try { return { tag: m[1] || '', data: JSON.parse(m[2]) }; } catch (e) { return null; }
}

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], {
  stdio: 'ignore'
});

function stopServer() {
  try { server.kill('SIGTERM'); } catch (e) {}
}

try {
  await new Promise((resolve) => setTimeout(resolve, 900));
  const base = 'http://127.0.0.1:' + PORT;

  const p1 = report(chrome(['--dump-dom', base + '/test/functional.html?phase=1']));
  ok('functional phase1 report', !!p1, JSON.stringify(p1));
  if (p1) {
    const d = p1.data;
    ok('phase1 captured one item', d.count === 1, 'count=' + d.count);
    ok('phase1 kind hls', d.kind === 'hls');
    ok('phase1 resolved', d.status === 'ready', d.status);
    ok('phase1 two variants', d.variants === 2, 'variants=' + d.variants);
    ok('phase1 best resolution', d.resolution === '1280x720', d.resolution);
    ok('phase1 stored', d.stored === true);
  }

  const p2 = report(chrome(['--dump-dom', base + '/test/functional.html?phase=2']));
  ok('functional phase2 report', !!p2, JSON.stringify(p2));
  if (p2) {
    const d = p2.data;
    ok('phase2 persisted', d.count === 1, 'count=' + d.count);
    ok('phase2 variants kept', d.variants === 2);
    ok('phase2 status kept', d.status === 'ready');
    ok('phase2 page key kept', d.pageKept === true);
  }

  const p3 = report(chrome(['--dump-dom', base + '/test/functional.html?phase=3']));
  ok('functional phase3 report', !!p3, JSON.stringify(p3));
  if (p3) {
    const d = p3.data;
    ok('phase3 iframe captured', d.count >= 1, 'count=' + d.count);
    ok('phase3 resolved', d.status === 'ready', d.status);
    ok('phase3 variants', d.variants === 2, 'variants=' + d.variants);
    ok('phase3 recorded under top page', d.pageKept === true);
    ok('phase3 kept iframe referer', /fixtures\/frame\.html/.test(d.frameUrl || ''), d.frameUrl);
  }

  const merge = report(chrome(['--dump-dom', base + '/test/hls-merge.html?fresh=1']));
  ok('hls merge report', !!merge, JSON.stringify(merge));
  if (merge) {
    const d = merge.data;
    ok('hls merge ok', d.ok === true, d.reason);
    ok('hls merge parsed two variants', d.variants === 2, 'variants=' + d.variants);
    ok('hls merge pulled four segments', d.segments === 4, 'segments=' + d.segments);
    ok('hls merge total bytes', d.bytes === 48000, 'bytes=' + d.bytes);
    ok('hls merge decrypts to plaintext', d.match === true, d.sha + ' vs ' + d.expected);
    ok('hls merge keeps .ts for non-TS payload', /\.ts$/.test(d.name || ''), d.name);
  }

  const tsMerge = report(chrome(['--dump-dom', base + '/test/hls-merge.html?fresh=1&fixture=ts']));
  ok('ts merge report', !!tsMerge, JSON.stringify(tsMerge));
  if (tsMerge) {
    const d = tsMerge.data;
    ok('ts merge ok', d.ok === true, d.reason);
    ok('ts merge pulled three segments', d.segments === 3, 'segments=' + d.segments);
    ok('ts merge outputs mp4 mime', d.type === 'video/mp4', d.type);
    ok('ts merge names .mp4', /\.mp4$/.test(d.name || ''), d.name);
    ok('ts merge has ftyp box', !!(d.probe && d.probe.ftyp), JSON.stringify(d.probe));
    ok('ts merge has moov and mdat', !!(d.probe && d.probe.moov > 0 && d.probe.mdat > 0), JSON.stringify(d.probe));
    ok('ts merge has video and audio tracks', !!(d.probe && d.probe.trak >= 2 && d.probe.avc1 > 0 && d.probe.mp4a > 0), JSON.stringify(d.probe));
    ok('ts merge smaller than ts input', d.bytes > 1000 && d.bytes < 120000, 'bytes=' + d.bytes);
  }

  const dur = report(chrome(['--dump-dom', base + '/test/ts-duration.html?fresh=1'], 14000));
  ok('ts duration report', !!dur, JSON.stringify(dur));
  if (dur) {
    const d = dur.data;
    ok('ts duration ok', d.ok === true, d.reason);
    ok('ts duration outputs mp4', d.type === 'video/mp4', d.type);
    const video = d.tracks && d.tracks['256'];
    const audio = d.tracks && d.tracks['257'];
    ok('ts duration video track present', !!video, JSON.stringify(d.tracks));
    ok('ts duration video ~3s not overflow', !!video && video.seconds >= 2.8 && video.seconds <= 3.4, video && String(video.seconds));
    ok('ts duration audio ~3s not overflow', !!audio && audio.seconds >= 2.8 && audio.seconds <= 3.6, audio && String(audio.seconds));
  }

  const worker = report(chrome(['--dump-dom', base + '/test/worker-merge.html?mms-worker=1'], 13000));
  ok('worker report', !!worker, JSON.stringify(worker));
  if (worker) {
    const d = worker.data;
    ok('worker runs as worker page', d.isWorker === true);
    ok('worker finishes queued item', d.dlState === 'done', d.dlState + ' ' + d.dlError);
    ok('worker saves mp4', /\.mp4$/.test(d.savedName || ''), d.savedName);
    ok('worker clears want flag', d.want === 0, 'want=' + d.want);
    ok('worker writes merged bytes', d.dlBytes === 58183, 'bytes=' + d.dlBytes);
    ok('worker records saved timestamp', !!d.savedAt, String(d.savedAt));
  }

  const resolveSmoke = report(chrome(['--dump-dom', base + '/test/worker-resolve.html?mms-worker=1'], 9000));
  ok('worker resolve report', !!resolveSmoke, JSON.stringify(resolveSmoke));
  if (resolveSmoke) {
    const d = resolveSmoke.data;
    ok('worker resolves pending item', d.status === 'ready', d.status + ' ' + d.error);
    ok('worker parses two variants', d.variants === 2, 'variants=' + d.variants);
  }

  // 任务页要能同时看到「正在下载」和「下载记录」，靠这两组名单判断它是不是真在读队列。
  const wlist = report(chrome(['--dump-dom', base + '/test/ui-smoke.html?fresh=1&mms-worker=1&dl=1'], 9000));
  ok('worker list report', !!wlist, JSON.stringify(wlist));
  if (wlist) {
    const d = wlist.data;
    ok('worker list shows the finished download', Array.isArray(d.pastNames) && d.pastNames.length >= 1, JSON.stringify(d.pastNames));
    // 五条里只有第 1 讲在处理、第 2 讲已存完；其余三条只是抓到的链接，任务页不该把它们混进下载列表。
    // 记录区里是「已存完」那条和「解析失败」那条；另外三条只是抓到的链接，不该混进来。
    ok('worker list skips the untouched items', JSON.stringify(d.pastNames) === JSON.stringify(['第 2 讲 转录调控', '第 5 讲 播放列表打不开']), JSON.stringify(d.pastNames));
    // 正在下载的和还在解析的都要出现在上半部分，顺序按队列顺序。
    ok('worker list also lists parsing items', JSON.stringify(d.activeNames) === JSON.stringify(['第 1 讲 细胞信号', '第 4 讲 基因表达']), JSON.stringify(d.activeNames));
    ok('worker list says the item is being parsed', d.rowMetas.some(function (m) { return m.indexOf('解析播放列表中') >= 0; }), JSON.stringify(d.rowMetas));
    ok('worker list lists the running download', Array.isArray(d.activeNames) && d.activeNames.indexOf('第 1 讲 细胞信号') >= 0, JSON.stringify(d.activeNames));
    ok('worker list renders a row per download', d.rowCount >= 2, String(d.rowCount));
    ok('worker list marks the record section', /下载记录/.test(d.sectionLabel || ''), d.sectionLabel);
    // 播放列表打不开的条目在任务页里要明确写「解析失败 + 原因」，并给一个重试。
    ok('worker list shows why parsing failed', d.rowMetas.some(function (m) { return m.indexOf('解析失败') >= 0 && m.indexOf('404') >= 0; }), JSON.stringify(d.rowMetas));
    ok('worker list offers to retry a failed parse', d.resolveButtons.length === 1 && d.resolveButtons[0] === '重试', JSON.stringify(d.resolveButtons));
    ok('worker list flags the failed row', d.badRows.some(function (b) { return b === true; }), JSON.stringify(d.badRows));
  }

  const wstat = report(chrome(['--dump-dom', base + '/test/ui-smoke.html?fresh=1&worker=1&mms-worker=1'], 9000));
  ok('worker page report', !!wstat, JSON.stringify(wstat));
  if (wstat) {
    const d = wstat.data;
    ok('worker page shows status view', d.wstatShown === true);
    ok('worker page title is 下载任务', d.wstatTitle === '下载任务', d.wstatTitle);
    // 空队列时任务页要明确说没有任务，而不是留一块空白。
    ok('worker page explains an empty queue', d.wstatHead === '没有正在下载的任务', d.wstatHead);
    ok('worker page lists no rows for an empty queue', d.rowCount === 0, String(d.rowCount));
    ok('worker page hides media panel', d.panelAbsent === true);
    ok('worker page clears original page', d.pageCleared === true, 'body=' + JSON.stringify(d.pageMsg));
    // 清空原页面必须发生在面板已经挂上之后，否则任务清单会跟着站点内容一起被抹掉。
    ok('worker page keeps only the task panel', d.onlyTaskHost === true, String(d.onlyTaskHost));
  }

  const storeM = report(chrome(['--dump-dom', base + '/test/store-merge.html'], 9000));
  ok('store merge report', !!storeM, JSON.stringify(storeM));
  if (storeM) {
    const d = storeM.data;
    ok('store merge keeps first tab item', d.afterA.length === 1, JSON.stringify(d.afterA));
    ok('store merge keeps other tab item', d.afterC.length === 3 && d.afterC.indexOf('tab-b-1') >= 0, JSON.stringify(d.afterC));
    ok('store merge does not revive cleared items', d.afterClear.length === 1, JSON.stringify(d.afterClear));
    ok('store merge drops site name title', d.genericName !== '主页 / X', d.genericName);
    ok('store merge labels hashed file names', /twimg\.com/.test(d.hashedShown || ''), d.hashedShown);
    ok('store merge falls back to description for handle titles', d.handleName === '这个视频里有很长的说明文字', d.handleName);
    ok('store merge keeps duration from fuller copy', d.mergedDuration === 246.4, String(d.mergedDuration));
    ok('store merge keeps variants from fuller copy', d.mergedVariants === 1, String(d.mergedVariants));
    ok('store merge shares title inside group', Array.isArray(d.groupNames) && d.groupNames.length === 2 && d.groupNames[0] === d.groupNames[1] && !!d.groupNames[0], JSON.stringify(d.groupNames));
    ok('store merge rejects nav bar title', !/时间线/.test(d.navName || ''), d.navName);
    ok('finished download is not overwritten by stale queued copy', d.dupState === 'done' && d.dupWant === 0, d.dupState + '/' + d.dupWant);
    ok('older progress does not override newer progress', d.staleAdopted === false, String(d.staleAdopted));
  }

  const mp4dur = report(chrome(['--dump-dom', base + '/test/mp4-duration.html'], 8000));
  ok('mp4 duration report', !!mp4dur, JSON.stringify(mp4dur));
  if (mp4dur) {
    const d = mp4dur.data;
    ok('mp4 duration adopts player value', d.after === 74.5, String(d.after));
    ok('mp4 duration replaces segment guess', d.before === 5691.7, String(d.before));
  }

  const grp = report(chrome(['--dump-dom', base + '/test/group-title.html'], 8000));
  ok('group title report', !!grp, JSON.stringify(grp));
  if (grp) {
    const d = grp.data;
    ok('group title maps media id to its tweet', d.g1 === '第一条推文的正文' && d.g2 === '第二条推文的正文', JSON.stringify([d.g1, d.g2]));
    ok('group title names each item separately', Array.isArray(d.names) && d.names[0] === '第一条推文的正文' && d.names[1] === '第二条推文的正文', JSON.stringify(d.names));
  }

  const durRes = report(chrome(['--dump-dom', base + '/test/resolve-duration.html'], 15000));
  ok('resolve duration report', !!durRes, JSON.stringify(durRes));
  if (durRes) {
    const d = durRes.data;
    ok('resolve fills duration from top variant', d.duration === 16, 'duration=' + d.duration);
    ok('resolve keeps both variants', d.variants === 2, 'variants=' + d.variants);
  }

  const xName = report(chrome(['--dump-dom', base + '/test/x-naming.html'], 9000));
  ok('x naming report', !!xName, JSON.stringify(xName));
  if (xName) {
    const d = xName.data;
    // --dump-dom 会把 <pre> 里的 & 序列化成 &amp;。
    const name = String(d.name || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
    ok('x naming uses tweet text, not player label', name === 'オトギ💚 Sounds&VA Animation', name);
  }

  const mv = report(chrome(['--dump-dom', base + '/test/mediaviewer.html'], 9000));
  ok('mediaviewer report', !!mv, JSON.stringify(mv));
  if (mv) {
    const d = mv.data;
    // 沉浸式页不渲染推文，permalink 只能从播放器容器上按 media id 对出来。
    ok('mediaviewer maps media id to its tweet permalink', d.byHolder === 'https://x.com/sunhyun3715/status/2123874150192464043', d.byHolder);
    ok('mediaviewer falls back to the cell id', d.byCell === 'https://x.com/i/status/2129625869102760383', d.byCell);
    ok('mediaviewer unknown media id yields nothing', d.unknown === '', d.unknown);
    ok('mediaviewer rejects the login wall text', d.loginWall === '', d.loginWall);
    ok('mediaviewer reads the real post text', d.realText === 'にゃーん 猫の動画', d.realText);
  }

  const pageTitle = report(chrome(['--dump-dom', base + '/test/page-title.html'], 9000));
  ok('page title report', !!pageTitle, JSON.stringify(pageTitle));
  if (pageTitle) {
    const d = pageTitle.data;
    // 一页三条互不相干的视频时，整页的 og:description 只能对上其中一条，
    // 套到三条上就是重复的假名字。
    ok('page title ignored on a multi-video page', d.pageTitleIgnored === true, String(d.pageTitleIgnored));
    ok('shared page title demoted to weak', d.demoted === true, String(d.demoted));
    ok('demoted items keep distinct fallbacks', d.distinct === 3, String(d.distinct));
  }

  const stale = report(chrome(['--dump-dom', base + '/test/stale-name.html'], 9000));
  ok('stale name report', !!stale, JSON.stringify(stale));
  if (stale) {
    const d = stale.data;
    ok('stale fallback name gets retitled from its own tweet', d.shown === '这条推文的正文就该是这个视频的名字', d.shown);
  }

  const fileBase = 'file://' + join(ROOT, 'test', 'ui-smoke.html');
  const plain = report(chrome(['--dump-dom', fileBase + '?fresh=1&report=1&static=1']));
  ok('ui plain report', !!plain, JSON.stringify(plain));
  if (plain) {
    const d = plain.data;
    ok('ui renders 3 items', d.items === 3, 'items=' + d.items);
    // 卡片动作按钮按用户要求压到 30px；其余控件（页签、批量条、关闭、清空）仍须满足 44px 触控。
    ok('ui tap targets >= 30', d.minButtonHeight >= 30, 'min=' + d.minButtonHeight);
    ok('ui bubble 52x52', d.bubble === '52x52', d.bubble);
    ok('ui bubble hidden while panel open', d.bubbleHiddenWhenOpen === true, String(d.bubbleHiddenWhenOpen));
    ok('ui sheet flush to bottom', d.sheetBottom === d.vh, d.sheetBottom + '/' + d.vh);
    ok('ui batch bar hidden', d.batchOn === false);
    ok('ui active tab page', d.activeTab === '本页', d.activeTab);
    ok('ui host on max z-index', d.hostZ === '2147483647', d.hostZ);
    ok('ui host popover manual', d.hostPopover === 'manual', d.hostPopover);
    ok('ui host in top layer', d.hostTopLayer === true);
    ok('ui sheet anchored bottom', d.sheetPosTop === false);
    ok('ui hls has merge download button', /下载/.test(d.hlsDownloadBtn || ''), d.hlsDownloadBtn);
    ok('ui hls variant picker shown', d.hlsVariantPicker === true);
    ok('ui clear button present', d.clearBtn === '清空', d.clearBtn);
    ok('ui header offers the task page', d.taskBtn === '任务页', d.taskBtn);
    ok('ui hides the fault strip when nothing failed', d.fault === '', d.fault);
    ok('ui card heights shrink', Array.isArray(d.cardHeights) && d.cardHeights[0] > 0 && d.cardHeights[0] <= 140 && d.cardHeights[2] <= 110, JSON.stringify(d.cardHeights));
    ok('ui action buttons are compact', Array.isArray(d.actionBtnBox) && d.actionBtnBox[1] > 0 && d.actionBtnBox[1] <= 32 && d.actionBtnBox[0] > 0 && d.actionBtnBox[0] <= 200, JSON.stringify(d.actionBtnBox));
    ok('ui copy action is labelled 链接', Array.isArray(d.actionBtnLabels) && d.actionBtnLabels.indexOf('链接') >= 0 && d.actionBtnLabels.indexOf('复制链接') < 0, JSON.stringify(d.actionBtnLabels));
    ok('ui card has a 网页 button', !!d.webBtn && d.webBtn.label === '网页' && d.webBtn.h > 0 && d.webBtn.h <= 28, JSON.stringify(d.webBtn));
    ok('ui cards show video names', Array.isArray(d.cardNames) && d.cardNames[0] === '第 3 讲 细胞信号转导', JSON.stringify(d.cardNames));
  }

  const otherPage = report(chrome(['--dump-dom', fileBase + '?fresh=1&report=1&static=1&other=1']));
  ok('ui other-page report', !!otherPage, JSON.stringify(otherPage));
  if (otherPage) {
    const d = otherPage.data;
    ok('ui other-page switches to queue tab', d.activeTab === '队列', d.activeTab);
    ok('ui other-page still lists queue', d.items === 3, 'items=' + d.items);
  }

  const cleared = report(chrome(['--dump-dom', fileBase + '?fresh=1&report=1&static=1&clear=1']));
  ok('ui clear report', !!cleared, JSON.stringify(cleared));
  if (cleared) {
    const d = cleared.data;
    ok('ui clear empties queue', d.items === 0, 'items=' + d.items);
  }

  // 下一条副本来自别的标签页里清空前写的快照；没有墓碑时它会把清空结果顶回来。
  const staleClear = report(chrome(['--dump-dom', fileBase + '?fresh=1&report=1&static=1&clear=1&stale=1']));
  ok('ui stale clear report', !!staleClear, JSON.stringify(staleClear));
  if (staleClear) {
    const d = staleClear.data;
    ok('ui clear survives an old snapshot reload', d.items === 0, 'items=' + d.items);
  }

  const fault = report(chrome(['--dump-dom', fileBase + '?fresh=1&report=1&static=1&fault=1']));
  ok('ui fault report', !!fault, JSON.stringify(fault));
  if (fault) {
    const d = fault.data;
    ok('ui shows the failure reason', /片源请求超时/.test(d.fault || ''), d.fault);
  }

  const top = report(chrome(['--dump-dom', fileBase + '?fresh=1&report=1&static=1&pos=top']));
  ok('ui top report', !!top, JSON.stringify(top));
  if (top) {
    const d = top.data;
    ok('ui top sheet flush to top', d.sheetTop === 0, 'top=' + d.sheetTop);
    ok('ui top sheet flagged', d.sheetPosTop === true);
    ok('ui top bubble moved', d.bubblePosTop === true);
    ok('ui top keeps top layer', d.hostTopLayer === true);
  }

  const ad = report(chrome(['--dump-dom', fileBase + '?fresh=1&report=1&static=1&ad=1']));
  ok('ui ad-blocked report', !!ad, JSON.stringify(ad));
  if (ad) {
    const d = ad.data;
    ok('ui sheet stays clickable under max-z-index ad', d.hitSheet === true, 'hit=' + d.hitEl);
    ok('ui bubble stays tappable under max-z-index ad', d.hitBubble === true);
  }

  const adOff = report(chrome(['--dump-dom', fileBase + '?fresh=1&report=1&static=1&ad=1&forceTop=0']));
  ok('ui ad-control report', !!adOff, JSON.stringify(adOff));
  if (adOff) {
    const d = adOff.data;
    ok('ui overlay does cover when top layer off', d.hitSheet === false, 'hit=' + d.hitEl);
  }

  const sel = report(chrome(['--dump-dom', fileBase + '?fresh=1&report=1&static=1&select=1']));
  ok('ui select report', !!sel, JSON.stringify(sel));
  if (sel) {
    const d = sel.data;
    ok('ui batch bar shown', d.batchOn === true);
    ok('ui batch bar has 4 actions', d.batchButtons === 4, 'buttons=' + d.batchButtons);
    ok('ui batch buttons >= 30', d.minButtonHeight >= 30, 'min=' + d.minButtonHeight);
  }

  const set = report(chrome(['--dump-dom', fileBase + '?fresh=1&report=1&static=1&tab=settings']));
  ok('ui settings report', !!set, JSON.stringify(set));
  if (set) {
    const d = set.data;
    ok('ui settings has 14 controls', d.settingsInputs === 14, 'inputs=' + d.settingsInputs);
    ok('ui settings tab active', d.activeTab === '设置', d.activeTab);
  }

  for (const shot of [
    { name: 'sheet-light', qs: '?fresh=1&static=1' },
    { name: 'sheet-dark', qs: '?fresh=1&static=1&theme=dark' },
    { name: 'sheet-select', qs: '?fresh=1&static=1&select=1' },
    { name: 'sheet-settings', qs: '?fresh=1&static=1&tab=settings' },
    { name: 'sheet-top', qs: '?fresh=1&static=1&pos=top' }
  ]) {
    const out = join(SHOTS, shot.name + '.png');
    chrome(['--window-size=390,844', '--screenshot=' + out, '--virtual-time-budget=6000', fileBase + shot.qs]);
    let size = 0;
    try { size = readFileSync(out).length; } catch (e) {}
    ok('screenshot ' + shot.name, size > 10000, 'bytes=' + size);
  }
} finally {
  stopServer();
}

if (failed) {
  console.log('\n' + failed + ' check(s) failed');
  process.exitCode = 1;
} else {
  console.log('\nall checks passed');
}

