import { mkdirSync, writeFileSync } from 'node:fs';
import { createCipheriv } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), 'hls');
const SEG_BYTES = 12000;
const KEY = Buffer.from(Array.from({ length: 16 }, (_, i) => i));
const SEGMENTS = 4;

function plain(prefix, i) {
  const buf = Buffer.alloc(SEG_BYTES);
  for (let k = 0; k < SEG_BYTES; k++) buf[k] = (k * 31 + i * 7) & 0xff;
  buf.write(prefix + '-' + i + '|', 0, 'utf8');
  return buf;
}

function ivFor(seq) {
  const iv = Buffer.alloc(16);
  iv.writeUInt32BE(seq >>> 0, 12);
  return iv;
}

function encrypt(buf, seq) {
  const c = createCipheriv('aes-128-cbc', KEY, ivFor(seq));
  return Buffer.concat([c.update(buf), c.final()]);
}

mkdirSync(join(ROOT, 'high'), { recursive: true });
mkdirSync(join(ROOT, 'low'), { recursive: true });
writeFileSync(join(ROOT, 'key.bin'), KEY);

const highLines = [
  '#EXTM3U',
  '#EXT-X-VERSION:3',
  '#EXT-X-TARGETDURATION:4',
  '#EXT-X-MEDIA-SEQUENCE:0',
  '#EXT-X-KEY:METHOD=AES-128,URI="../key.bin"'
];
const plainParts = [];
for (let i = 0; i < SEGMENTS; i++) {
  const p = plain('MMS-HIGH', i);
  plainParts.push(p);
  writeFileSync(join(ROOT, 'high', 'seg' + i + '.ts'), encrypt(p, i));
  highLines.push('#EXTINF:4.004,', 'seg' + i + '.ts');
}
highLines.push('#EXT-X-ENDLIST');
writeFileSync(join(ROOT, 'high', 'index.m3u8'), highLines.join('\n') + '\n');

const lowLines = ['#EXTM3U', '#EXT-X-VERSION:3', '#EXT-X-TARGETDURATION:4'];
for (let i = 0; i < 2; i++) {
  writeFileSync(join(ROOT, 'low', 'seg' + i + '.ts'), plain('MMS-LOW', i));
  lowLines.push('#EXTINF:4.004,', 'seg' + i + '.ts');
}
lowLines.push('#EXT-X-ENDLIST');
writeFileSync(join(ROOT, 'low', 'index.m3u8'), lowLines.join('\n') + '\n');

writeFileSync(join(ROOT, 'master.m3u8'), [
  '#EXTM3U',
  '#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360',
  'low/index.m3u8',
  '#EXT-X-STREAM-INF:BANDWIDTH=2400000,RESOLUTION=1280x720',
  'high/index.m3u8'
].join('\n') + '\n');

writeFileSync(join(ROOT, 'expected.bin'), Buffer.concat(plainParts));
console.log('fixtures written to', ROOT, 'segments', SEGMENTS, 'bytes', SEG_BYTES);