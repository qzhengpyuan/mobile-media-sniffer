import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mms = require('../media-sniffer.user.js');

const MASTER = [
  '#EXTM3U',
  '#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360,CODECS="avc1.4d401e,mp4a.40.2"',
  '360/index.m3u8',
  '#EXT-X-STREAM-INF:BANDWIDTH=2400000,RESOLUTION=1280x720',
  '720/index.m3u8'
].join('\n');

const MEDIA = [
  '#EXTM3U',
  '#EXT-X-VERSION:3',
  '#EXT-X-TARGETDURATION:10',
  '#EXT-X-KEY:METHOD=AES-128,URI="https://cdn.example.com/key.bin"',
  '#EXTINF:9.009,',
  'seg0.ts',
  '#EXTINF:9.009,',
  'seg1.ts',
  '#EXT-X-ENDLIST'
].join('\n');

const BASE = 'https://cdn.example.com/hls/master.m3u8';

test('master playlist: variants, order, relative resolution, codecs', () => {
  const r = mms.parseM3U8(MASTER, BASE);
  assert.equal(r.type, 'master');
  assert.equal(r.variants.length, 2);
  assert.equal(r.variants[0].url, 'https://cdn.example.com/hls/720/index.m3u8');
  assert.equal(r.variants[0].bandwidth, 2400000);
  assert.equal(r.variants[1].url, 'https://cdn.example.com/hls/360/index.m3u8');
  assert.equal(r.variants[1].codecs, 'avc1.4d401e,mp4a.40.2');
});

test('media playlist: duration, segments, AES detection', () => {
  const r = mms.parseM3U8(MEDIA, BASE);
  assert.equal(r.type, 'media');
  assert.equal(r.segments, 2);
  assert.equal(r.encrypted, true);
  assert.equal(r.duration, 18);
  assert.equal(r.variants.length, 0);
});

test('METHOD=NONE is not encrypted', () => {
  const text = ['#EXTM3U', '#EXT-X-KEY:METHOD=NONE', '#EXTINF:4,', 'a.ts'].join('\n');
  assert.equal(mms.parseM3U8(text, BASE).encrypted, false);
});

test('non-m3u8 body is rejected', () => {
  assert.equal(mms.parseM3U8('<html>not found</html>', BASE).type, 'unknown');
  assert.equal(mms.parseM3U8('', BASE).type, 'unknown');
});

test('absolute variant urls are kept', () => {
  const text = ['#EXTM3U', '#EXT-X-STREAM-INF:BANDWIDTH=100', 'https://other.example.com/v.m3u8'].join('\n');
  assert.equal(mms.parseM3U8(text, BASE).variants[0].url, 'https://other.example.com/v.m3u8');
});

test('parseAttrs keeps commas inside quoted values', () => {
  const a = mms.parseAttrs('BANDWIDTH=800000,CODECS="avc1.4d401e,mp4a.40.2",RESOLUTION=640x360');
  assert.equal(a.BANDWIDTH, '800000');
  assert.equal(a.CODECS, 'avc1.4d401e,mp4a.40.2');
  assert.equal(a.RESOLUTION, '640x360');
});

test('classifyUrl: hls, file, rejects noise', () => {
  assert.deepEqual(mms.classifyUrl('https://x.com/a/index.m3u8?token=1'), {
    url: 'https://x.com/a/index.m3u8?token=1',
    kind: 'hls'
  });
  assert.equal(mms.classifyUrl('https://x.com/v.mp4?sign=abc').kind, 'file');
  assert.equal(mms.classifyUrl('//cdn.x.com/v.webm', 'https://page.example.com/').kind, 'file');
  assert.equal(mms.classifyUrl('blob:https://x.com/abc'), null);
  assert.equal(mms.classifyUrl('data:video/mp4;base64,AAAA'), null);
  assert.equal(mms.classifyUrl('https://x.com/seg0.ts'), null);
  assert.equal(mms.classifyUrl('https://x.com/key.bin'), null);
  assert.equal(mms.classifyUrl('https://x.com/poster.jpg'), null);
  assert.equal(mms.classifyUrl('/relative/nothing'), null);
});

