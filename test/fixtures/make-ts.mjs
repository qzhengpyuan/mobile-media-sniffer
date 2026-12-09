#!/usr/bin/env node
// 生成 TS 测试夹具：3 秒 testsrc + 440Hz 正弦，HLS 切片 1 秒，落 test/fixtures/ts/。
// 需要 ffmpeg（带 libx264 与 aac）。生成物已入库，只有改脚本时才需要重跑。
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, readdirSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), 'ts');
mkdirSync(ROOT, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'mms-ts-'));

try {
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=10:duration=3',
    '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-g', '10',
    '-force_key_frames', 'expr:gte(t,n_forced*1)',
    '-c:a', 'aac', '-b:a', '64k',
    '-f', 'hls', '-hls_time', '1', '-hls_list_size', '0',
    '-hls_segment_filename', join(tmp, 'seg%d.ts'),
    '-start_number', '0',
    join(tmp, 'index.m3u8')
  ], { stdio: 'inherit' });

  for (const name of readdirSync(tmp)) {
    copyFileSync(join(tmp, name), join(ROOT, name));
  }
  console.log('wrote fixtures to ' + ROOT);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}