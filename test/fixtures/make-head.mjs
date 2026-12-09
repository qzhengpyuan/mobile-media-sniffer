// 生成一个只有 ftyp + moov(mvhd) 的最小 mp4 头：测 mp4DurationFromHead 用，不依赖网络。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const TIMESCALE = 100;
const DURATION = 180; // 1.8 秒，与真机上那条 tweet_video 一致

function box(type, payload) {
  const out = Buffer.alloc(8 + payload.length);
  out.writeUInt32BE(out.length, 0);
  out.write(type, 4, 'latin1');
  payload.copy(out, 8);
  return out;
}

// mvhd v0 每个字段的偏移：version+flags(0) ctime(4) mtime(8) timescale(12) duration(16)
// rate(20) volume(24) reserved(26) matrix(36) predefined(72) nextTrackId(96)
const mvhd = Buffer.alloc(100);
mvhd.writeUInt8(0, 0);
mvhd.writeUInt32BE(TIMESCALE, 12);
mvhd.writeUInt32BE(DURATION, 16);
mvhd.writeUInt32BE(0x00010000, 20);
mvhd.writeUInt16BE(0x0100, 24);
[0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000].forEach(function (v, i) {
  mvhd.writeUInt32BE(v, 36 + i * 4);
});
mvhd.writeUInt32BE(2, 96);

const ftyp = box('ftyp', Buffer.from('isom00000200isomiso2avc1mp41', 'latin1'));
const moov = box('moov', box('mvhd', mvhd));
const out = Buffer.concat([ftyp, moov]);
const target = path.join(here, 'head.mp4');
fs.writeFileSync(target, out);
console.log('wrote ' + target + ' ' + out.length + ' bytes');