test('guessBaseName prefers real names and falls back to title', () => {
  assert.equal(mms.guessBaseName('https://x.com/hls/index.m3u8', '我的视频'), '我的视频');
  assert.equal(mms.guessBaseName('https://x.com/a/My%20Video.mp4', 'ignored'), 'My Video');
  assert.equal(mms.guessBaseName('https://x.com/video/playlist.m3u8', 'T'), 'T');
  assert.equal(mms.guessBaseName('https://x.com/hls/index.m3u8', 'a/b:c'), 'a_b_c');
});

test('fileNameFor keeps container and adds mp4 for hls', () => {
  assert.equal(mms.fileNameFor({ url: 'https://x.com/a/b.webm', kind: 'file', name: 'b' }), 'b.webm');
  assert.equal(mms.fileNameFor({ url: 'https://x.com/hls/x.m3u8', kind: 'hls', name: '节目' }), '节目.mp4');
  assert.equal(mms.fileNameFor({ url: 'https://x.com/stream', kind: 'file', name: 's' }), 's.mp4');
});

test('durationText formats h/m/s', () => {
  assert.equal(mms.durationText(0), '0:00');
  assert.equal(mms.durationText(65), '1:05');
  assert.equal(mms.durationText(3661), '1:01:01');
  assert.equal(mms.durationText(NaN), '0:00');
});

test('normalizeBase rejects junk and trims slashes', () => {
  assert.equal(mms.normalizeBase('http://127.0.0.1:9999/'), 'http://127.0.0.1:9999');
  assert.equal(mms.normalizeBase('  https://host/api//  '), 'https://host/api');
  assert.equal(mms.normalizeBase('127.0.0.1:9999'), '');
  assert.equal(mms.normalizeBase(''), '');
});


const MEDIA_SEQ = [
  '#EXTM3U',
  '#EXT-X-MEDIA-SEQUENCE:7',
  '#EXT-X-KEY:METHOD=AES-128,URI="key.bin",IV=0x0123456789abcdef0123456789abcdef',
  '#EXTINF:4.004,',
  'a.ts',
  '#EXT-X-KEY:METHOD=NONE',
  '#EXTINF:4.004,',
  'https://other.example.com/b.ts',
  '#EXT-X-ENDLIST'
].join('\n');

const FMP4 = [
  '#EXTM3U',
  '#EXT-X-MAP:URI="init.mp4"',
  '#EXTINF:2,',
  'seg1.m4s',
  '#EXTINF:2,',
  'seg2.m4s'
].join('\n');

test('segments: list, absolute urls, durations', () => {
  const r = mms.parseSegments(MEDIA, BASE);
  assert.equal(r.segments.length, 2);
  assert.equal(r.segments[0].url, 'https://cdn.example.com/hls/seg0.ts');
  assert.equal(r.segments[0].seq, 0);
  assert.equal(r.segments[1].seq, 1);
  assert.equal(r.segments[0].key.uri, 'https://cdn.example.com/key.bin');
  assert.equal(r.segments[0].key.iv, '');
  assert.equal(r.type, 'ts');
  assert.equal(r.duration, 18);
});

test('segments: media sequence offset and key rotation', () => {
  const r = mms.parseSegments(MEDIA_SEQ, BASE);
  assert.equal(r.segments.length, 2);
  assert.equal(r.segments[0].seq, 7);
  assert.equal(r.segments[1].seq, 8);
  assert.equal(r.segments[0].key.iv, '0x0123456789abcdef0123456789abcdef');
  assert.equal(r.segments[1].key, null);
  assert.equal(r.segments[1].url, 'https://other.example.com/b.ts');
});

test('segments: init map marks fmp4', () => {
  const r = mms.parseSegments(FMP4, BASE);
  assert.equal(r.type, 'fmp4');
  assert.equal(r.map, 'https://cdn.example.com/hls/init.mp4');
  assert.equal(r.segments.length, 2);
});

test('seqToIv is big-endian 16 bytes', () => {
  const iv = mms.seqToIv(258);
  assert.equal(iv.length, 16);
  assert.equal(iv[14], 1);
  assert.equal(iv[15], 2);
  const zero = mms.seqToIv(0);
  for (let i = 0; i < 16; i++) assert.equal(zero[i], 0);
});

test('hexToU8 handles 0x prefix', () => {
  const u8 = mms.hexToU8('0x00ff10');
  assert.deepEqual(Array.from(u8), [0, 255, 16]);
});

test('fileNameFor prefers page title over URL basename', () => {
  const item = { kind: 'hls', url: 'https://cdn.example.com/hls/index.m3u8', name: '', properTitle: '第 3 讲 细胞信号转导', variants: [{ resolution: '1280x720' }], picked: 0 };
  assert.equal(mms.fileNameFor(item), '第 3 讲 细胞信号转导 720p.mp4');
  assert.equal(mms.fileNameFor(item), '第 3 讲 细胞信号转导 720p.mp4', 'name must be stable per item');
});

test('fileNameFor falls back to URL basename, keeps extension', () => {
  const item = { kind: 'file', url: 'https://cdn.example.com/vod/clip.webm', name: 'clip', properTitle: '', variants: [], picked: 0 };
  assert.equal(mms.fileNameFor(item), 'clip.webm');
});

test('downloadName adds 无音轨 marker for separated audio', () => {
  const item = { kind: 'hls', name: 'lecture', properTitle: '', variants: [], picked: 0 };
  assert.equal(mms.downloadName(item, 'mp4', { silent: true }), 'lecture 无音轨.mp4');
});

test('safeFileName strips path separators, control chars and extension', () => {
  assert.equal(mms.safeFileName('a/b\\c:d*e?f"g<h>i|j'), 'a b c d e f g h i j');
  assert.equal(mms.safeFileName('  ..index.m3u8  '), 'index');
  assert.equal(mms.safeFileName('x'.repeat(200)).length, 90);
  assert.equal(mms.safeFileName('CON'), 'video CON');
});

test('qualityTag: resolution wins over bandwidth', () => {
  assert.equal(mms.qualityTag({ variants: [{ resolution: '1920x1080' }], picked: 0 }), '1080p');
  assert.equal(mms.qualityTag({ variants: [{ bandwidth: 2500000 }], picked: 0 }), '2500k');
  assert.equal(mms.qualityTag({ variants: [], picked: 0 }), '');
});

test('master playlist: EXT-X-MEDIA audio and subtitle renditions', () => {
  const M3U8 = [
    '#EXTM3U',
    '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aud",NAME="a",LANGUAGE="zh",DEFAULT=YES,URI="audio/zh.m3u8"',
    '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aud",NAME="b",LANGUAGE="en",URI="audio/en.m3u8"',
    '#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="sub",NAME="c",LANGUAGE="zh",URI="subs/zh.m3u8"',
    '#EXT-X-STREAM-INF:BANDWIDTH=2400000,RESOLUTION=1280x720,AUDIO="aud",SUBTITLES="sub"',
    '720/index.m3u8'
  ].join('\n');
  const r = mms.parseM3U8(M3U8, BASE);
  assert.equal(r.audios.length, 2);
  assert.equal(r.subs.length, 1);
  assert.equal(r.audios[0].url, 'https://cdn.example.com/hls/audio/zh.m3u8');
  assert.equal(r.audios[0].def, true);
  assert.equal(r.audios[1].def, false);
  assert.equal(r.subs[0].url, 'https://cdn.example.com/hls/subs/zh.m3u8');
  assert.equal(r.variants[0].audioGroup, 'aud');
  assert.equal(r.variants[0].subtitleGroup, 'sub');
});

test('aesCbcDecrypt matches node crypto for AES-128-CBC', () => {
  const { randomBytes, createCipheriv } = require('node:crypto');
  for (let t = 0; t < 40; t++) {
    const key = randomBytes(16);
    const iv = randomBytes(16);
    const len = [16, 32, 48, 64, 1000][t % 5];
    const plain = randomBytes(len);
    const c = createCipheriv('aes-128-cbc', key, iv);
    const enc = Buffer.concat([c.update(plain), c.final()]);
    const got = mms.aesCbcDecrypt(new Uint8Array(key), new Uint8Array(iv), new Uint8Array(enc));
    assert.deepEqual(Buffer.from(got), plain);
  }
});

test('rebasePlan accumulates EXTINF durations and reuses the last one', () => {
  const plan = mms.rebasePlan([{ duration: 9.009 }, { duration: 0 }, { duration: 4.5 }]);
  assert.equal(plan.length, 3);
  assert.equal(plan[0].start, 0);
  assert.equal(Math.round(plan[0].duration * 1000), 9009);
  assert.equal(Math.round(plan[1].start * 1000), 9009);
  assert.equal(Math.round(plan[1].duration * 1000), 9009);
  assert.equal(Math.round(plan[2].start * 1000), 18018);
});

test('tsShift moves PES timestamps of every video packet and leaves them otherwise intact', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const file = path.join(path.dirname(new URL(import.meta.url).pathname), 'fixtures', 'ts-reset', 'seg0.ts');
  const raw = new Uint8Array(fs.readFileSync(file));
  const before = mms.tsFirstPts(raw);
  assert.ok(before > 0, 'fixture has a PTS');
  const shifted = mms.tsShift(raw, 90000 - before);
  assert.equal(mms.tsFirstPts(shifted), 90000);
  assert.equal(shifted.length, raw.length);
  let outside = 0;
  for (let i = 0; i < raw.length; i++) if (raw[i] !== shifted[i]) outside++;
  assert.ok(outside > 0 && outside < raw.length / 4, 'only timestamp bytes change: ' + outside);
});

test('tsFirstPts reports -1 for payload without PES headers', () => {
  assert.equal(mms.tsFirstPts(new Uint8Array(188 * 3)), -1);
});

test('X audio-only renditions are dropped, master stays', () => {
  assert.equal(mms.classifyUrl('https://video.twimg.com/amplify_video/1/pl/mp4a/32000/a.m3u8'), null);
  assert.equal(mms.classifyUrl('https://video.twimg.com/amplify_video/1/aud/mp4a/0/0/32000/a.mp4'), null);
  const ok = mms.classifyUrl('https://video.twimg.com/amplify_video/1/pl/Oac3UJFK.m3u8?tag=29');
  assert.equal(ok && ok.kind, 'hls');
  // #EXT-X-MAP 指向的初始化段只有 ftyp+moov（800 来字节），不是能播放的文件。
  assert.equal(mms.classifyUrl('https://video.twimg.com/amplify_video/1/vid/avc1/0/0/720x1152/x.mp4'), null);
  assert.equal(mms.isHlsInitSegment('https://video.twimg.com/amplify_video/1/vid/avc1/0/0/720x1152/x.mp4'), true);
  assert.equal(mms.isHlsInitSegment('https://video.twimg.com/tweet_video/HY3UB3SbkAAs7yW.mp4'), false);
  assert.equal(mms.isHlsInitSegment('https://cdn.example.com/vid/avc1/0/0/720x1152/x.mp4'), false);
  // 老式直链在 ext_tw_video/<id>/pu/vid/<res>/，没有 0/0 这一层，不能被当成初始化段丢掉。
  assert.equal(mms.isHlsInitSegment('https://video.twimg.com/ext_tw_video/1234/pu/vid/1280x720/abc.mp4'), false);
  assert.equal(mms.classifyUrl('https://video.twimg.com/ext_tw_video/1234/pu/vid/1280x720/abc.mp4').kind, 'file');
  const mp4 = mms.classifyUrl('https://video.twimg.com/tweet_video/HY3UB3SbkAAs7yW.mp4');
  assert.equal(mp4 && mp4.kind, 'file');
  assert.equal(mms.classifyUrl('https://cdn.example.com/pl/mp4a/1.m3u8') !== null, true);
});

test('groupKeyOf groups one tweet across video, audio and variants', () => {
  assert.equal(mms.groupKeyOf('https://video.twimg.com/amplify_video/2129078535734407168/pl/a.m3u8'), 'tw-2129078535734407168');
  assert.equal(mms.groupKeyOf('https://video.twimg.com/amplify_video/2129078535734407168/aud/x.mp4'), 'tw-2129078535734407168');
  assert.equal(mms.groupKeyOf('https://cdn.example.com/a.m3u8'), '');
  // 一条推文里的十几个 GIF 共用一个正文，光按推文分组会让它们全叫同一个名字。
  assert.equal(mms.groupKeyOf('https://video.twimg.com/tweet_video/HY3UB3SbkAAs7yW.mp4'), 'twv-HY3UB3SbkAAs7yW');
  assert.notEqual(
    mms.groupKeyOf('https://video.twimg.com/tweet_video/HY3UB3SbkAAs7yW.mp4'),
    mms.groupKeyOf('https://video.twimg.com/tweet_video/HY3J9MSbUAAd9KO.mp4')
  );
  // 封面图与它的 GIF 同名，靠它把帖子里的 GIF 和正文对上。
  assert.equal(
    mms.groupKeyOf('https://pbs.twimg.com/tweet_video_thumb/HY3UB3SbkAAs7yW.jpg'),
    mms.groupKeyOf('https://video.twimg.com/tweet_video/HY3UB3SbkAAs7yW.mp4')
  );
});

test('mp4DurationFromHead reads mvhd out of the first bytes', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const file = path.join(path.dirname(new URL(import.meta.url).pathname), 'fixtures', 'head.mp4');
  const raw = new Uint8Array(fs.readFileSync(file));
  assert.equal(mms.mp4DurationFromHead(raw), 1.8);
  assert.equal(mms.mp4DurationFromHead(new Uint8Array(0)), 0);
  assert.equal(mms.mp4DurationFromHead(new Uint8Array([0, 0, 0, 8, 102, 116, 121, 112])), 0);
});

test('handle and component names are rejected as titles', () => {
  const path = '/sunhyun3715/status/2123874150192464043/mediaviewer';
  assert.equal(mms.looksLikeHandle('sunhyun3715', path), true);
  assert.equal(mms.looksLikeHandle('@sunhyun3715', path), true);
  assert.equal(mms.looksLikeHandle('某个中文标题', path), false);
  assert.equal(mms.looksLikeComponent('ImmersiveMediaViewer'), true);
  assert.equal(mms.looksLikeComponent('嵌入式视频'), false);
  assert.equal(mms.looksLikeHash('9bKq2mTx1R7vLp0z'), true);
});
test('tweetTextFromHtml pulls the post text and rejects the login wall', () => {
  // X 的 permalink 把正文放在 og:description 里，登录会话下是完整原文。
  const html = '<html><head><meta property="og:title" content="X 上的 羽 (@heibaiyou_)"><meta property="og:description" content="受年龄限制的成人内容。">' +
    '<meta property="og:description" content="在喜欢的人面前喝醉后的结果…"></head></html>';
  // 同一页里第一个 og:description 是登录墙，第二个才是正文：要跳过登录墙取正文。
  assert.equal(mms.tweetTextFromHtml(html), '在喜欢的人面前喝醉后的结果…');
  assert.equal(mms.tweetTextFromHtml('<meta content="&#x4E2D;文 &amp; 符号" property="og:description">'), '中文 & 符号');
  // content 在 property 前面也要认。
  assert.equal(
    mms.tweetTextFromHtml('<meta content="这条推文的正文就是它" property="og:description">'),
    '这条推文的正文就是它'
  );
  // 登录墙、下架提示一律当没有。
  assert.equal(mms.tweetTextFromHtml('<meta property="og:description" content="受年龄限制的成人内容。这些内容可能不适合 18 岁以下的用户。">'), '');
  assert.equal(mms.tweetTextFromHtml('<meta property="og:description" content="要查看该媒体，你需要向 X 登录。">'), '');
  // 链接和换行不留在名字里。
  assert.equal(
    mms.tweetTextFromHtml('<meta property="og:description" content="正文第一行 https://t.co/abc\n第二行">'),
    '正文第一行'
  );
  // 超长的截到 60 字。
  const long = 'あ'.repeat(120);
  assert.equal(mms.tweetTextFromHtml('<meta property="og:description" content="' + long + '">').length, 60);
  assert.equal(mms.tweetTextFromHtml(''), '');
  assert.equal(mms.tweetTextFromHtml('<html></html>'), '');
});
test('tweetAuthorFromHtml keeps the author when the post text is walled', () => {
  // X 的年龄限制内容只回登录墙，正文拿不到；og:title 里还有作者名。
  const html = '<meta property="og:title" content="X 上的 そんひょん🔞 (@sunhyun3715)">' +
    '<meta property="og:description" content="受年龄限制的成人内容。">';
  assert.equal(mms.tweetTextFromHtml(html), '');
  assert.equal(mms.tweetAuthorFromHtml(html), 'そんひょん🔞');
  assert.equal(mms.tweetAuthorFromHtml('<meta property="og:title" content="X 上的 羽♂ (@heibaiyou_)">'), '羽♂');
  assert.equal(mms.tweetAuthorFromHtml('<meta property="og:title" content="X">'), '');
  assert.equal(mms.tweetAuthorFromHtml(''), '');
  // 没有 @handle 的写法也要认。
  assert.equal(mms.tweetAuthorFromHtml('<meta property="og:title" content="X 上的 某个作者">'), '某个作者');
});
test('tweetUserOf extracts the author from a tweet permalink', () => {
  assert.equal(mms.tweetUserOf('https://x.com/sunhyun3715/status/2123874150192464043'), 'sunhyun3715');
  assert.equal(mms.tweetUserOf('https://x.com/i/status/2129153813554573771'), '');
  assert.equal(mms.tweetUserOf(''), '');
  assert.equal(mms.tweetUserOf('https://x.com/home'), '');
});
test('tweetUrlFromPageUrl finds the post behind a media viewer page', () => {
  // 沉浸式视频页本身就是那一篇的播放视图，页面地址里带着它的 id；
  // 视频已经滚出 DOM 时靠它把老条目接回 permalink。
  assert.equal(mms.tweetUrlFromPageUrl('https://x.com/sunhyun3715/status/2123874150192464043/mediaViewer'), 'https://x.com/i/status/2123874150192464043');
  assert.equal(mms.tweetUrlFromPageUrl('https://x.com/sunhyun3715/status/2123874150192464043/mediaviewer#x'), 'https://x.com/i/status/2123874150192464043');
  assert.equal(mms.tweetUrlFromPageUrl('https://x.com/home'), '');
  assert.equal(mms.tweetUrlFromPageUrl('https://x.com/sunhyun3715/status/2123874150192464043'), '');
  assert.equal(mms.tweetUrlFromPageUrl(''), '');
});

test('retryLater retries a failing segment and gives up after the budget', async () => {
  // 片源站点的长尾延迟会直接掐断整片合并，重试是唯一能兜住的地方。
  let calls = 0;
  const ok = await mms.retryLater(() => {
    calls++;
    return calls < 3 ? Promise.reject(new Error('请求超时')) : Promise.resolve('done');
  }, 3);
  assert.equal(ok, 'done');
  assert.equal(calls, 3);

  let failCalls = 0;
  await assert.rejects(() => mms.retryLater(() => {
    failCalls++;
    return Promise.reject(new Error('请求超时'));
  }, 3), /请求超时/);
  assert.equal(failCalls, 4);
});
